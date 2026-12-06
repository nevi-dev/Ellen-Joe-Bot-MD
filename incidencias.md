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
| INC-015 | `.setprimary` no silenciaba a los demás bots al probar con el owner | Alta | Corregida |
| INC-016 | `stickers` solo listaba packs, sin descargarlos | Media | Corregida |
| INC-017 | `pinterest` enviaba una sola imagen | Media | Corregida |
| INC-018 | Prefijos fijos y sin opción de comando sin prefijo | Media | Corregida |
| INC-019 | Audio sticker no llegaba (tags del proto y formato de audio) | Alta | Corregida |
| INC-020 | TikTok no entregaba media y los slideshows salían con una sola foto | Alta | Corregida |
| INC-022 | Un número desvinculado seguía marcado como bot principal y no se dejaba usar como sub | Alta | Corregida |
| INC-023 | `.bot off` apagaba a todos los bots del grupo, no solo al que ejecutó el comando | Alta | Corregida |
| INC-024 | Principal y subs no conectaban: todo cerraba con 405 Connection Failure | Alta | Corregida |
| INC-025 | Principal "conectado" pero sin recibir mensajes durante horas | Crítica | Corregida |
| INC-026 | El bot decía "no eres admin" a un admin recién promovido | Media | Corregida |
| INC-027 | Tras un corte 408 el principal no volvía nunca (socket que no abre ni cierra) | Crítica | Corregida |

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

### INC-015 — Todos los bots respondían tras `.setprimary`
- **Evidencia:** con `primaryBot` guardado, al usar el owner seguían respondiendo el bot principal y los sub-bots.
- **Causa raíz:** el gate del handler excluía a los owners (`!perms.isOwner`), y `isThisPrimaryBot()` no recibía `sock.userId`, así que un sub-bot cuyo `sock.user.id` viene como `@lid` no coincidía con el JID guardado.
- **Corrección:** el gate aplica a todos los remitentes (solo los admins pueden saltarlo para ejecutar `setprimary`); `handler`, `_hooks` y `groupEvents` pasan `{ subBotNumber: sock.userId }` a `isThisPrimaryBot()`; `setprimary` exige admin/rowner y solo confirma el bot elegido (sin args lo asume el bot principal; `off` responde el primario).
- **Verificación:** `isThisPrimaryBot('51900000002@s.whatsapp.net', sock con user.id @lid, { subBotNumber })` → `true`; otro bot → `false`. `setprimary` simulado: sin args main guarda y responde 1 vez, sub calla, mención guarda y responde solo el elegido, `off` limpia, no-admin recibe negativa una vez.
- [x] Corregida y verificada

### INC-016 — `stickers` no descargaba el pack
- **Evidencia:** `.stickers gato` solo devolvía una lista de 10 packs; para usarlos había que abrir el enlace a mano.
- **Causa raíz:** el comando únicamente consultaba `/stickerly/search` y `/stickerly/detail`, sin bajar los `imageUrl` ni convertirlos.
- **Corrección:** busca el primer pack gratis, pide el detalle y descarga hasta 20 stickers; los `.webp` se envían tal cual y el resto se convierte con `wa-sticker-formatter`. También acepta un enlace `sticker.ly` directo.
- **Verificación:** pack animado `https://sticker.ly/s/04HDAV` → 9 stickers enviados (3,7 MB); búsqueda `gato` → 20 stickers enviados.
- [x] Corregida y verificada

### INC-017 — `pinterest` enviaba una sola imagen
- **Evidencia:** la API devuelve un arreglo de hasta 20 pines, pero el comando tomaba el primero.
- **Causa raíz:** `extractUrl()` cortaba en `list[0]`.
- **Corrección:** `extractUrls()` recolecta, deduplica y limita a 10 imágenes; se envía un `albumMessage` con `expectedImageCount` y cada imagen lleva `albumParentKey` (con reintento suelto si el álbum falla).
- **Verificación:** `pinterest gato` simulado → contenedor `{expectedImageCount: 10}` y 10 imágenes con `albumParentKey`, caption solo en la primera.
- [x] Corregida y verificada

