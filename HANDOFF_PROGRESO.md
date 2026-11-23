# HANDOFF — Ellen-Joe-Bot-MD

**Estado:** **100% operativo y terminado.**
**Fecha:** 2026-11-22
**Destino:** `ellen-bot/` (ESM modular, código propio, sin comentarios, en español con estilo Ellen Joe).

**Smoke test final:** sintaxis `176/176` `.js` OK · `loadCommands()` → **176 archivos · 672 alias · 0 errores** · SQLite `initDB`/`migrateExtraColumns` OK sobre la base original · arranque real `node --experimental-sqlite src/index.js --qr` → banner, registro y QR generados.

---

## 1. Identidad y reglas vigentes

1. Un solo idioma: **español**, tono Ellen Joe (Victoria Housekeeping Co. · ZZZ). Sin multi-idioma ni `locales`.
2. `rowner` = **exclusivamente `18096758983`** (creador principal). Nunca se otorga a admins de grupo. Confirmado en `exec`, `exec2`, `restart`, `update` (`rowner: true`) y en `setowner` (doble filtro interno).
3. **Cero comentarios** (`//`, `/* */`) y cero créditos externos en todo el código. Verificado por escaneo automático.
4. Sin wrapper centralizado de API: **cada comando hace su `fetch` inline** en su propio archivo.
5. APIs de Ellen (`globalThis.ELLEN_API` → `apiowo.vercel.app` con `x-api-key`) **solo** en: `yt`, `fb`, `ig`, `spotify` e `IA (gemini/ia)`. Siempre con **fallback** a la API de respaldo (`globalThis.APIs.primary` + `globalThis.EXT_API_KEY`).
6. El resto de comandos con API usan `globalThis.APIs` (primary, delirius, vreden, zenzxz, siputzx, ootaizumi, lempi).

## 2. Lo que se reparó en esta sesión

### 2.1 Resolución de JID desde LID (recuperada)
- `src/utils/jid.js`: `isLidJid`, `participantPhone`, `participantLid`, `linkLid`, `findJidByLid`, `resolveLidFromParticipants`, `resolveJidAsync`, `resolveActionJid`.
- `src/db/client.js`: tabla nueva **`lid_map`** (lid ↔ jid) + `linkLid` / `findJidByLid` / `findLidByJid` / `linkLidUser` / `mergeLidUser` (fusiona XP/nivel de la fila LID temporal con la fila real).
- `src/bus/serialize.js`: `senderLid`, menciones normalizadas, `resolveMention`.
- `src/bus/handler.js`: tras leer metadatos del grupo, enlaza `p.lid ↔ p.phoneNumber` de TODOS los participantes, resuelve el remitente `@lid` → JID real antes de permisos.
- `src/bus/permissions.js`: admins/botAdmin comparados contra `p.id`, `p.lid`, `p.phoneNumber`, `p.jid`; bot reconocido por JID **y** `sock.user.lid`.
- `src/connection/main.js` + `subbot.js`: evento **`lid-mapping.update`** persiste el mapa automáticamente.
- Verificado: `999999@lid` → `18294868853@s.whatsapp.net` con `isAdmin: true` y cacheo en DB.

### 2.2 Contexto de canal oficial en TODOS los mensajes
- `src/connection/channelCtx.js` (nuevo): envuelve `sock.sendMessage` e inyecta `contextInfo: { isForwarded: true, forwardedNewsletterMessageInfo: { newsletterJid: 120363418071540900@newsletter, serverMessageId: '1', newsletterName } }` en text/image/video/audio/document/sticker/location/contact. Salta `react/delete/edit`.
- Canal configurable con `.setchannel`; usa `settings.newsletter_id`/`settings.nameid` con fallback a `LINKS`/`BRAND`.
- Verificado por simulación: los 3 tipos de media llevan el contexto y `react/delete` quedan intactos.

### 2.3 ping con edición en vivo
- `commands/main/ping.js`: envía "Midiendo latencia…", espera y **EDITA el mismo mensaje** (`{ text, edit: sent.key }`) con latencia real, tiempo de edición, estado del WebSocket y uptime. Alias: `ping p speed latencia`.

### 2.4 Audios automáticos con toggle `audios on/off`
- Columna nueva **`chats.audios`** (default 1) + migración sobre la DB existente.
- `commands/group/options.js`: toggles `audios/audio` (y todos los previos: welcome, goodbye, nsfw, alerts/detect, antilinks, antistatus, adminonly…).
- `commands/group/_hooks.js`: NO envía audios si `audios = 0` (privado y grupo). Verificado: default 1 → off 0 → hook respeta.
- `src/services/media.js`: índice de keywords construido una vez, ordenado por longitud, **sin acentos** (`SERÍA` matchea `seria`).

### 2.5 Menú completo + menú de audios
- `commands/main/menu.js`: todas las categorías reales del registro, prefijo dinámico, rol del usuario, canal, y enlace al menú de audios.
- `commands/main/menuaudios.js` (nuevo): alias `menuaudios menuaudio listaaudios audioslista menuadios`; lista las 32 entradas de `data/audios.json` con sus keywords y el toggle.

### 2.6 IA: qwen eliminado, Gemini con Ellen y contexto
- **`commands/ai/qwen.js` ELIMINADO.**
- `gemini.js` e `ia.js`: prompt de personalidad de Ellen Joe (desde el material rescatado de `.backup_ellen`) + bloque de **CONTEXTO ACTUAL**: nombre del grupo (o privado), nombre/identificador del usuario y su **rol** (`rowner`/`owner`/`admin`/usuario normal).
- Ellen API primero → fallback `APIs.primary` → fallback `delirius`. Guardas de HTML/JSON en todas las respuestas.
- Probado en vivo: responde en personaje y reconoce al rowner por nombre.

