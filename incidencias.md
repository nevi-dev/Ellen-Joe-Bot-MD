# Incidencias — Ellen-Joe-Bot-MD

Registro de fallos observados en ejecución real, con causa raíz y estado.
Evidencia cruda: `data/logs/errors-AAAA-MM-DD.ndjson`.

## Resumen

| ID | Incidencia | Severidad | Estado |
|---|---|---|---|
| INC-001 | Ruido de `libsignal` inunda el log y esconde errores | Alta | Corregida |
| INC-002 | 53 `catch {}` vacíos sin registro | Alta | Corregida |
| INC-003 | IA caída: Ellen API `GEMINI_AUTH_INVALID` y delirius `status:false` | Alta | Corregida |
| INC-004 | 5.838 archivos legacy en `sessions/principal` | Media | Corregida |
| INC-005 | `--qr` borra `auth.db` sin backup automático | Alta | Corregida |
| INC-006 | `casino` e `invoke` ignoran el toggle `.economy off` | Media | Corregida |
| INC-007 | APIs externas sin respuesta (vreden, ootaizumi, zenzxz, lempi, CDN) | Media | Abierta |
| INC-008 | Claves de API hardcodeadas en `config/apis.js` | Media | Abierta |
| INC-009 | `.menu` mostraba una sola línea por archivo (reacciones: 146 alias ocultos) | Media | Corregida |
| INC-010 | `.setprimary` silenciaba el grupo por comparación estricta de JID | Alta | Corregida |
| INC-011 | CDN principal (`cdn.apicausas.xyz`) sin respuesta | Alta | Corregida |
| INC-012 | Descargas sin fuente viva (Instagram, Facebook, TikTok, YouTube, Pinterest) | Media | Corregida |
| INC-013 | Reportes y sugerencias solo se reenviaban, sin registro | Media | Corregida |
| INC-014 | `brat`, `bratv` y `stickers` dependían de APIs sin respuesta | Media | Corregida |

## Detalle

### INC-001 — Ruido de libsignal en el log
- **Evidencia:** 7.005 líneas en 20 s durante el arranque; 144.676 líneas en ~15 min de ejecución.
- **Causa raíz:** `libsignal/src/session_record.js` imprime `console.info("Closing session:", sesión)` en cada descifrado. Baileys lo arrastra y no respeta el `pino` silencioso.
- **Corrección:** `src/utils/quiet.js` filtra solo los mensajes de ciclo de vida de sesión y persiste en NDJSON los `warn`/`error` reales de libsignal.
- **Verificación:** arranque posterior con 23 líneas totales, conexión y 5 sub-bots OK.
- [x] Corregida y verificada

### INC-002 — `catch {}` silenciosos
- **Evidencia:** 53 bloques sin cuerpo en `src/` y `commands/`.
- **Causa raíz:** manejo de errores "best-effort" sin traza: hooks de audios, anti-link, anti-status, AFK, migración de credenciales, descargas y fallbacks de IA.
- **Corrección:** `logError` con nivel `debug` para fallos best-effort y `warn` para fallos que afectan al usuario; log persistente en `data/logs`.
- **Verificación:** `logger.warn`/`logger.debug` escriben NDJSON; carga de comandos 181/684/0 errores.
- [x] Corregida y verificada

### INC-003 — IA sin proveedor disponible
- **Evidencia (NDJSON):** `ia:ellenApi` → "Sin token Gemini `at`: Google redirige al inicio de sesión" en el grupo `120363428567755944@g.us`.
- **Evidencia (curl):** `POST https://apiowo.vercel.app/api/gemini` → `{"success":false,"error":{"code":"GEMINI_AUTH_INVALID"}}`; `GET https://api.delirius.online/ia/gptprompt` → `{"status":false,"msg":"Error: Ah ocurrido un error"}`.
- **Causa raíz:** la cookie/token de Gemini del lado de la API de Ellen caducó y delirius también falla; no queda fallback vivo.
- **Efecto:** `.ia`, `.gemini` y alias respondían "Sin respuesta útil. Repéntelo más tarde."
- **Corrección:** segundo intento con `apiowo` `/api/deepseek` (responde con la key existente) y `alyacore` como último recurso.
- **Verificación:** `POST https://apiowo.vercel.app/api/deepseek` → `{"success":true,"text":"ok"}` (HTTP 200); comando completo con contexto simulado → `ia` y `gemini` responden "🦈 ok". Reinicio real: conexión y 5 sub-bots OK.
- **Mejora futura:** `GEMINI_API_KEY` (gratis en `https://aistudio.google.com/apikey`) permitiría no depender de la key de terceros.
- [x] Corregida y verificada