### INC-018 — Prefijos limitados y sin modo sin prefijo
- **Evidencia:** `PREFIXES = ['.', '/', '#']`; `setprefix` partía por espacios, no aceptaba vacío y no existía `resetprefix`.
- **Causa raíz:** `parseCommand()` descartaba explícitamente `''` y `setprefix` no tenía sintaxis para representarlo.
- **Corrección:** prefijos por defecto `['.', '/', '#', '!']`; `parseCommand()` prioriza los prefijos visibles y usa `''` como último recurso; `setprefix` acepta varios prefijos, letras, palabras, emojis y comillas vacías (`""`, `vacio`, `blank`) para modo sin prefijo; nuevo `resetprefix` restaura los cuatro por defecto. En modo sin prefijo no se responde "comando no existe" a cada frase.
- **Verificación:** `.menu`, `/menu`, `#menu` y `!menu` parsean con su prefijo; `.setprefix ""` y `vacio` guardan `['']` y `menu` ejecuta sin símbolo; `.setprefix . "" 🦈 ellen` guarda los 4; `resetprefix` vuelve a `['.', '/', '#', '!']`; con default `menu` no se parsea.
- [x] Corregida y verificada

### INC-019 — Audio sticker no llegaba
- **Evidencia:** el mensaje enviado con `audioStickerMessage` no se reproducía; al decodificar el payload con el proto de Baileys solo quedaba `messageContextInfo`.
- **Causa raíz:** doble. (1) El audio se convirtió a AAC/`audio/mp4` para "arreglar iPhone", pero WhatsApp espera Opus/OGG en el audio del sticker y el mensaje se descartaba. (2) Se cambiaron los tags del proto a `1682`/`8594` creyendo que `210`/`1074` eran números de campo: es al revés, `210` = campo 26 de `StickerMessage` (`audioMessage`) y `1074` = campo 134 de `Message` (`audioStickerMessage`), así que `1682`/`8594` apuntaban a campos inexistentes.
- **Corrección:** se restauran los tags `210`/`1074` y se elimina el camino AAC; el audio se manda siempre en Opus/OGG con `ptt: true`. El mensaje queda como `Message.134 → FutureProofMessage.1 → Message.26 (sticker) → StickerMessage.26 (AudioMessage)`.
- **Verificación:** con un tono de 1 s y un PNG reales, `sendAudioSticker` produjo un payload cuyos campos de primer nivel son `35 (messageContextInfo)` y `134 (audioStickerMessage)`; dentro, `stickerMessage` (26) lleva el sub-mensaje `audioMessage` (26) con `mimetype audio/ogg; codecs=opus` y `ptt: 1`, sin sticker duplicado en el nivel superior.
- [x] Corregida y verificada en la estructura del payload (falta confirmación en un teléfono real)

### INC-020 — TikTok sin media y slideshows con una sola foto
- **Evidencia:** `POST /api/tiktok` sube el resultado a `*.uguu.se`, y `d.uguu.se` no resuelve (`dig` → SERVFAIL, `"Lame delegation at uguu.se"` en DNS de Google); `GET` al enlace devuelve código 000. El comando además tomaba `d.url` (primera imagen) y ignoraba `d.urls`, así que un `photo` de 16 imágenes se enviaba como una sola.
- **Causa raíz:** doble. (1) La fuente principal devolvía enlaces de un host muerto. (2) `pickMediaUrl()` corta en la primera URL y el bloque de álbum leía `d.images`, campo que esa API no devuelve.
- **Corrección:** `tikwm` pasa a ser la fuente principal (enlaces directos de TikTok CDN y arreglo completo en `images`); `apiowo` queda como respaldo y se descartan las URLs de `uguu.se`; cada foto y el video se descargan en el bot y se envían como `Buffer` (con la URL como último recurso); el álbum usa todas las imágenes (hasta 20) con `albumParentKey`.
- **Verificación:** `photo` de 16 imágenes → contenedor `{expectedImageCount: 16}` y 16 `image: Buffer`; `photo` de 7 → 7; video → 1 `video: Buffer` (3,2 MB); `tiktok.com/t/...` y URL inválida responden lo esperado.
- [x] Corregida y verificada