### 2.7 YouTube reparado (error `<!DOCTYPE html` resuelto)
- `play/ytmp3`, `play2/ytmp4`, `ytsearch`: búsqueda local con `yt-search` (nombre o URL → video, título, miniatura, duración, vistas, canal).
- **Guarda anti-HTML en todo el bot**: cada parseo lee el cuerpo y rechaza si empieza con `<` (19 archivos parcheados). Nunca más "Unexpected token '<'".
- Cadena de descarga: **Ellen API** (`/api/youtube`, campo `url`, upload CDN) → 7 APIs de respaldo (lempi, primary, vreden, zenzxz, siputzx, ootaizumi, delirius), cada una con guarda y error limpio acumulado si todas fallan.
- Probado en vivo: `.play ellen joe demo` → tarjeta de info + audio `.mp3` enviado; `.play2 <url>` → video `.mp4` enviado (Ellen API subió a CDN temporal).
- `spotify`: Ellen (`action: download`) → fallbacks; probado: carátula + audio. `fb`, `ig`, `tiktok`, `twitter`, `pinterest`, `imagen`, `mediafire`, `gdrive`, `apk`: multi-fuente con guardas, validación de URL (`http(s)`), errores limpios. `pinterest` corregido al endpoint vivo (`/search/pinterest?text=`).

### 2.8 Control bot on/off y paridad funcional
- `commands/group/bot.js`: `bot on|off` + alias directos `botoff`, `boton`, `botapagar`, `botencender`; admins pueden **reencender** aunque el bot esté apagado (exención en el handler).
- Paridad auditada contra la referencia externa: welcome/goodbye/alerts (`group-participants.update` + `groups.update`), antilink/antistatus (hooks con warn y kick), AFK, XP pasivo + bonus cada 5 niveles, limpieza de rolls, packs de stickers, NSFW, sub-bots, limpieza `tmp/`, `detect`→alerts, `setchannel`→`setlink`, `seticon`→`setpfp`. Sin huecos.
- `say` ahora reenvía media citado (imagen/video/audio/sticker) y texto con menciones.
- `ppcouple` con fuente nueva viva (WAbot-DB) tras la muerte de la anterior.
- `translate` con mymemory + fallback delirius (probado: "hola chica tiburón").

### 2.9 Velocidad
- Caché de metadatos de grupo: TTL 60s → **300s**, capacidad 400 (LXU simple).
- Índice de audios en memoria (sin recorrer JSON por mensaje), caché media/audios a nivel módulo, prepared statements y caché TTL ya existentes en DB.
- Sin lecturas repetidas de archivos grandes por mensaje.

## 3. Comandos (checklist 100%)

- **Main:** menu/help/ayuda/comandos/allmenu · menuaudios/listaaudios · ping/p/speed/latencia (edita) · infobot · status · suggest · invite · report
- **Descargas:** play/mp3/ytmp3 · play2/mp4/ytmp4 · ytsearch · tiktok · ig/reel · fb · spotify · twitter/x · pinterest · imagen · mediafire · gdrive · apk
- **IA:** gemini/gem (con `-img`) · ia/chatgpt/gpt/ellen — todas con personalidad Ellen y contexto
- **Grupos:** bot/boton/botoff · toggles (welcome, goodbye, nsfw, alerts/detect, antilinks, antistatus, adminonly, audios…) · kick/promote/demote/hidetag/tagall/link/revoke · warns · setwelcome/setgoodbye/setgp* · setprimary · clear/count/topcount/topinactive/groupinfo
- **Hooks pasivos:** audios por keyword (toggle), antilink, antistatus, AFK, XP, nivel/bonus, stats
- **Economía/Gacha/Perfil:** completa (28 + 24 + 15)
- **Stickers:** s/brat/bratv/qc/emojimix/toimg + packs completos
- **Sockets:** qr/code/join/leave/bots/subs/logout/reload/self/set* (rowner/owner correctos)
- **Anime/NSFW:** waifu/neko/ppcouple/reacciones + rule34/gelbooru/danbooru/xnxx/xvideos/reacciones
- **Owner (rowner):** exec/exec2/restart/update

## 4. Arranque

```bash
cd ellen-bot
npm install
npm start
npm start -- --pairing 18096758983
npm run qr
```

Verificar carga:
```bash
node --experimental-sqlite --input-type=module -e "import('./src/registry/loader.js').then(async m => console.log(await m.loadCommands()))"
```

Pruebas en vivo incluidas (sin WhatsApp, solo APIs): `scripts/prueba_play.mjs`, `prueba_ia.mjs`, `prueba_nucleo.mjs`, `prueba_lid.mjs`, `prueba_canal.mjs`, `prueba_descargas.mjs` — correr con `node --experimental-sqlite scripts/<archivo>.mjs`.

## 5. Notas operativas

- Si una fuente de descarga está caída, el comando lo dice limpio y prueba la siguiente; no imprime HTML ni revienta.
- Las APIs externas caídas hoy desde el sandbox (vreden/zenzxz/lempi/fare.ink DNS) pueden funcionar desde la máquina del usuario; la cadena lo cubre.
- `data/ellen.db` original conservada y migrada (`lid_map`, `chats.audios` añadidos sin perder datos).
- No re-introducir multi-idioma, wrapper centralizado de API, comentarios ni `rowner` para admins.