### INC-004 — Archivos legacy de sesión
- **Evidencia:** `sessions/principal` con 5.838 archivos: 782 `device-list-*`, 4.980 `lid-mapping-*`, 47 `identity-*`, 26 `tctoken-*`.
- **Causa raíz:** `purgeLegacyFiles()` solo borra `pre-key/session/app-state/creds`; el layout multiactivo viejo quedó intacto.
- **Corrección:** `archiveLegacyFiles()` mueve esos prefijos a `sessions/legacy/<sesión>/` en cada arranque con `cleanOldFiles`.
- **Verificación:** tras reiniciar, `sessions/principal` pasó de 5.838 a 3 archivos (solo `auth.db` y sus WAL) y 5.835 quedaron archivados; conexión principal y 5 sub-bots OK.
- [x] Corregida y verificada

### INC-005 — `--qr` sin backup
- **Evidencia:** `src/index.js` llama a `wipePrincipalSession()` y `wipeSessionAt()` borra `auth.db`, `-shm` y `-wal`.
- **Causa raíz:** no hay copia previa al wipe.
- **Corrección:** `backupSessionAt()` copia `auth.db`, `-shm` y `-wal` a `sessions/backups/<label>-<fecha>/` antes de `wipePrincipalSession()` y `wipeSubSession()`.
- **Verificación:** backup de prueba generado y eliminado; el backup manual previo se conserva en `sessions/backups/auth-20261122-195834.db`.
- [x] Corregida y verificada

### INC-006 — Economía apagada sigue pagando
- **Evidencia:** `commands/economy/casino.js` e `invoke.js` no llaman a `ensureEconomy`; `slot`, `fish`, `steal` sí.
- **Causa raíz:** validación del toggle aplicada comando por comando, sin capa común.
- **Corrección:** `casino`, `invoke` y `math` llaman a `ensureEconomy`; `shop` ya validaba el toggle por su cuenta.
- **Verificación:** con `economy 0`, `casino` e `invoke` responden "Economía desactivada" y las monedas quedan intactas (1000); con `economy 1`, `casino` descuenta la apuesta (900).
- [x] Corregida y verificada

### INC-007 — APIs externas caídas
- **Evidencia:** `GET` raíz con código 000 en `api.vreden.web.id`, `api.ootaizumi.web.id`, `api.zenzxz.my.id`, `api.lempi.lat` y `cdn.apicausas.xyz`.
- **Causa raíz:** por confirmar con el endpoint exacto de cada comando (Fase 7).
- **Acción pendiente:** probar endpoint real, borrar las muertas y registrar en `apis.md`.
- [ ] Pendiente

### INC-008 — Claves hardcodeadas
- **Evidencia:** `config/apis.js` define `ELLEN_API_KEY` y `CDN_API_KEY` como fallback literal.
- **Causa raíz:** valores de ejemplo convertidos en default de producción; ahora también aplica a `ALYACORE_KEY`.
- **Acción pendiente:** mover a `.env` y quitar el fallback del código.
- [ ] Pendiente

### INC-009 — Menú incompleto
- **Evidencia:** `menu.js` deduplicaba por `c.key` (archivo); el módulo `anime/reactions` registra 146 alias y `nsfw/reactions` 45, así que cada categoría mostraba una sola línea. Salida medida: `*Anime* (3)` con 152 alias registrados.
- **Causa raíz:** el dedupe por archivo trataba todos los alias del módulo como un único comando.
- **Corrección:** se listan todos los nombres (`c.command` completo, unidos con `·`), el contador suma alias reales y el filtro `.menu <texto>` también busca por nombre de comando.
- **Verificación:** caption de 12.251 caracteres con los 684 alias; la línea de reacciones anime muestra sus 146 nombres; cabeceras pasan a `Anime (152)`, `Sockets (50)`, etc.
- [x] Corregida y verificada