### INC-021 — Comando pegado a la URL no se reconocía
- **Evidencia:** `.tthttps://vt.tiktok.com/zssx5fhv3/` y `.tiktokhttps://vt.tiktok.com/zspycvr5h/` quedaban con `Estado: inexistente` en el log.
- **Causa raíz:** `parseCommand()` separaba por espacios, así que el nombre del comando incluía la URL.
- **Corrección:** si el primer token trae `http://`/`https://` después del nombre, se corta ahí y el resto pasa a `args`/`text`.
- **Verificación:** `.tthttps://vt.tiktok.com/x/` → `command: tt` y `args: [url]`; `.menu` y `.tt` sin cambios.
- [x] Corregida y verificada

### INC-022 — Número viejo seguía marcado como bot principal
- **Evidencia:** la tabla `subs` tenía dos filas con `role = 'principal'` (`59178586729` y `584222016211`) mientras la sesión principal activa era la segunda; `qr`/`code` con el número viejo respondían «Ese número es la cuenta principal, no se inicia como sub-bot».
- **Causa raíz:** `main.js` guardaba `role = 'principal'` en cada conexión **y en cada cierre 401**, sin degradar la fila anterior; `isPrincipalNumber()` considera principal a toda fila con ese rol.
- **Corrección:** `db.setPrincipalSub()` marca UN solo principal y degrada el resto a `sub` (se llama al conectar, al descartar un duplicado y al arrancar con el número de la sesión guardada); `db.demotePrincipal()` quita el rol en el cierre 401 en lugar de re-guardarlo.
- **Verificación:** sobre la DB real, `setPrincipalSub('584222016211')` dejó `584222016211:principal` y `59178586729:sub`; `setPrincipalSub('')`/`demotePrincipal()` probados en transacción con rollback.
- [x] Corregida y verificada

### INC-023 — `.bot off` apagaba a todos los bots del grupo
- **Evidencia:** al apagar el sub con `.bot off`, dejaban de responder también el principal y los demás subs del mismo grupo (y al revés).
- **Causa raíz:** el comando guardaba `isBanned = 1` en la fila del chat, un estado único por grupo que el handler aplicaba a cualquier socket.
- **Corrección:** nuevo estado por bot en `chats.offBots` (JSON con los números apagados); `db.isBotOff()`/`db.setBotOff()` lo consultan por JID del socket y el handler bloquea solo a ese bot. Si el bot apagado era el `primaryBot`, se libera el primario para que los demás respondan. `isBanned` se conserva como apagado global heredado y se limpia al encender.
- **Verificación:** `scripts/prueba_botoff.mjs` sobre la DB real (chat de prueba borrado al final): apagar el sub deja al principal activo, apagar el principal deja al sub activo, encender uno no toca al otro y el estado persiste en SQLite. Reproducido también en `repo-temp`.
- [x] Corregida y verificada (la prueba en WhatsApp no se pudo completar: la conexión quedó en 405 y reintentando)

### INC-024 — Todo cerraba con 405 Connection Failure
- **Evidencia:** principal y 11 subs en bucle `cerró (405)` al reiniciar. El diagnóstico con logger visible mostró `payload {statusCode: 405, error: "Method Not Allowed", message: "Connection Failure"}`, `data {reason: "405", location: "rva"}` con la versión `[2, 3000, 1043857760]`.
- **Causa raíz:** `fetchLatestBaileysVersion()` pide `raw.githubusercontent.com/.../src/Defaults/index.ts`, que ahora responde **404** (el archivo cambió de ruta en Baileys master); al fallar usa la versión empaquetada vieja y WhatsApp rechaza clientes con revisión atrasada devolviendo 405.
- **Corrección:** `src/utils/waVersion.js` con `resolveWaVersion()`: obtiene el `client_revision` real de `https://web.whatsapp.com/sw.js` (vía `fetchLatestWaWebVersion` con cabeceras para evitar el 400), cae a `fetchLatestBaileysVersion()` y, sin red, a `[2, 3000, 1057574009]`. `main.js` y `subbot.js` lo usan y se cachea por proceso.
- **Verificación:** `scripts/diag_conn.mjs` abrió la sesión principal con `[2, 3000, 1057574009]`; tras `pm2 start`, principal y 10 subs conectaron sin 405 y el proceso quedó online con 0 reinicios.
- [x] Corregida y verificada

