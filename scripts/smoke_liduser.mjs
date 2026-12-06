// Smoke test del sistema de ID interno de usuario (USER-xxxxxx-CC)
import db from '#db';
import {
  stableUserIdFromIdentity,
  parseInternalUserId,
  countryCodeFromJid,
  resolveUserIdentityForSender,
  mentionToSend,
  invalidateLidCache,
  lidToJidCache,
} from '#utils/lidUser.js';
import { cleanJidLocal } from '#db';

import fs from 'node:fs';
import { DB_PATH } from '#config';

fs.rmSync(DB_PATH, { force: true });
db.initDB();
db.migrateExtraColumns();

// Limpiar caches de prueba
lidToJidCache.clear();

console.log('--- Smoke: ID interno de usuario ---');

// 1. Generación de ID interno
const tests = [
  { jid: '521234567890@s.whatsapp.net', expect: /^USER-\d{6}-MX$/ },
  { jid: '549123456789@s.whatsapp.net', expect: /^USER-\d{6}-AR$/ },
  { jid: '57123456789@s.whatsapp.net', expect: /^USER-\d{6}-CO$/ },
  { jid: '58123456789@s.whatsapp.net', expect: /^USER-\d{6}-VE$/ },
  { jid: '120000000000@s.whatsapp.net', expect: /^USER-\d{6}-US$/ },
  { jid: '999999999999@s.whatsapp.net', expect: /^USER-\d{6}-XX$/ },
  { jid: '1234567890@lid', expect: /^USER-\d{6}-XX$/ }, // un LID no es un teléfono: país desconocido
];

let passed = 0;
for (const t of tests) {
  const id = stableUserIdFromIdentity(t.jid);
  const ok = t.expect.test(id);
  console.log(`${ok ? 'OK ' : 'FAIL'} stableUserIdFromIdentity(${t.jid}) => ${id}`);
  if (ok) passed++;
}
console.log(`${passed}/${tests.length} generaciones OK`);

// 2. Parseo de ID interno
const parsed = parseInternalUserId('USER-123456-MX');
console.log('parseInternalUserId(USER-123456-MX):', JSON.stringify(parsed));
console.log('parseInternalUserId(@USER-654321-CO.lid):', JSON.stringify(parseInternalUserId('@USER-654321-CO.lid')));

// 3. Country code
console.log('countryCodeFromJid(521234567890@s.whatsapp.net):', countryCodeFromJid('521234567890@s.whatsapp.net'));
console.log('countryCodeFromJid(549123456789@s.whatsapp.net):', countryCodeFromJid('549123456789@s.whatsapp.net'));

// 4. Mención (mentionToSend)
const mentionTests = [
  { target: '1234567890@s.whatsapp.net', expect: '@1234567890' },
  { target: '1234567890@lid', expect: '@1234567890' },
  { target: 'USER-123456-MX', expect: '' }, // sin LID/JID registrado -> ''
];
for (const t of mentionTests) {
  const m = mentionToSend(t.target);
  const ok = m === t.expect;
  console.log(`${ok ? 'OK ' : 'FAIL'} mentionToSend(${t.target}) => ${m || '(vacío)'} (esperado: ${t.expect || '(vacío)'})`);
}

// 5. Resolver remitente (con DB pre-cargada)
// Insertar manualmente un enlace LID->JID para prueba
db.linkLid('1234567890@lid', '1234567890@s.whatsapp.net');

const resolved = resolveUserIdentityForSender(null, '1234567890@lid', []);
console.log('resolveUserIdentityForSender(1234567890@lid) con LID en DB:');
console.log('  userId:', resolved.userId);
console.log('  realJid:', resolved.realJid);
console.log('  lid:', resolved.lid);

// 6. Caché de LID->JID
console.log('lidToJidCache.size tras resolución:', lidToJidCache.size);
invalidateLidCache('1234567890@lid');
console.log('lidToJidCache.size tras invalidate:', lidToJidCache.size);

// 7. Migración usuario LID->JID
const lidJid = '999123456789@lid';
const realJid = '1234567890@s.whatsapp.net';
const lidClean = cleanJidLocal(lidJid);
const realClean = cleanJidLocal(realJid);
const realInternal = stableUserIdFromIdentity(realClean);
const cc = countryCodeFromJid(realClean);

// Crear usuario LID primero
const lidId = stableUserIdFromIdentity(lidJid);
db.getUser(lidId); // asegurar creado
db.patchUser(lidId, { name: 'TestLid', exp: 100, level: 1 });
// Establecer lid y country del usuario LID
db.setUser(lidId, 'lid', lidClean);
db.setUser(lidId, 'country', 'XX'); // LID sin país detectado -> XX
db.setUser(lidId, 'internalId', stableUserIdFromIdentity(lidClean));

// Crear usuario JID real vacío
const realId = stableUserIdFromIdentity(realJid);
db.getUser(realId);

console.log('Antes de migrateUserLidToReal:');
console.log('  usuario LID:', JSON.stringify(db.getUser(lidId)));
console.log('  usuario real:', JSON.stringify(db.getUser(realId)));

db.migrateUserLidToReal(lidJid, realJid);

console.log('Después de migrateUserLidToReal:');
console.log('  usuario LID (debe tener metadatos mergedTo):', JSON.stringify(db.getUser(lidId)));
console.log('  usuario real (debe tener name/exp/level del LID):', JSON.stringify(db.getUser(realId)));

// Verificar que el JID real tiene el internalId, lid, country correctos
// El usuario real puede tener id = realClean (JID) o realInternal (ident interno)
const realAfterByJid = db.getUser(realClean);
const realAfterByInternal = db.getUser(realInternal);
const realAfter = realAfterByJid || realAfterByInternal;
console.log('  real (by JID):', realAfterByJid ? JSON.stringify(realAfterByJid).slice(0, 80) : 'null');
console.log('  real (by internalId):', realAfterByInternal ? JSON.stringify(realAfterByInternal).slice(0, 80) : 'null');
console.log('  real.internalId:', realAfter.internalId, '(esperado:', realInternal, ')');
console.log('  real.lid:', realAfter.lid, '(esperado:', lidClean, ')');
console.log('  real.country:', realAfter.country, '(esperado:', cc, ')');

const okInternal = realAfter.internalId === realInternal;
const okLid = realAfter.lid === lidClean;
const okCountry = realAfter.country === cc;
console.log('  internalId OK:', okInternal, '| lid OK:', okLid, '| country OK:', okCountry);

console.log('--- Smoke completado ---');
