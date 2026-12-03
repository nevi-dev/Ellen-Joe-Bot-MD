import db from '#db';

const CATALOG = [
  { id: 'potion', name: 'Poción HP', price: 250, field: 'inventory' },
  { id: 'stamina', name: 'Bebida de stamina', price: 200, field: 'inventory' },
  { id: 'pickaxe', name: 'Pico', price: 800, field: 'tools' },
  { id: 'rod', name: 'Caña', price: 700, field: 'tools' },
  { id: 'sword', name: 'Espada', price: 1200, field: 'weapons' },
  { id: 'totem', name: 'Tótem', price: 1500, field: 'inventory' },
];

export default {
  command: ['shop', 'tienda', 'buy', 'comprar', 'inventory', 'inv', 'inventario'],
  category: 'economy',
  description: 'Tienda e inventario RPG.',
  run: async ({ msg, usedPrefix, command, args, settings, chat }) => {
    if (chat && chat.economy === 0) {
      return msg.reply(`🦈 Economía desactivada. Un admin puede usar *${usedPrefix}economy on*.`);
    }
    const cur = settings?.currency || 'deniques';
    const cmd = String(command || '').toLowerCase();
    const cu = db.getChatUser(msg.chat, msg.sender);

    if (['inventory', 'inv', 'inventario'].includes(cmd)) {
      const inv = cu.inventory && typeof cu.inventory === 'object' ? cu.inventory : {};
      const tools = cu.tools && typeof cu.tools === 'object' ? cu.tools : {};
      const weapons = cu.weapons && typeof cu.weapons === 'object' ? cu.weapons : {};
      const lines = [];
      for (const [k, v] of Object.entries(inv)) lines.push(`› Ítem *${k}* ×${v}`);
      for (const [k, v] of Object.entries(tools)) lines.push(`› Herramienta *${k}* ×${v}`);
      for (const [k, v] of Object.entries(weapons)) lines.push(`› Arma *${k}* ×${v}`);
      return msg.reply(
        `🦈 *Inventario*\n` +
          `› Monedas: *${cu.coins || 0}* ${cur} · Banco: *${cu.bank || 0}*\n` +
          `› HP *${cu.health || 0}* · Stamina *${cu.stamina || 0}* · Magia *${cu.magic || 0}*\n` +
          (lines.length ? lines.join('\n') : '› Vacío. La productividad también.'),
      );
    }

    const itemId = (args[0] || '').toLowerCase();
    if (!itemId || itemId === 'list') {
      const lines = CATALOG.map((i) => `› *${i.id}* — ${i.name} · ${i.price} ${cur}`);
      return msg.reply(`🦈 *Tienda*\n${lines.join('\n')}\n\nCompra: *${usedPrefix}buy <id>*`);
    }
    const item = CATALOG.find((i) => i.id === itemId);
    if (!item) return msg.reply('🦈 Ítem desconocido.');
    if ((cu.coins || 0) < item.price) return msg.reply(`🦈 Te faltan ${cur}.`);
    const bag = typeof cu[item.field] === 'object' && cu[item.field] ? { ...cu[item.field] } : {};
    bag[item.id] = (bag[item.id] || 0) + 1;
    db.patchChatUser(msg.chat, msg.sender, {
      coins: (cu.coins || 0) - item.price,
      [item.field]: bag,
    });
    await msg.reply(`🦈 Compraste *${item.name}* (−${item.price} ${cur}).`);
  },
};