### INC-025 — Principal conectado pero sin recibir mensajes durante horas
- **Evidencia:** la sesión principal se mantuvo válida y el socket "online", pero no entraron mensajes desde ~03:00; volvieron solos a las 10:00 (hora Bogotá). En `data/logs/errors-2026-12-06.ndjson` hay 14 cierres `500` del principal y oleadas de `Bad MAC` / `Failed to decrypt` repartidas, no continuas.
- **Causa raíz:** triple.
  1. El keepalive de Baileys solo corta la conexión si no llega **nada** en `keepAliveIntervalMs + 5 s`; como el propio servidor contesta los `iq` de ping, un stream medio muerto (responde pings pero ya no entrega tráfico de aplicación) se queda "conectado" indefinidamente.
  2. El bot pasaba `shouldSyncHistoryMessage: () => false`, lo que corta **toda** la sincronización inicial; Baileys advierte que sin ella no recibe los mapeos `LID↔teléfono` y la sesión queda inestable (`Bad MAC`, mensajes descartados).
  3. En `main.js`, `if (num && !isLidJid(jid))` impedía cerrar el sub-bot duplicado cuando Baileys devolvía el JID propio como `@lid` (dos sockets con la misma cuenta = mensajes que se roban).
- **Corrección:** fork propio `@nevi-dev/Ellen-Bails` (antes `baileys` de GitHub) con:
  - `lib/ellen/health.js`: watchdog que mide actividad **de aplicación** (los pings no cuentan), sonda real `encrypt/digest` cuando hay silencio, reciclado del socket con `connectionLost` (la sesión no se pierde) tras 2 sondas fallidas, cooldown de 5 min y detección de bloqueos del event loop.
  - `lib/ellen/cache.js` + `apply.js`: caché LRU con TTL, *stale-while-revalidate* y *single-flight* sobre `groupMetadata`, `groupFetchAllParticipating`, `communityMetadata`, `profilePictureUrl` y `onWhatsApp`, invalidada al instante por `groups.update` / `group-participants.update`.
  - `proto` + `shouldSyncHistoryMessage` con el default (solo excluye `FULL`) en `main.js` y `subbot.js`.
  - `resolvePrincipalNumber()` en `main.js`: si el JID es `@lid`, saca el teléfono real (`user.phoneNumber` → mapeo `signalRepository.lidMapping`) para que el cierre del sub duplicado sí ocurra.
  - Adaptador `src/utils/ellenLog.js` para que los avisos del watchdog queden en el NDJSON.
- **Verificación:** `node --check` en todos los archivos tocados; `tmp/test_ellen_core.mjs` sobre el fork (caché: hit, stale, *single-flight* 5→1, negativos, invalidación por prefijo; watchdog: 1 sonda fallida no reconecta, 2 sí y con `connectionLost`, sonda OK no reconecta, un `iq` de ping no cuenta como actividad y un `message` sí); `tmp/smoke_ellen.mjs` creó un socket real sin sesión y confirmó `ellen.version 7.1.0-ellen.1`, las 5 cachés instaladas y los frames contados. Reinicio con `pm2 restart ellen` sin errores de importación.
- [ ] Pendiente confirmar en producción que un silencio real (>12 min sin mensajes) dispara el reciclado y el principal vuelve a recibir sin reiniciar el proceso

### INC-026 — El bot decía "no eres admin" a un admin recién promovido
- **Evidencia:** en un grupo se agrega un administrador y, durante el siguiente minuto, los comandos con `admin: true` responden "Solo *administradores* del grupo pueden usar este comando".
- **Causa raíz:** había **tres** cachés distintas de la lista de participantes: la del fork (`groupMetadata`, 90 s), la de `groupMetaCache` (60 s) y una **cuarta local en `src/bus/handler.js`** (`groupParticipantsCache`, 60 s). Solo las dos primeras se invalidaban con `group-participants.update`; la del handler nunca, así que servía la lista vieja hasta un minuto después de la promoción. Además el fork servía metadata *stale* (ventana de 90 s) mientras revalidaba en segundo plano.
- **Corrección:**
  - `src/bus/handler.js`: se elimina la caché local; usa `getGroupParticipants()` de `groupMetaCache` (que sí se invalida).
  - Antes de negar un comando `admin`/`botAdmin`, el handler pide la lista **en vivo** (`getGroupParticipants(sock, jid, { fresh: true })` → `sock.ellen.refreshGroup`) y recalcula permisos una vez.
  - `lib/ellen/apply.js`: `groupMetadata` ya no sirve valores *stale* (`staleTtl: 0`) y acepta `{ fresh: true }`; nuevo `sock.ellen.refreshGroup(jid)`.
