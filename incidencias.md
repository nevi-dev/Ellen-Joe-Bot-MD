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
- **Corrección:** se agregó `alyacore` (`https://api.alyacore.xyz/ai/chatgpt`, key de yuta) como tercer fallback tras Ellen y delirius.
- **Verificación:** `GET` directo → `{"status":true,"result":"ok"}`; comando completo con contexto simulado → `ia` y `gemini` responden "🦈 ok". Reinicio real: conexión y 5 sub-bots OK.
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

## Observaciones sin acción
- `Decrypted message with closed session.` (warn de libsignal) aparece al restaurar sub-bots. Es informativo y ya queda persistido; no bloquea la conexión.