### INC-010 — `.setprimary` dejaba el grupo sin respuestas
- **Evidencia:** `handler.js` y `_hooks.js` comparaban `chat.primaryBot !== botJid`; con Baileys 7 el `sock.user` puede venir como `@lid` y el JID guardado no coincidía.
- **Causa raíz:** comparación de cadenas exactas en vez de identidad por tokens (id, lid, teléfono).
- **Corrección:** `handler.js`, `_hooks.js` y `groupEvents.js` usan `isThisPrimaryBot()`; `setprimary` acepta `@mención`, número y `off`, y el comando queda exento del bloqueo para poder deshacerlo.
- **Verificación:** probado con socket simulado: sin args guarda el bot actual, con número guarda el indicado, `off` limpia a `null`, mención funciona y un argumento inválido responde el uso sin cambiar el valor.
- [x] Corregida y verificada

### INC-011 — CDN principal caído
- **Evidencia:** `cdn.apicausas.xyz` respondía código 000; `uploadToCdn()` fallaba y con él stickers, `hd` y `tourl`.
- **Corrección:** `uploadBuffer()` reintenta en `cdn.dix.lat/upload` (multipart, UA `Drive-Client`, respuesta `data.url`); configurable con `CDN_FALLBACK_URL`.
- **Verificación:** subida real de un `.txt` → `https://cdn.dix.lat/me/4o45_20261123-g73q-3qgn-60fc.txt`.
- [x] Corregida y verificada

### INC-012 — Descargas sin fuente viva
- **Evidencia:** las cadenas de fallback apuntaban a `delirius`, `vreden`, `zenzxz`, `lempi` y `ootaizumi`, todos con código 000; apiowo solo cubría TikTok/YouTube/Facebook/Instagram.
- **Corrección:** se agregó `alyacore` (de yuta) como primera fuente alternativa: `/dl/tiktok`, `/dl/fastytmp3`, `/dl/ytmp4v2`, `/dl/instagram`, `/dl/facebook` y `/search/pinterest`.
- **Verificación:** `GET /search/pinterest?query=gato` → imagen `i.pinimg.com/originals/...`; comandos con socket simulado: `pinterest gato` envió imagen y `tiktok <url>` envió video.
- **Pendiente dentro de INC-012:** Instagram devolvió "No se encontró contenido" con el enlace de prueba; falta probar con un post real.
- [x] Corregida (Instagram sin confirmar)

### INC-013 — Reportes y sugerencias sin persistencia
- **Evidencia:** `report.js` reenviaba al ROOWNER y `suggest.js` a los owners; si el envío fallaba, el contenido se perdía.
- **Corrección:** `src/utils/feedbackLog.js` agrega una línea NDJSON por envío en `data/logs/feedback.ndjson` (fecha, tipo `report`/`suggestion`, comando, remitente, nombre, chat, grupo y texto). Se escribe antes de avisar a los owners.
- **Verificación:** `report` y `sug` con socket simulado → dos líneas válidas en el archivo, y las respuestas confirman "guardado".
- [x] Corregida y verificada

### INC-014 — Brat y Stickerly sin fuente
- **Evidencia:** `brat`/`bratv` dependían de `skyzxu-brat.hf.space`, que entrega una imagen fija también para `bratv`; `stickers` consultaba `api.delirius.online/stickerly`, muerto.
- **Corrección:** `brat` y `bratv` usan ahora `/api/brat` y `/api/bratv` de apiowo (respaldo en el espacio HF); `stickers` usa `/stickerly/search` y `/stickerly/detail` de alyacore y acepta enlaces `sticker.ly` para ver el detalle del pack.
- **Verificación:** `brat` y `bratv` con socket simulado devolvieron stickers de 2.304 y 5.384 bytes (el segundo animado); `stickers gato` listó 10 packs y `stickers https://sticker.ly/s/A8URAM` mostró `gatos · 30 stickers`.
- **No usadas:** `/api/youtube/search` de apiowo devuelve `items: []` (roto) y `/api/songfinder`/`/api/toimg` no tienen comando equivalente en Ellen.
- [x] Corregida y verificada

## Observaciones sin acción
- `Decrypted message with closed session.` (warn de libsignal) aparece al restaurar sub-bots. Es informativo y ya queda persistido; no bloquea la conexión.