- **Verificación:** `tmp/test_ellen_admin_cache.mjs` con socket simulado: dos llamadas seguidas = 1 sola consulta (caché), `refreshGroup` trae el `admin` nuevo y lo deja cacheado, y `group-participants.update` invalida y vuelve a consultar (`invalidación por evento: true`).
- [x] Corregida y verificada

### INC-027 — Tras un corte el principal quedaba mudo para siempre
- **Evidencia:** `data/logs/errors-2026-12-06.ndjson` muestra el ciclo crónico `Conexión cerrada (500)` **cada 50 minutos** desde días atrás (06:41, 07:31, 08:21, 09:11, 10:01, 10:52, 11:42, 12:32, 13:22, 14:12, 15:02, 15:52) y, después, tres `Conexión cerrada (408)` a las 16:20/16:21 y **silencio total hasta el reinicio manual de las 17:09**. En ese hueco no hay ni un intento de reconexión ni un error: el proceso estaba online pero no entraba ni salía nada.
- **Causa raíz:** triple, y ninguna tiene que ver con la sesión (que era válida).
  1. **Watchdog con punto ciego:** `startWatchdog()` solo actuaba con `mainStatus === 'closed'`. Si el socket se quedaba en `starting` (handshake que nunca emite `open` ni `close`), o se creía `open` con el websocket ya cerrado, el watchdog no hacía nada y el bot quedaba mudo de por vida.
  2. **Cola de mensajes atascada:** `src/bus/handler.js` procesa como máximo 4 mensajes a la vez y no tenía timeout por tarea. Cuatro comandos colgados (descarga o API externa que nunca responde) bloqueaban la cola completa, aunque el socket estuviera perfecto. Eso se ve como "está conectado pero no contesta en ningún chat", grupos y privado.
  3. **Corte tratado como error grave:** los `500`/`428` (reciclado normal del servidor) usaban el backoff genérico de varios segundos, alargando el silencio en cada ciclo.
- **Corrección:**
  - `src/connection/main.js`: el watchdog corre cada 15 s y cubre los tres casos: `starting` de más de 100 s (descarta el socket y reintenta), `open` con websocket cerrado (2 ticks → reconecta) y `closed` sin reintento programado. `500`/`428` reconectan en ~1,2 s.
  - `src/connection/subbot.js`: guard de arranque de 120 s por sub (si no abre, se descarta el socket y se reintenta) y `500`/`428`/`503` con 1,2 s de espera.
  - `src/bus/handler.js`: cada tarea tiene un tope de 120 s; si se cuelga, se registra y **se libera el slot**, así la cola sigue avanzando.
  - `lib/ellen/health.js`: además de la actividad de aplicación, ahora hay **ping propio cada 60 s** (`iq w:p`, mide RTT y 3 fallos seguidos reciclan), **plazo de apertura** (3 min sin llegar a `open` → recicla) y detección de **websocket cerrado sin evento**.
- **Verificación:** `node --check` en `main.js`, `subbot.js`, `handler.js`, `groupMetaCache.js`, `health.js` y `apply.js`; `tmp/test_ellen_core.mjs` sigue pasando (caché y watchdog); `tmp/test_ellen_admin_cache.mjs` pasa; `pm2 restart ellen` → `Ellen-Bails 7.1.0-ellen.1 · caché + watchdog activos`, principal `584222016211` y 10 subs conectados sin errores nuevos.
- [ ] Pendiente confirmar en producción el reciclado real (sonda/ping) y que el bot vuelva a responder sin reiniciar el proceso

## Observaciones sin acción
- `Decrypted message with closed session.` (warn de libsignal) aparece al restaurar sub-bots. Es informativo y ya queda persistido; no bloquea la conexión.
