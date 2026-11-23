
export const ROWNER = '18096758983';

export const OWNERS = [
  ['18096758983', 'Nevi-Dev', true],
  ['18294868853', 'Dioneibi-rip', true],
  ['5218136068555', 'ellen', true],
  ['16028790660', 'frank', true],
  ['59178586729', 'only', true],
  ['5216141569718', 'dino', true],
  ['9779829141452', 'duarte', true],
  ['5354185002', 'Jinn', true],
];

export const OWNER_NUMBERS = OWNERS.map(([n]) => String(n).replace(/\D/g, ''));

export function isRownerNumber(num) {
  return String(num || '').replace(/\D/g, '') === ROWNER;
}

export function isOwnerNumber(num) {
  const n = String(num || '').replace(/\D/g, '');
  return OWNER_NUMBERS.includes(n);
}
