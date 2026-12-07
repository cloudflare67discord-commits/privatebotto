require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
  Client, GatewayIntentBits, EmbedBuilder,
  ButtonBuilder, ButtonStyle, ActionRowBuilder,
  StringSelectMenuBuilder, UserSelectMenuBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// ═══════════════════════════════════════════════════════════════
//  PERSISTANCE JSON
// ═══════════════════════════════════════════════════════════════

const DATA_FILE = path.join(__dirname, 'data.json');

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      return JSON.parse(raw);
    }
  } catch (e) { console.error('Erreur chargement data:', e); }
  return { whitelist: [], economy: {}, cooldowns: {}, inventory: {} };
}

function saveData() {
  try {
    const data = {
      whitelist: [...whitelist],
      economy: Object.fromEntries(economy),
      cooldowns: Object.fromEntries(cooldowns),
      inventory: Object.fromEntries(inventory),
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
  } catch (e) { console.error('Erreur sauvegarde data:', e); }
}

// Chargement initial
const savedData = loadData();
const whitelist = new Set(savedData.whitelist.length ? savedData.whitelist : []);
const economy   = new Map(Object.entries(savedData.economy || {}));
const cooldowns = new Map(Object.entries(savedData.cooldowns || {}));
const inventory = new Map(Object.entries(savedData.inventory || {}));

// ═══════════════════════════════════════════════════════════════
//  CONFIG
// ═══════════════════════════════════════════════════════════════

const OWNER_ID = '1348347939474374786';

// S'assurer que l'owner est toujours dans la WL
whitelist.add(OWNER_ID);
saveData();

function isWL(id) { return whitelist.has(id); }

// ═══════════════════════════════════════════════════════════════
//  ÉCONOMIE
// ═══════════════════════════════════════════════════════════════

function getCoins(id) {
  if (!economy.has(id)) economy.set(id, 500);
  return economy.get(id);
}
function addCoins(id, n) {
  economy.set(id, Math.max(0, getCoins(id) + n));
  saveData();
}
function hasCoins(id, n) { return getCoins(id) >= n; }

function getInv(id) {
  if (!inventory.has(id)) inventory.set(id, {});
  return inventory.get(id);
}
function addItem(id, item) {
  const inv = getInv(id);
  inv[item] = (inv[item] || 0) + 1;
  saveData();
}
function removeItem(id, item) {
  const inv = getInv(id);
  if (!inv[item]) return false;
  inv[item]--;
  if (inv[item] === 0) delete inv[item];
  saveData();
  return true;
}

const SHOP_ITEMS = [
  { name: 'Rose',     emoji: '🌹', price: 150,  desc: 'Une rose pour quelqu\'un de spécial' },
  { name: 'Nounours', emoji: '🧸', price: 200,  desc: 'Un nounours tout doux' },
  { name: 'Bouquet',  emoji: '💐', price: 250,  desc: 'Un bouquet de fleurs' },
  { name: 'Couronne', emoji: '👑', price: 500,  desc: 'Symbole de prestige' },
  { name: 'Trophée',  emoji: '🏆', price: 750,  desc: 'Pour les vrais champions' },
  { name: 'Diamant',  emoji: '💎', price: 1000, desc: 'L\'objet le plus rare' },
  { name: 'Pizza',    emoji: '🍕', price: 80,   desc: 'Pour les soirées gaming' },
  { name: 'Coeur',    emoji: '❤️',  price: 120,  desc: 'Un coeur pour un ami' },
  { name: 'Alien',    emoji: '👽', price: 300,  desc: 'T\'es différent des autres' },
  { name: 'Feu',      emoji: '🔥', price: 90,   desc: 'Pour les moments chauds' },
  { name: 'Étoile',   emoji: '⭐', price: 180,  desc: 'Une étoile pour briller' },
  { name: 'Bombe',    emoji: '💣', price: 350,  desc: 'Une explosion symbolique' },
];

// ═══════════════════════════════════════════════════════════════
//  PARTIES EN COURS
// ═══════════════════════════════════════════════════════════════

const games = new Map();

// ═══════════════════════════════════════════════════════════════
//  READY
// ═══════════════════════════════════════════════════════════════

client.once('ready', () => {
  console.log('Connecté : ' + client.user.tag);
  client.user.setActivity('avec les amis', { type: 0 });
});

// ═══════════════════════════════════════════════════════════════
//  ROUTER
// ═══════════════════════════════════════════════════════════════

client.on('interactionCreate', async interaction => {
  try {
    // Vérif WL (sauf pour rejoindre un lobby UNO qui est géré séparément)
    if (!isWL(interaction.user.id)) {
      if (interaction.isChatInputCommand() || interaction.isButton() || interaction.isStringSelectMenu() || interaction.isUserSelectMenu()) {
        const reply = { content: '❌ Tu n\'es pas dans la whitelist.', ephemeral: true };
        if (interaction.replied || interaction.deferred) return interaction.followUp(reply);
        return interaction.reply(reply);
      }
    }
    if (interaction.isChatInputCommand())  return handleCommand(interaction);
    if (interaction.isButton())            return handleButton(interaction);
    if (interaction.isStringSelectMenu())  return handleSelect(interaction);
    if (interaction.isUserSelectMenu())    return handleUserSelect(interaction);
  } catch (err) {
    console.error('Erreur interaction :', err);
    try {
      const msg = { content: '⚠️ Une erreur est survenue.', ephemeral: true };
      if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
      else await interaction.reply(msg);
    } catch {}
  }
});

async function handleCommand(i) {
  const c = i.commandName;
  if (c === 'wl')           return cmdWL(i);
  if (c === 'mp')           return cmdMP(i);
  if (c === 'addcoins')     return cmdAddCoins(i);
  if (c === 'delcoins')     return cmdDelCoins(i);
  if (c === 'solde')        return cmdSolde(i);
  if (c === 'daily')        return cmdDaily(i);
  if (c === 'classement')   return cmdClassement(i);
  if (c === 'boutique')     return cmdBoutique(i);
  if (c === 'inventaire')   return cmdInventaire(i);
  if (c === 'offrir')       return cmdOffrir(i);
  if (c === 'pile-ou-face') return cmdPile(i);
  if (c === 'defi')         return cmdDefi(i);
  if (c === 'chifoumi')     return cmdChifoumi(i);
  if (c === 'blackjack')    return cmdBlackjack(i);
  if (c === 'slot')         return cmdSlot(i);
  if (c === 'mines')        return cmdMines(i);
  if (c === 'roulette')     return cmdRoulette(i);
  if (c === 'coin')         return cmdCoin(i);
  if (c === 'crash')        return cmdCrash(i);
  if (c === 'uno')          return cmdUno(i);
  if (c === 'tictactoe')    return cmdTicTacToe(i);
  if (c === 'pendu')        return cmdPendu(i);
  if (c === 'memory')       return cmdMemory(i);
}

async function handleButton(i) {
  const id = i.customId;
  if (id.startsWith('bj_'))           return handleBJ(i, id);
  if (id.startsWith('mines_'))        return handleMines(i, id);
  if (id.startsWith('slot_'))         return handleSlotReplay(i, id);
  if (id.startsWith('rlt_'))          return handleRouletteBtn(i, id);
  if (id.startsWith('cfd_'))          return handleDefiBtn(i, id);
  if (id.startsWith('cff_'))          return handleChifoumiBtn(i, id);
  if (id.startsWith('pendu_'))        return handlePendu(i, id);
  if (id.startsWith('ttt_'))          return handleTTT(i, id);
  if (id.startsWith('mem_'))          return handleMemory(i, id);
  if (id.startsWith('uno_'))          return handleUnoButton(i, id);
  if (id.startsWith('crash_'))        return handleCrash(i, id);
  if (id.startsWith('shop_confirm_')) return handleShopConfirm(i, id);
  if (id.startsWith('shop_cancel_'))  return i.update({ content: '❌ Achat annulé.', embeds: [], components: [] });
  if (id.startsWith('shop_buy_'))     return handleShopBuy(i, id);
  if (id.startsWith('coin_'))         return handleCoinBtn(i, id);
}

async function handleSelect(i) {
  const id = i.customId;
  if (id.startsWith('uno_color_'))  return handleUnoColor(i, id);
  if (id.startsWith('shop_offer_')) return handleShopOffer(i, id);
}

async function handleUserSelect(i) {
  const id = i.customId;
  if (id.startsWith('shop_giftwho_')) return handleShopGiftWho(i, id);
}

// ═══════════════════════════════════════════════════════════════
//  UTILITAIRES
// ═══════════════════════════════════════════════════════════════

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// Éditer un message de façon sécurisée
async function safeEdit(msg, data) {
  try { await msg.edit(data); } catch {}
}

// ═══════════════════════════════════════════════════════════════
//  COMMANDES WL / MP / COINS
// ═══════════════════════════════════════════════════════════════

async function cmdWL(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: '❌ Seul le propriétaire peut gérer la whitelist.', ephemeral: true });
  const sub = i.options.getSubcommand();

  if (sub === 'add') {
    const u = i.options.getUser('user');
    whitelist.add(u.id);
    if (!economy.has(u.id)) economy.set(u.id, 500);
    saveData();
    return i.reply({ embeds: [new EmbedBuilder().setTitle('✅ Whitelist').setDescription(`<@${u.id}> a été ajouté à la whitelist.`).setColor(0x57F287)] });
  }
  if (sub === 'remove') {
    const u = i.options.getUser('user');
    if (u.id === OWNER_ID) return i.reply({ content: '❌ Tu ne peux pas te retirer.', ephemeral: true });
    whitelist.delete(u.id);
    saveData();
    return i.reply({ embeds: [new EmbedBuilder().setTitle('🗑️ Whitelist').setDescription(`<@${u.id}> a été retiré de la whitelist.`).setColor(0xED4245)] });
  }
  if (sub === 'list') {
    const list = [...whitelist].map(id => `• <@${id}>`).join('\n') || 'Vide';
    return i.reply({ embeds: [new EmbedBuilder().setTitle('📋 Whitelist').setDescription(list).setColor(0x5865F2)] });
  }
}

async function cmdMP(i) {
  const target = i.options.getUser('user');
  const msg    = i.options.getString('message');
  if (!isWL(target.id)) return i.reply({ content: `❌ <@${target.id}> n'est pas dans la whitelist.`, ephemeral: true });
  try {
    await target.send({ embeds: [new EmbedBuilder()
      .setTitle('📨 Message privé via le bot')
      .setDescription(msg)
      .setFooter({ text: 'De : ' + i.user.username })
      .setColor(0x57F287)
      .setTimestamp()
    ]});
    await i.reply({ content: `✅ MP envoyé à <@${target.id}>.`, ephemeral: true });
  } catch {
    await i.reply({ content: `❌ Impossible d'envoyer un MP à <@${target.id}> (DMs fermés ?).`, ephemeral: true });
  }
}

async function cmdAddCoins(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: '❌ Réservé au propriétaire.', ephemeral: true });
  const target  = i.options.getUser('user');
  const montant = i.options.getInteger('montant');
  addCoins(target.id, montant);
  return i.reply({ embeds: [new EmbedBuilder()
    .setTitle('💰 Coins ajoutés')
    .setDescription(`<@${target.id}> a reçu **${montant} €**.\nNouveau solde : **${getCoins(target.id)} €**`)
    .setColor(0x57F287)
  ]});
}

async function cmdDelCoins(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: '❌ Réservé au propriétaire.', ephemeral: true });
  const target  = i.options.getUser('user');
  const montant = i.options.getInteger('montant');
  addCoins(target.id, -montant);
  return i.reply({ embeds: [new EmbedBuilder()
    .setTitle('💸 Coins retirés')
    .setDescription(`<@${target.id}> a perdu **${montant} €**.\nNouveau solde : **${getCoins(target.id)} €**`)
    .setColor(0xED4245)
  ]});
}

// ═══════════════════════════════════════════════════════════════
//  ÉCONOMIE — SOLDE / DAILY / CLASSEMENT
// ═══════════════════════════════════════════════════════════════

async function cmdSolde(i) {
  const bal = getCoins(i.user.id);
  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('💰 Solde de ' + i.user.username)
    .setDescription(`Tu possèdes **${bal} €** sur ton compte.`)
    .setColor(0xFFD700)
    .setThumbnail(i.user.displayAvatarURL())
  ]});
}

async function cmdDaily(i) {
  const now = Date.now();
  const last = cooldowns.get(i.user.id) || 0;
  const cd   = 86400000; // 24h

  if (now - last < cd) {
    const restant = cd - (now - last);
    const h = Math.floor(restant / 3600000);
    const m = Math.floor((restant % 3600000) / 60000);
    return i.reply({ embeds: [new EmbedBuilder()
      .setTitle('⏰ Daily déjà récupéré')
      .setDescription(`Reviens dans **${h}h ${m}min** pour ton prochain daily.`)
      .setColor(0xED4245)
    ], ephemeral: true });
  }

  const gain = Math.floor(Math.random() * 3) + 3; // 3 à 5 €
  addCoins(i.user.id, gain);
  cooldowns.set(i.user.id, now);
  saveData();

  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('🎁 Daily récupéré !')
    .setDescription(`Tu récupères **${gain} €** !\n💰 Solde : **${getCoins(i.user.id)} €**`)
    .setColor(0x57F287)
  ]});
}

async function cmdClassement(i) {
  // Initialiser tous les membres WL s'ils n'ont pas encore de solde
  for (const id of whitelist) {
    if (!economy.has(id)) economy.set(id, 500);
  }

  const sorted = [...economy.entries()]
    .filter(([id]) => whitelist.has(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);

  if (!sorted.length) return i.reply({ content: 'Personne n\'a encore de coins.', ephemeral: true });

  const medals = ['🥇', '🥈', '🥉'];
  const lines = sorted.map(([id, coins], k) =>
    `${medals[k] || `**${k+1}.**`} <@${id}> — **${coins} €**`
  ).join('\n');

  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('🏆 Classement')
    .setDescription(lines)
    .setColor(0xFFD700)
    .setFooter({ text: 'Membres de la whitelist uniquement' })
  ]});
}

// ═══════════════════════════════════════════════════════════════
//  BOUTIQUE
// ═══════════════════════════════════════════════════════════════

async function cmdBoutique(i) {
  const lines = SHOP_ITEMS.map(item =>
    `${item.emoji} **${item.name}** — ${item.price} €\n*${item.desc}*`
  ).join('\n\n');

  const rows = [];
  for (let r = 0; r < Math.ceil(SHOP_ITEMS.length / 4); r++) {
    const row = new ActionRowBuilder();
    SHOP_ITEMS.slice(r * 4, r * 4 + 4).forEach(item => {
      row.addComponents(new ButtonBuilder()
        .setCustomId('shop_buy_' + item.name)
        .setLabel(item.emoji + ' ' + item.name + ' (' + item.price + ' €)')
        .setStyle(ButtonStyle.Secondary));
    });
    rows.push(row);
  }

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🛒 Boutique')
      .setDescription(lines)
      .setColor(0x5865F2)
      .setFooter({ text: `Ton solde : ${getCoins(i.user.id)} €` })
    ],
    components: rows.slice(0, 5)
  });
}

async function handleShopBuy(i, id) {
  const itemName = id.replace('shop_buy_', '');
  const item = SHOP_ITEMS.find(x => x.name === itemName);
  if (!item) return i.reply({ content: '❌ Objet introuvable.', ephemeral: true });
  if (!hasCoins(i.user.id, item.price)) {
    return i.reply({ content: `❌ Pas assez d'euros. Il te faut **${item.price} €**, tu as **${getCoins(i.user.id)} €**.`, ephemeral: true });
  }

  const gid = 'shopconf_' + i.user.id + '_' + Date.now();
  games.set(gid, { item, userId: i.user.id });

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🛒 Confirmation d\'achat')
      .setDescription(`Tu veux acheter ${item.emoji} **${item.name}** pour **${item.price} €** ?\n\nSolde après achat : **${getCoins(i.user.id) - item.price} €**`)
      .setColor(0x5865F2)
    ],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('shop_confirm_' + gid).setLabel('✅ Acheter').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('shop_cancel_' + gid).setLabel('❌ Annuler').setStyle(ButtonStyle.Secondary),
    )],
    ephemeral: true
  });
}

async function handleShopConfirm(i, id) {
  const gid = id.replace('shop_confirm_', '');
  const g   = games.get(gid);
  if (!g || g.userId !== i.user.id) return i.update({ content: '⌛ Session expirée.', components: [] });
  games.delete(gid);

  if (!hasCoins(i.user.id, g.item.price)) {
    return i.update({ embeds: [new EmbedBuilder().setTitle('❌ Pas assez d\'euros.').setColor(0xED4245)], components: [] });
  }

  addCoins(i.user.id, -g.item.price);
  addItem(i.user.id, g.item.name);

  const wlUsers = [...whitelist].filter(uid => uid !== i.user.id);

  if (wlUsers.length === 0) {
    return i.update({
      embeds: [new EmbedBuilder()
        .setTitle('✅ Achat confirmé !')
        .setDescription(`Tu as acheté ${g.item.emoji} **${g.item.name}** !\n💰 Solde : **${getCoins(i.user.id)} €**`)
        .setColor(0x57F287)
      ],
      components: []
    });
  }

  const offrirGid = 'shopgift_' + i.user.id + '_' + g.item.name + '_' + Date.now();
  games.set(offrirGid, { item: g.item, userId: i.user.id });

  await i.update({
    embeds: [new EmbedBuilder()
      .setTitle('✅ Achat confirmé !')
      .setDescription(`Tu as acheté ${g.item.emoji} **${g.item.name}** !\n💰 Solde : **${getCoins(i.user.id)} €**\n\nTu veux l'offrir à quelqu'un ?`)
      .setColor(0x57F287)
    ],
    components: [new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId('shop_giftwho_' + offrirGid)
        .setPlaceholder('Choisir à qui offrir...')
        .setMinValues(0)
        .setMaxValues(1)
    )]
  });
}

async function handleShopGiftWho(i, id) {
  const gid = id.replace('shop_giftwho_', '');
  const g   = games.get(gid);
  if (!g || g.userId !== i.user.id) return i.update({ content: '⌛ Session expirée.', components: [] });
  games.delete(gid);

  if (i.values.length === 0) {
    return i.update({ content: '🎒 Objet gardé dans ton inventaire.', embeds: [], components: [] });
  }

  const targetId = i.values[0];
  if (!isWL(targetId)) return i.update({ content: `❌ <@${targetId}> n'est pas dans la whitelist.`, embeds: [], components: [] });
  if (targetId === i.user.id) return i.update({ content: '❌ Tu ne peux pas t\'offrir un cadeau tout seul.', embeds: [], components: [] });

  removeItem(i.user.id, g.item.name);
  addItem(targetId, g.item.name);

  await i.update({
    embeds: [new EmbedBuilder()
      .setTitle('🎁 Cadeau envoyé !')
      .setDescription(`${g.item.emoji} **${g.item.name}** offert à <@${targetId}> !`)
      .setColor(0x57F287)
    ],
    components: []
  });

  try {
    const target = await client.users.fetch(targetId);
    await target.send({ embeds: [new EmbedBuilder()
      .setTitle('🎁 Tu as reçu un cadeau !')
      .setDescription(`${g.item.emoji} **${i.user.username}** t'a offert un **${g.item.name}** !`)
      .setColor(0x57F287)
    ]});
  } catch {}
}

async function cmdInventaire(i) {
  const inv  = getInv(i.user.id);
  const keys = Object.keys(inv);
  if (!keys.length) return i.reply({ content: '🎒 Ton inventaire est vide.', ephemeral: true });
  const lines = keys.map(name => {
    const s = SHOP_ITEMS.find(x => x.name === name);
    return `${s ? s.emoji : '❓'} **${name}** x${inv[name]}`;
  }).join('\n');
  await i.reply({ embeds: [new EmbedBuilder().setTitle('🎒 Inventaire de ' + i.user.username).setDescription(lines).setColor(0x5865F2)] });
}

async function cmdOffrir(i) {
  const itemName = i.options.getString('objet');
  const target   = i.options.getUser('user');
  if (!isWL(target.id)) return i.reply({ content: `❌ <@${target.id}> n'est pas dans la whitelist.`, ephemeral: true });
  if (target.id === i.user.id) return i.reply({ content: '❌ Tu ne peux pas t\'offrir un cadeau tout seul.', ephemeral: true });

  const found = SHOP_ITEMS.find(x => x.name.toLowerCase() === itemName.toLowerCase());
  if (!found) return i.reply({ content: `❌ Objet "${itemName}" introuvable.`, ephemeral: true });
  if (!removeItem(i.user.id, found.name)) return i.reply({ content: `❌ Tu n'as pas de **${found.name}** dans ton inventaire.`, ephemeral: true });

  addItem(target.id, found.name);
  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('🎁 Cadeau offert !')
    .setDescription(`${found.emoji} **${i.user.username}** offre un **${found.name}** à <@${target.id}> !`)
    .setColor(0x57F287)
  ]});
  try {
    await target.send({ embeds: [new EmbedBuilder()
      .setTitle('🎁 Tu as reçu un cadeau !')
      .setDescription(`${found.emoji} **${i.user.username}** t'a offert un **${found.name}** !`)
      .setColor(0x57F287)
    ]});
  } catch {}
}

// ═══════════════════════════════════════════════════════════════
//  PILE OU FACE
// ═══════════════════════════════════════════════════════════════

async function cmdPile(i) {
  const r = Math.random() < 0.5;
  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('🪙 Pile ou Face')
    .setDescription(r ? '## 🪙 PILE' : '## 🎰 FACE')
    .setColor(r ? 0xFFD700 : 0x5865F2)
  ]});
}

// ═══════════════════════════════════════════════════════════════
//  COIN (pari pile ou face avec mise optionnelle)
// ═══════════════════════════════════════════════════════════════

async function cmdCoin(i) {
  const choix = i.options.getString('choix').toLowerCase();
  const mise  = i.options.getInteger('mise') || 0;

  if (!['pile', 'face'].includes(choix)) return i.reply({ content: '❌ Écris **pile** ou **face**.', ephemeral: true });
  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: `❌ Tu n'as pas assez d'euros (solde : **${getCoins(i.user.id)} €**).`, ephemeral: true });

  const gid = `coin_${i.user.id}_${choix}_${mise}_${Date.now()}`;

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🪙 Pile ou Face — Pari')
      .setDescription(`Tu parles sur **${choix === 'pile' ? '🪙 Pile' : '🎰 Face'}**${mise > 0 ? `\nMise : **${mise} €**` : '\nSans mise'}`)
      .setColor(0x5865F2)
    ],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`coin_flip_${gid}`).setLabel('🪙 Lancer la pièce').setStyle(ButtonStyle.Primary)
    )]
  });
}

async function handleCoinBtn(i, id) {
  if (!id.startsWith('coin_flip_coin_')) return;

  const inner = id.replace('coin_flip_coin_', '');
  const segs  = inner.split('_');
  const ts    = segs[segs.length - 1];
  const mise  = parseInt(segs[segs.length - 2]);
  const choix = segs[segs.length - 3];
  const uid   = segs.slice(0, segs.length - 3).join('_');

  if (i.user.id !== uid) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });
  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.update({ content: '❌ Plus assez d\'euros.', embeds: [], components: [] });

  const result = Math.random() < 0.5 ? 'pile' : 'face';
  const win    = choix === result;

  if (mise > 0) {
    if (win) addCoins(i.user.id, mise);
    else addCoins(i.user.id, -mise);
  }

  await i.deferUpdate();

  const animations = [
    { title: '🪙 Pile ou Face', desc: '🌀 La pièce tourne...', color: 0x5865F2 },
    { title: '🪙 Pile ou Face', desc: '💫 Elle est en l\'air...', color: 0x5865F2 },
    { title: '🪙 Pile ou Face', desc: '⬇️ Elle retombe...', color: 0x5865F2 },
  ];

  for (const frame of animations) {
    await safeEdit(i.message, {
      embeds: [new EmbedBuilder().setTitle(frame.title).setDescription(frame.desc).setColor(frame.color)],
      components: []
    });
    await sleep(500);
  }

  const finalDesc = `## ${result === 'pile' ? '🪙 PILE' : '🎰 FACE'}\n\n` +
    (mise > 0
      ? (win ? `✅ Tu gagnes **${mise} €** !\n💰 Solde : **${getCoins(i.user.id)} €**` : `❌ Tu perds **${mise} €**.\n💰 Solde : **${getCoins(i.user.id)} €**`)
      : (win ? '✅ Bien joué !' : '❌ Raté !'));

  await safeEdit(i.message, {
    embeds: [new EmbedBuilder()
      .setTitle('🪙 Pile ou Face — Résultat')
      .setDescription(finalDesc)
      .setColor(win ? 0x57F287 : 0xED4245)
    ],
    components: []
  });
}

// ═══════════════════════════════════════════════════════════════
//  DÉFI (Action ou Vérité)
// ═══════════════════════════════════════════════════════════════

const VERITES = [
  'C\'est quoi ton plus gros mensonge ?', 'T\'as déjà volé quelque chose ?',
  'C\'est quoi ton pire souvenir ?', 'T\'as un secret que personne sait ?',
  'C\'est quoi ta plus grande peur ?', 'T\'as déjà trahi un ami ?',
  'La chose la plus bizarre que t\'as faite ?', 'T\'as pleuré devant quelqu\'un récemment ?',
  'Ton plus grand regret ?', 'Tu ferais quoi avec 1 million demain ?',
  'T\'as déjà espionné le téléphone de quelqu\'un ?', 'Ta pire phase de ta vie ?',
  'Le truc le plus gênant que t\'as fait en public ?', 'T\'as déjà menti à tes parents sur quelque chose de gros ?',
];
const ACTIONS = [
  'Fais 20 pompes.', 'Envoie un message bizarre à la dernière personne dans tes contacts.',
  'Imite quelqu\'un du groupe.', 'Chante 10 secondes d\'une chanson au hasard.',
  'Dis quelque chose de gênant sur toi.', 'Fais un dessin au hasard et envoie-le.',
  'Écris un poème de 4 lignes maintenant.', 'Fais une blague nulle.',
  'Mets ton plus vieux mème en photo de profil pendant 10 min.',
  'Fais une imitation vocale d\'un personnage connu.', 'Envoie un mème au hasard dans le chat.',
  'Décris ta journée comme si c\'était un film d\'action.',
];

async function cmdDefi(i) {
  const target = i.options.getUser('user');
  if (!isWL(target.id)) return i.reply({ content: `❌ <@${target.id}> n'est pas dans la whitelist.`, ephemeral: true });
  if (target.id === i.user.id) return i.reply({ content: '❌ Tu ne peux pas te défier toi-même.', ephemeral: true });

  const gid = `cfd_${i.user.id}_${target.id}_${Date.now()}`;
  games.set(gid, { challenger: i.user.id, target: target.id });

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🎭 Action ou Vérité')
      .setDescription(`<@${target.id}>, **${i.user.username}** te défie !\nQu'est-ce que tu choisis ?`)
      .setColor(0x5865F2)
    ],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`cfd_v_${gid}`).setLabel('🔵 Vérité').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`cfd_a_${gid}`).setLabel('🔴 Action').setStyle(ButtonStyle.Danger),
    )]
  });
}

async function handleDefiBtn(i, id) {
  const parts = id.split('_');
  if (parts[1] === 'rep') return handleDefiRep(i, id);

  const type = parts[1]; // 'v' ou 'a'
  const gid  = parts.slice(2).join('_');
  const g    = games.get(gid);
  if (!g) return i.update({ embeds: [new EmbedBuilder().setTitle('⌛ Ce défi a expiré.').setColor(0xED4245)], components: [] });
  if (i.user.id !== g.target) return i.reply({ content: '❌ Ce défi ne te concerne pas.', ephemeral: true });

  const list  = type === 'v' ? VERITES : ACTIONS;
  const choix = list[Math.floor(Math.random() * list.length)];
  const label = type === 'v' ? 'Vérité' : 'Action';
  const emoji = type === 'v' ? '🔵' : '🔴';

  await i.update({
    embeds: [new EmbedBuilder()
      .setTitle(`${emoji} Défi : ${label}`)
      .setDescription(`<@${g.target}> a choisi **${label}**\n\n> ${choix}\n\nClique sur "Répondre" pour envoyer ta réponse en DM au challenger.`)
      .setColor(type === 'v' ? 0x5865F2 : 0xED4245)
    ],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`cfd_rep_${gid}_${type}`).setLabel('📨 Répondre').setStyle(ButtonStyle.Success)
    )]
  });
}

async function handleDefiRep(i, id) {
  const parts = id.split('_');
  const type  = parts[parts.length - 1];
  const gid   = parts.slice(3, parts.length - 1).join('_');
  const g     = games.get(gid);
  if (!g) return i.reply({ content: '⌛ Défi expiré.', ephemeral: true });
  if (i.user.id !== g.target) return i.reply({ content: '❌ C\'est pas ton défi.', ephemeral: true });

  await i.reply({ content: '📨 Je t\'envoie un MP, réponds-y !', ephemeral: true });

  let dmChannel;
  try {
    dmChannel = await i.user.createDM();
    await dmChannel.send('📝 Envoie ta réponse ici (un seul message) pour le défi. Tu as **2 minutes**.');
  } catch {
    return i.followUp({ content: '❌ Impossible de t\'envoyer un MP (DMs fermés ?).', ephemeral: true });
  }

  const collector = dmChannel.createMessageCollector({ filter: m => m.author.id === i.user.id, max: 1, time: 120000 });
  collector.on('collect', async msg => {
    try {
      const challenger = await client.users.fetch(g.challenger);
      await challenger.send({ embeds: [new EmbedBuilder()
        .setTitle('📨 Réponse au défi')
        .setDescription(msg.content)
        .setFooter({ text: `Réponse de ${i.user.username} au défi ${type === 'v' ? 'Vérité' : 'Action'}` })
        .setColor(0x57F287)
      ]});
      await dmChannel.send('✅ Ta réponse a été envoyée !');
    } catch {
      await dmChannel.send('❌ Impossible d\'envoyer la réponse.').catch(() => {});
    }
    games.delete(gid);
  });
  collector.on('end', (col) => {
    if (col.size === 0) dmChannel.send('⌛ Temps écoulé.').catch(() => {});
  });
}

// ═══════════════════════════════════════════════════════════════
//  CHIFOUMI
// ═══════════════════════════════════════════════════════════════

const CF_EMOJI = { pierre: '🪨', feuille: '📄', ciseaux: '✂️' };
const CF_WIN   = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };

async function cmdChifoumi(i) {
  const opp  = i.options.getUser('adversaire');
  const mise = i.options.getInteger('mise') || 0;

  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: `❌ Pas assez d'euros (tu as **${getCoins(i.user.id)} €**).`, ephemeral: true });

  if (!opp) {
    // Solo contre le bot
    const gid = `cff_${i.user.id}_${Date.now()}`;
    games.set(gid, { solo: true, p1: i.user.id, mise });
    return i.reply({
      embeds: [new EmbedBuilder()
        .setTitle('🪨📄✂️ Chifoumi — Contre le bot')
        .setDescription(`${mise > 0 ? `Mise : **${mise} €**\n\n` : ''}Fais ton choix :`)
        .setColor(0x5865F2)
      ],
      components: [cfRow(`cff_bot_${gid}`)]
    });
  }

  if (!isWL(opp.id)) return i.reply({ content: `❌ <@${opp.id}> n'est pas dans la whitelist.`, ephemeral: true });
  if (opp.id === i.user.id) return i.reply({ content: '❌ Tu ne peux pas jouer contre toi-même.', ephemeral: true });
  if (mise > 0 && !hasCoins(opp.id, mise)) return i.reply({ content: `❌ <@${opp.id}> n'a pas assez d'euros.`, ephemeral: true });

  const gid = `cff_${i.user.id}_${Date.now()}`;
  games.set(gid, { solo: false, p1: i.user.id, p2: opp.id, choices: {}, mise });

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🪨📄✂️ Chifoumi 1v1')
      .setDescription(`<@${i.user.id}> défie <@${opp.id}> !\n${mise > 0 ? `Mise : **${mise} €**\n\n` : '\n'}Les deux joueurs doivent choisir leur main.\n*Le choix est secret jusqu'à la révélation.*`)
      .addFields(
        { name: `<@${i.user.id}>`, value: '⏳ En attente...', inline: true },
        { name: `<@${opp.id}>`, value: '⏳ En attente...', inline: true }
      )
      .setColor(0x5865F2)
    ],
    components: [cfRow(`cff_pick_${gid}`)]
  });
}

function cfRow(prefix) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${prefix}_pierre`).setLabel('🪨 Pierre').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_feuille`).setLabel('📄 Feuille').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_ciseaux`).setLabel('✂️ Ciseaux').setStyle(ButtonStyle.Secondary),
  );
}

async function handleChifoumiBtn(i, id) {
  // Format: cff_<action>_<gid...>_<choice>
  const parts  = id.split('_');
  const action = parts[1]; // 'bot' ou 'pick'
  const choice = parts[parts.length - 1]; // 'pierre', 'feuille', 'ciseaux'
  // gid est tout ce qui est entre l'action et le choix
  const gid = parts.slice(2, parts.length - 1).join('_');
  const g   = games.get(gid);

  if (!g) return i.update({ embeds: [new EmbedBuilder().setTitle('⌛ Partie expirée.').setColor(0xED4245)], components: [] });

  if (action === 'bot') {
    if (i.user.id !== g.p1) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });
    const bot = ['pierre', 'feuille', 'ciseaux'][Math.floor(Math.random() * 3)];

    await i.deferUpdate();

    for (const frame of ['**1...**', '**1... 2...**', '**1... 2... 3 !**']) {
      await safeEdit(i.message, {
        embeds: [new EmbedBuilder().setTitle('🪨📄✂️ Chifoumi').setDescription(frame).setColor(0x5865F2)],
        components: []
      });
      await sleep(600);
    }

    const res = choice === bot ? 'Égalité !' : CF_WIN[choice] === bot ? '✅ Tu gagnes !' : '❌ Le bot gagne !';
    const win = CF_WIN[choice] === bot;
    const draw = choice === bot;

    let coinsMsg = '';
    if (g.mise > 0) {
      if (draw) { coinsMsg = '\nÉgalité, mise remboursée.'; }
      else if (win) { addCoins(g.p1, g.mise); coinsMsg = `\n✅ Tu gagnes **${g.mise} €** ! 💰 Solde : **${getCoins(g.p1)} €**`; }
      else { addCoins(g.p1, -g.mise); coinsMsg = `\n❌ Tu perds **${g.mise} €**. 💰 Solde : **${getCoins(g.p1)} €**`; }
    }

    games.delete(gid);
    await safeEdit(i.message, {
      embeds: [new EmbedBuilder()
        .setTitle('🪨📄✂️ Chifoumi — Résultat')
        .setDescription(`Toi : ${CF_EMOJI[choice]} **${choice}**\nBot : ${CF_EMOJI[bot]} **${bot}**\n\n**${res}**${coinsMsg}`)
        .setColor(win ? 0x57F287 : draw ? 0xFFD700 : 0xED4245)
      ],
      components: []
    });
    return;
  }

  if (action === 'pick') {
    if (i.user.id !== g.p1 && i.user.id !== g.p2) return i.reply({ content: '❌ T\'es pas dans cette partie.', ephemeral: true });
    if (g.choices[i.user.id]) return i.reply({ content: '✅ T\'as déjà choisi !', ephemeral: true });

    g.choices[i.user.id] = choice;
    await i.reply({ content: `🤫 Tu as choisi ${CF_EMOJI[choice]} (secret).`, ephemeral: true });

    const p1Done = !!g.choices[g.p1];
    const p2Done = !!g.choices[g.p2];

    if (!p1Done || !p2Done) {
      await safeEdit(i.message, {
        embeds: [new EmbedBuilder()
          .setTitle('🪨📄✂️ Chifoumi 1v1')
          .setDescription(`${g.mise > 0 ? `Mise : **${g.mise} €**\n\n` : ''}En attente des deux joueurs...`)
          .addFields(
            { name: `<@${g.p1}>`, value: g.choices[g.p1] ? '✅ A choisi' : '⏳ En attente...', inline: true },
            { name: `<@${g.p2}>`, value: g.choices[g.p2] ? '✅ A choisi' : '⏳ En attente...', inline: true }
          )
          .setColor(0x5865F2)
        ]
      });
      return;
    }

    // Les deux ont choisi
    const c1 = g.choices[g.p1], c2 = g.choices[g.p2];

    for (const frame of ['**1...**', '**1... 2...**', '**1... 2... 3 !**']) {
      await safeEdit(i.message, {
        embeds: [new EmbedBuilder().setTitle('🪨📄✂️ Chifoumi 1v1').setDescription(frame).setColor(0x5865F2)],
        components: []
      });
      await sleep(600);
    }
    await sleep(400);

    const draw     = c1 === c2;
    const p1wins   = !draw && CF_WIN[c1] === c2;
    const winnerId = draw ? null : p1wins ? g.p1 : g.p2;
    const res      = draw ? '🤝 Égalité !' : p1wins ? `✅ <@${g.p1}> gagne !` : `✅ <@${g.p2}> gagne !`;

    let coinsMsg = '';
    if (g.mise > 0) {
      if (!winnerId) { coinsMsg = '\n🤝 Égalité, mises remboursées.'; }
      else {
        const loserId = winnerId === g.p1 ? g.p2 : g.p1;
        addCoins(winnerId, g.mise);
        addCoins(loserId, -g.mise);
        coinsMsg = `\n<@${winnerId}> gagne **${g.mise} €** !`;
      }
    }

    games.delete(gid);
    await safeEdit(i.message, {
      embeds: [new EmbedBuilder()
        .setTitle('🪨📄✂️ Chifoumi — Résultat')
        .setDescription(`<@${g.p1}> : ${CF_EMOJI[c1]} **${c1}**\n<@${g.p2}> : ${CF_EMOJI[c2]} **${c2}**\n\n**${res}**${coinsMsg}`)
        .setColor(winnerId ? 0x57F287 : 0xFFD700)
      ],
      components: []
    });
  }
}

// ═══════════════════════════════════════════════════════════════
//  BLACKJACK
// ═══════════════════════════════════════════════════════════════

function newDeck() {
  const deck = [];
  for (const s of ['♠', '♥', '♦', '♣'])
    for (const v of ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'])
      deck.push([v, s]);
  return deck.sort(() => Math.random() - 0.5);
}
function cardVal(c) { return c[0] === 'A' ? 11 : ['J', 'Q', 'K'].includes(c[0]) ? 10 : +c[0]; }
function handTot(h) {
  let t = h.reduce((s, c) => s + cardVal(c), 0);
  let a = h.filter(c => c[0] === 'A').length;
  while (t > 21 && a--) t -= 10;
  return t;
}
function cardEmoji(c) {
  const suits = { '♠': '♠️', '♥': '❤️', '♦': '♦️', '♣': '♣️' };
  return `\`${c[0]}${suits[c[1]] || c[1]}\``;
}
function showHand(h, hide = false) {
  return h.map((c, k) => hide && k === 1 ? '`🂠`' : cardEmoji(c)).join(' ');
}

function bjEmbed(g, msg = '') {
  const pt = handTot(g.ph);
  const dt = g.done ? handTot(g.dh) : '?';
  const col = msg.includes('gagnes') || msg.includes('gagnes') ? 0x57F287 : msg.includes('perds') || msg.includes('Bust') ? 0xED4245 : 0x2D7D46;

  const ptBar = pt > 21 ? '💥 BUST' : pt === 21 ? '🌟 21 !' : `${pt}`;
  const dtBar = g.done ? (dt > 21 ? '💥 BUST' : `${dt}`) : '?';

  return new EmbedBuilder()
    .setTitle('🃏 Blackjack')
    .addFields(
      { name: '🏦 Croupier', value: `${showHand(g.dh, !g.done)}\n**Score : ${dtBar}**`, inline: true },
      { name: '🧑 Ta main', value: `${showHand(g.ph)}\n**Score : ${ptBar}**`, inline: true },
    )
    .addFields({ name: '\u200B', value: g.mise > 0 ? `💰 Mise : **${g.mise} €** | Solde : **${getCoins(g.uid)} €**` : '*Sans mise*' })
    .setDescription(msg ? `\n> **${msg}**` : null)
    .setColor(col)
    .setFooter({ text: 'Tirer = prendre une carte • Rester = passer la main au croupier • Doubler = doubler la mise et tirer une carte' });
}

function bjRows(gid, done) {
  if (done) return [];
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`bj_hit_${gid}`).setLabel('🃏 Tirer').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`bj_stand_${gid}`).setLabel('🛑 Rester').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`bj_double_${gid}`).setLabel('⚡ Doubler').setStyle(ButtonStyle.Danger),
  )];
}

async function cmdBlackjack(i) {
  const mise = i.options.getInteger('mise') || 0;
  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: `❌ Pas assez d'euros (tu as **${getCoins(i.user.id)} €**).`, ephemeral: true });

  const deck = newDeck();
  const g    = { deck, ph: [deck.pop(), deck.pop()], dh: [deck.pop(), deck.pop()], done: false, uid: i.user.id, mise };
  const gid  = `bj_${i.user.id}_${Date.now()}`;
  games.set(gid, g);

  if (handTot(g.ph) === 21) {
    const gain = mise > 0 ? Math.floor(mise * 1.5) : 0;
    if (mise > 0) addCoins(i.user.id, gain);
    g.done = true; games.delete(gid);
    return i.reply({ embeds: [bjEmbed(g, `🎉 Blackjack ! ${mise > 0 ? `Tu gagnes **${gain} €** !` : ''}`)] });
  }
  await i.reply({ embeds: [bjEmbed(g)], components: bjRows(gid, false) });
}

async function handleBJ(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const gid    = parts.slice(2).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: '⌛ Partie expirée.', embeds: [], components: [] });
  if (g.uid !== i.user.id) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });

  if (action === 'double') {
    if (g.mise > 0 && !hasCoins(i.user.id, g.mise)) return i.reply({ content: '❌ Pas assez d\'euros pour doubler.', ephemeral: true });
    if (g.mise > 0) { addCoins(i.user.id, -g.mise); g.mise *= 2; }
    g.ph.push(g.deck.pop());
    return finishBJ(i, g, gid);
  }
  if (action === 'hit') {
    g.ph.push(g.deck.pop());
    const t = handTot(g.ph);
    if (t > 21) {
      if (g.mise > 0) addCoins(i.user.id, -g.mise);
      g.done = true; games.delete(gid);
      return i.update({ embeds: [bjEmbed(g, `💥 Bust ! ${g.mise > 0 ? `Tu perds **${g.mise} €**.` : ''}`)], components: [] });
    }
    if (t === 21) return finishBJ(i, g, gid);
    return i.update({ embeds: [bjEmbed(g)], components: bjRows(gid, false) });
  }
  if (action === 'stand') return finishBJ(i, g, gid);
}

async function finishBJ(i, g, gid) {
  while (handTot(g.dh) < 17) g.dh.push(g.deck.pop());
  g.done = true; games.delete(gid);
  const pt = handTot(g.ph), dt = handTot(g.dh);
  let msg;
  if (dt > 21 || pt > dt) {
    if (g.mise > 0) addCoins(g.uid, g.mise);
    msg = `✅ Tu gagnes !${g.mise > 0 ? ` **${g.mise} €** !` : ''}`;
  } else if (pt === dt) {
    msg = `🤝 Égalité.${g.mise > 0 ? ' Mise remboursée.' : ''}`;
  } else {
    if (g.mise > 0) addCoins(g.uid, -g.mise);
    msg = `❌ Tu perds.${g.mise > 0 ? ` **${g.mise} €**.` : ''}`;
  }
  return i.update({ embeds: [bjEmbed(g, msg)], components: [] });
}

// ═══════════════════════════════════════════════════════════════
//  SLOT MACHINE
// ═══════════════════════════════════════════════════════════════

const SLOT_S = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '7️⃣'];
const SLOT_M = { '💎': 20, '7️⃣': 15, '⭐': 8, '🍇': 5, '🍊': 4, '🍋': 3, '🍒': 2 };

function spinSlot(uid, mise) {
  const r = Array.from({ length: 3 }, () => SLOT_S[Math.floor(Math.random() * SLOT_S.length)]);
  let result = '', win = false, gain = 0;

  if (r[0] === r[1] && r[1] === r[2]) {
    const m = SLOT_M[r[0]] || 3; gain = mise * m; win = true;
    result = `🎉 TRIPLE ${r[0]} **×${m}** !`;
  } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) {
    gain = Math.floor(mise * 1.5); win = true;
    result = '✅ Paire ! **×1.5**';
  } else {
    result = '❌ Pas de chance.';
  }

  if (mise > 0) {
    if (win) addCoins(uid, gain - mise);
    else addCoins(uid, -mise);
  }

  const embed = new EmbedBuilder()
    .setTitle('🎰 Machine à sous')
    .setDescription(
      `╔══════════════╗\n` +
      `║  ${r[0]}  │  ${r[1]}  │  ${r[2]}  ║\n` +
      `╚══════════════╝\n\n` +
      result + '\n\n' +
      (mise > 0
        ? (win ? `💰 Tu gagnes **${gain} €** !` : `💸 Tu perds **${mise} €**.`) + `\n💳 Solde : **${getCoins(uid)} €**`
        : '*Sans mise — juste pour le fun*')
    )
    .setColor(r[0] === r[1] && r[1] === r[2] ? 0xFFD700 : win ? 0x57F287 : 0xED4245);

  return embed;
}

async function cmdSlot(i) {
  const mise = i.options.getInteger('mise') || 0;
  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: `❌ Pas assez d'euros (tu as **${getCoins(i.user.id)} €**).`, ephemeral: true });

  const embed = spinSlot(i.user.id, mise);
  const gid   = `slot_${i.user.id}_${mise}_${Date.now()}`;

  await i.reply({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_replay_${mise}_${gid}`).setLabel(`🎰 Rejouer${mise > 0 ? ` (${mise} €)` : ''}`).setStyle(ButtonStyle.Primary)
    )]
  });
}

async function handleSlotReplay(i, id) {
  const parts = id.split('_');
  const mise  = parseInt(parts[2]);
  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.update({ content: '❌ Plus assez d\'euros.', embeds: [], components: [] });

  const embed = spinSlot(i.user.id, mise);
  const gid   = `slot_${i.user.id}_${mise}_${Date.now()}`;

  await i.update({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_replay_${mise}_${gid}`).setLabel(`🎰 Rejouer${mise > 0 ? ` (${mise} €)` : ''}`).setStyle(ButtonStyle.Primary)
    )]
  });
}

// ═══════════════════════════════════════════════════════════════
//  MINES
// ═══════════════════════════════════════════════════════════════

async function cmdMines(i) {
  const mise   = i.options.getInteger('mise') || 0;
  const nbombs = Math.min(i.options.getInteger('bombes') || 5, 20);

  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: `❌ Pas assez d'euros (tu as **${getCoins(i.user.id)} €**).`, ephemeral: true });

  const SIZE = 5, TOTAL = SIZE * SIZE;
  const grid = Array(TOTAL).fill('safe');
  const bset = new Set();
  while (bset.size < nbombs) bset.add(Math.floor(Math.random() * TOTAL));
  bset.forEach(k => { grid[k] = 'bomb'; });

  const totalSafe = TOTAL - nbombs;
  const gid = `mines_${i.user.id}_${Date.now()}`;
  const g   = { grid, revealed: Array(TOTAL).fill(false), nbombs, SIZE, safe: 0, totalSafe, uid: i.user.id, mise, active: true };
  games.set(gid, g);

  if (mise > 0) addCoins(i.user.id, -mise);

  await i.reply({ embeds: [minesEmbed(g)], components: minesRows(gid, g, false) });
}

function minesMult(g) {
  if (g.safe === 0) return 1.0;
  const ratio = g.safe / Math.max(g.totalSafe, 1);
  return Math.max(1.0, parseFloat((1 + ratio * (g.nbombs / 5) * 3).toFixed(2)));
}

function minesEmbed(g) {
  const mult     = minesMult(g).toFixed(2);
  const potential = g.mise > 0 ? Math.floor(g.mise * parseFloat(mult)) : 0;
  const pct      = Math.round((g.safe / g.totalSafe) * 100);
  const bar      = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));

  return new EmbedBuilder()
    .setTitle('💣 Mines')
    .setDescription(
      `**${g.nbombs} 💣 bombes** cachées sur la grille 5×5\n\n` +
      `✅ Cases trouvées : **${g.safe}/${g.totalSafe}**\n` +
      `\`[${bar}] ${pct}%\`\n\n` +
      `📈 Multiplicateur actuel : **×${mult}**\n` +
      (g.mise > 0 ? `💰 Gain si Cash Out maintenant : **${potential} €**\n` : '') +
      `\n> Clique sur une case ou **Cash Out** pour encaisser.`
    ).setColor(0xFEE75C);
}

function minesRows(gid, g, done) {
  const rows = [];
  for (let r = 0; r < g.SIZE; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < g.SIZE; c++) {
      const idx = r * g.SIZE + c;
      const rev = g.revealed[idx];
      const isBomb = g.grid[idx] === 'bomb';
      row.addComponents(new ButtonBuilder()
        .setCustomId(`mines_click_${gid}_${idx}`)
        .setLabel(rev ? (isBomb ? '💣' : '✅') : '⬛')
        .setStyle(rev ? (isBomb ? ButtonStyle.Danger : ButtonStyle.Success) : ButtonStyle.Secondary)
        .setDisabled(rev || done));
    }
    rows.push(row);
  }
  if (!done && g.active) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`mines_cashout_${gid}`).setLabel('💰 Cash Out').setStyle(ButtonStyle.Primary)
    ));
  }
  return rows;
}

async function handleMines(i, id) {
  const parts  = id.split('_');
  const action = parts[1];

  if (action === 'cashout') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || !g.active) return i.update({ content: '⌛ Partie expirée.', embeds: [], components: [] });
    if (g.uid !== i.user.id) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });
    if (g.safe === 0) return i.reply({ content: '❌ Tu dois d\'abord trouver au moins une case !', ephemeral: true });

    const mult = minesMult(g);
    const gain = g.mise > 0 ? Math.floor(g.mise * mult) : 0;
    if (g.mise > 0) addCoins(g.uid, gain);
    g.active = false;
    g.revealed = g.revealed.map(() => true);
    games.delete(gid);

    return i.update({
      embeds: [new EmbedBuilder()
        .setTitle('💰 Cash Out !')
        .setDescription(
          `Tu encaisses avec **×${mult.toFixed(2)}** !\n\n` +
          (g.mise > 0 ? `💰 Tu récupères **${gain} €** !\n💳 Solde : **${getCoins(g.uid)} €**` : `Tu as trouvé **${g.safe}** cases sûres.`)
        ).setColor(0x57F287)
      ],
      components: minesRows(gid, g, true)
    });
  }

  if (action === 'click') {
    const idx = parseInt(parts[parts.length - 1]);
    const gid = parts.slice(2, parts.length - 1).join('_');
    const g   = games.get(gid);
    if (!g || !g.active) return i.update({ content: '⌛ Partie expirée.', embeds: [], components: [] });
    if (g.uid !== i.user.id) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });
    if (g.revealed[idx]) return i.reply({ content: '❌ Déjà révélée.', ephemeral: true });

    g.revealed[idx] = true;

    if (g.grid[idx] === 'bomb') {
      g.active = false;
      g.revealed = g.revealed.map(() => true);
      games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder()
          .setTitle('💥 BOOM ! Tu as touché une bombe !')
          .setDescription(
            (g.mise > 0 ? `💸 Tu perds **${g.mise} €**.\n💳 Solde : **${getCoins(g.uid)} €**` : `Tu avais trouvé **${g.safe}** cases sûres.`)
          ).setColor(0xED4245)
        ],
        components: minesRows(gid, g, true)
      });
    }

    g.safe++;
    if (g.safe >= g.totalSafe) {
      const mult = minesMult(g);
      const gain = g.mise > 0 ? Math.floor(g.mise * mult) : 0;
      if (g.mise > 0) addCoins(g.uid, gain);
      g.active = false;
      g.revealed = g.revealed.map(() => true);
      games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder()
          .setTitle('🎉 Parfait ! Toutes les cases trouvées !')
          .setDescription(g.mise > 0 ? `💰 Tu gagnes **${gain} €** !\n💳 Solde : **${getCoins(g.uid)} €**` : '')
          .setColor(0x57F287)
        ],
        components: minesRows(gid, g, true)
      });
    }

    return i.update({ embeds: [minesEmbed(g)], components: minesRows(gid, g, false) });
  }
}

// ═══════════════════════════════════════════════════════════════
//  ROULETTE
// ═══════════════════════════════════════════════════════════════

const ROULETTE_RED   = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const ROULETTE_BLACK = [2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35];
const ROULETTE_WHEEL = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];

function rouletteColor(n) { return n === 0 ? 'vert' : ROULETTE_RED.includes(n) ? 'rouge' : 'noir'; }
const RC_EMOJI = { rouge: '🔴', noir: '⚫', vert: '🟢' };

async function cmdRoulette(i) {
  const mise    = i.options.getInteger('mise') || 0;
  const pari    = i.options.getString('pari');

  if (!pari) {
    return i.reply({
      embeds: [new EmbedBuilder()
        .setTitle('🎡 Roulette Casino')
        .setDescription(
          '**Comment jouer :**\n' +
          '• `/roulette pari:rouge` → ×2\n' +
          '• `/roulette pari:noir` → ×2\n' +
          '• `/roulette pari:vert` → ×14 (numéro 0)\n' +
          '• `/roulette pari:7` → ×36 (numéro exact)\n\n' +
          'Ajoute `mise:50` pour parier des euros !'
        ).setColor(0xED4245)
      ]
    });
  }

  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: `❌ Pas assez d'euros (tu as **${getCoins(i.user.id)} €**).`, ephemeral: true });

  const pariLow = pari.toLowerCase().trim();
  const numPari = parseInt(pariLow);
  const valide  = ['rouge', 'noir', 'vert'].includes(pariLow) || (!isNaN(numPari) && numPari >= 0 && numPari <= 36);
  if (!valide) return i.reply({ content: '❌ Pari invalide. Écris **rouge**, **noir**, **vert** ou un numéro 0–36.', ephemeral: true });

  const num   = Math.floor(Math.random() * 37);
  const color = rouletteColor(num);
  const gid   = `rlt_${i.user.id}_${Date.now()}`;
  games.set(gid, { num, color, pari: pariLow, mise, uid: i.user.id });

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🎡 Roulette Casino')
      .setDescription(`Ton pari : **${pariLow}**${mise > 0 ? ` pour **${mise} €**` : ''}\n\nLance la roue !`)
      .setColor(0xED4245)
    ],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`rlt_spin_${gid}`).setLabel('🎡 Lancer la roue !').setStyle(ButtonStyle.Danger)
    )]
  });
}

async function handleRouletteBtn(i, id) {
  const gid = id.replace('rlt_spin_', '');
  const g   = games.get(gid);
  if (!g) return i.update({ content: '⌛ Partie expirée.', embeds: [], components: [] });
  if (g.uid !== i.user.id) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });

  games.delete(gid);
  await i.deferUpdate();

  const spinFrames = [
    '🎡 La roue tourne...',
    '🌀 Ça tourne encore...',
    '💫 La bille glisse...',
    '⬇️ Elle ralentit...',
  ];

  for (const frame of spinFrames) {
    await safeEdit(i.message, {
      embeds: [new EmbedBuilder().setTitle('🎡 Roulette Casino').setDescription(frame).setColor(0xED4245)],
      components: []
    });
    await sleep(600);
  }

  // Calculer le résultat
  let win = false, mult = 0;
  const pariLow = g.pari;
  const numPari = parseInt(pariLow);
  if (pariLow === 'vert')      { win = g.num === 0; mult = 14; }
  else if (pariLow === 'rouge'){ win = g.color === 'rouge'; mult = 2; }
  else if (pariLow === 'noir') { win = g.color === 'noir'; mult = 2; }
  else if (!isNaN(numPari))    { win = g.num === numPari; mult = 36; }

  if (g.mise > 0) {
    if (win) addCoins(g.uid, g.mise * mult - g.mise);
    else addCoins(g.uid, -g.mise);
  }

  // Afficher la roue
  const idx   = ROULETTE_WHEEL.indexOf(g.num);
  const half  = 4;
  const cells = [];
  for (let k = -half; k <= half; k++) {
    const ni = ((idx + k) % ROULETTE_WHEEL.length + ROULETTE_WHEEL.length) % ROULETTE_WHEEL.length;
    const n  = ROULETTE_WHEEL[ni];
    const c  = rouletteColor(n);
    if (k === 0) cells.push(`**[${n}]**`);
    else cells.push(`${RC_EMOJI[c]}${n}`);
  }

  const coinsMsg = g.mise > 0
    ? (win ? `\n💰 Tu gagnes **${g.mise * mult} €** ! (×${mult})` : `\n💸 Tu perds **${g.mise} €**.`) + `\n💳 Solde : **${getCoins(g.uid)} €**`
    : '';

  await safeEdit(i.message, {
    embeds: [new EmbedBuilder()
      .setTitle('🎡 Roulette Casino — Résultat')
      .setDescription(
        `\`${cells.join(' ')}\`\n` +
        `${'       '.repeat(half)}  ^\n\n` +
        `La bille s'arrête sur : **${g.num}** ${RC_EMOJI[g.color]} **${g.color.toUpperCase()}**\n` +
        `Ton pari : **${g.pari}**${g.mise > 0 ? ` pour **${g.mise} €**` : ''}\n\n` +
        (win ? '✅ **Tu gagnes !**' : '❌ **Tu perds !**') + coinsMsg
      )
      .setColor(g.color === 'rouge' ? 0xED4245 : g.color === 'vert' ? 0x57F287 : 0x2C2F33)
    ],
    components: []
  });
}

// ═══════════════════════════════════════════════════════════════
//  CRASH
// ═══════════════════════════════════════════════════════════════

async function cmdCrash(i) {
  const mise = i.options.getInteger('mise') || 0;
  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: `❌ Pas assez d'euros (tu as **${getCoins(i.user.id)} €**).`, ephemeral: true });
  if (mise > 0) addCoins(i.user.id, -mise);

  const crashAt = Math.max(1.0, parseFloat((1 / (Math.random() * 0.9 + 0.05)).toFixed(2)));
  const gid     = `crash_${i.user.id}_${Date.now()}`;
  const g       = { crashAt, current: 1.0, mise, uid: i.user.id, active: true, interval: null, msgRef: null };
  games.set(gid, g);

  await i.reply({
    embeds: [crashEmbed(g)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`crash_cashout_${gid}`).setLabel('💰 Cash Out').setStyle(ButtonStyle.Success)
    )]
  });

  // Stocker la référence du message pour l'éditer
  const msg = await i.fetchReply();
  g.msgRef  = msg;

  g.interval = setInterval(async () => {
    if (!g.active) return;
    g.current = parseFloat((g.current + 0.1 + Math.random() * 0.15).toFixed(2));

    if (g.current >= g.crashAt) {
      g.active = false;
      clearInterval(g.interval);
      games.delete(gid);
      await safeEdit(msg, {
        embeds: [new EmbedBuilder()
          .setTitle('💥 CRASH !')
          .setDescription(
            `La courbe s'est écrasée à **×${g.crashAt}** !\n\n` +
            (g.mise > 0 ? `💸 Tu perds **${g.mise} €**.\n💳 Solde : **${getCoins(g.uid)} €**` : '')
          ).setColor(0xED4245)
        ],
        components: []
      });
    } else {
      await safeEdit(msg, {
        embeds: [crashEmbed(g)],
        components: [new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`crash_cashout_${gid}`).setLabel('💰 Cash Out').setStyle(ButtonStyle.Success)
        )]
      });
    }
  }, 1500);
}

function crashEmbed(g) {
  const pct    = Math.min(100, Math.round((g.current / Math.min(g.crashAt, 20)) * 100));
  const filled = Math.min(10, Math.round(pct / 10));
  const bar    = '█'.repeat(filled) + '░'.repeat(10 - filled);
  const color  = g.current < 2 ? 0x57F287 : g.current < 5 ? 0xFEE75C : 0xED4245;

  return new EmbedBuilder()
    .setTitle('📈 Crash')
    .setDescription(
      `\`[${bar}]\`\n\n` +
      `## ×${g.current.toFixed(2)}\n\n` +
      (g.mise > 0
        ? `💰 Mise : **${g.mise} €**\n💵 Si Cash Out maintenant : **${Math.floor(g.mise * g.current)} €**`
        : '*Sans mise*') +
      '\n\n> ⚠️ Encaisse avant que ça crash !'
    ).setColor(color);
}

async function handleCrash(i, id) {
  const gid = id.replace('crash_cashout_', '');
  const g   = games.get(gid);
  if (!g || !g.active) return i.reply({ content: '⌛ Trop tard, ça a déjà crashé !', ephemeral: true });
  if (g.uid !== i.user.id) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });

  g.active = false;
  clearInterval(g.interval);
  const gain = g.mise > 0 ? Math.floor(g.mise * g.current) : 0;
  if (g.mise > 0) addCoins(g.uid, gain);
  games.delete(gid);

  await i.update({
    embeds: [new EmbedBuilder()
      .setTitle(`✅ Cash Out à ×${g.current.toFixed(2)} !`)
      .setDescription(
        `Tu encaisses à **×${g.current.toFixed(2)}** !\n\n` +
        (g.mise > 0 ? `💰 Tu récupères **${gain} €** !\n💳 Solde : **${getCoins(g.uid)} €**` : '')
      ).setColor(0x57F287)
    ],
    components: []
  });
}

// ═══════════════════════════════════════════════════════════════
//  PENDU
// ═══════════════════════════════════════════════════════════════

const PENDU_MOTS = ['banane','soleil','montagne','chocolat','musique','ordinateur','galaxie','vampire','licorne','diamant','tempête','pyramide','dragon','cactus','fantôme','lézard','éclair','bonbon','baleine','fusée','trampoline','skateboard','framboise','avalanche','guépard','cascade','cristal','tournesol','énigme','serpent'];

const PENDU_ART = [
  '```\n  +---+\n  |   |\n      |\n      |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n      |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n  |   |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|   |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|\\  |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|\\  |\n /    |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|\\  |\n / \\  |\n=========```',
];

async function cmdPendu(i) {
  // Normaliser le mot (enlever accents pour la recherche de lettres)
  const motOriginal = PENDU_MOTS[Math.floor(Math.random() * PENDU_MOTS.length)];
  const motSimple   = motOriginal.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const gid = `pendu_${i.user.id}_${Date.now()}`;
  games.set(gid, { mot: motSimple, motOriginal, tries: 0, found: new Set(), uid: i.user.id });
  const g = games.get(gid);
  await i.reply({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

function penduEmbed(g) {
  const affiche    = g.mot.split('').map(c => g.found.has(c) ? `\`${c.toUpperCase()}\`` : '\\_').join(' ');
  const fini       = g.mot.split('').every(c => g.found.has(c));
  const mort       = g.tries >= 6;
  const mauvaises  = [...g.found].filter(c => !g.mot.includes(c));

  return new EmbedBuilder()
    .setTitle('🪦 Pendu')
    .setDescription(
      PENDU_ART[g.tries] + '\n\n' +
      `**Mot :** ${affiche}\n\n` +
      `❌ Erreurs : **${g.tries}/6**` +
      (mauvaises.length ? `\n🔤 Lettres ratées : ${mauvaises.map(c => `\`${c}\``).join(' ')}` : '') +
      (fini ? '\n\n🎉 **Bravo ! Tu as trouvé !**' : mort ? `\n\n💀 **Perdu ! Le mot était : ${g.motOriginal}**` : '')
    ).setColor(mort ? 0xED4245 : fini ? 0x57F287 : 0x5865F2);
}

function penduRows(gid, g) {
  const fini = g.mot.split('').every(c => g.found.has(c));
  if (g.tries >= 6 || fini) return [];
  const alpha = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !g.found.has(c));
  const rows  = [];
  for (let r = 0; r < 4 && r * 6 < alpha.length; r++) {
    const row = new ActionRowBuilder();
    alpha.slice(r * 6, r * 6 + 6).forEach(l => {
      row.addComponents(new ButtonBuilder()
        .setCustomId(`pendu_l_${gid}_${l}`)
        .setLabel(l.toUpperCase())
        .setStyle(ButtonStyle.Secondary));
    });
    rows.push(row);
  }
  return rows.slice(0, 4);
}

async function handlePendu(i, id) {
  const parts  = id.split('_');
  const lettre = parts[parts.length - 1];
  const gid    = parts.slice(2, parts.length - 1).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: '⌛ Partie expirée.', embeds: [], components: [] });
  if (g.uid !== i.user.id) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });

  g.found.add(lettre);
  if (!g.mot.includes(lettre)) g.tries++;
  const fini = g.mot.split('').every(c => g.found.has(c));
  if (fini || g.tries >= 6) games.delete(gid);
  return i.update({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

// ═══════════════════════════════════════════════════════════════
//  MORPION
// ═══════════════════════════════════════════════════════════════

function checkTTT(b) {
  for (const [a, c, d] of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]])
    if (b[a] && b[a] === b[c] && b[c] === b[d]) return b[a];
  if (b.every(Boolean)) return 'draw';
  return null;
}

async function cmdTicTacToe(i) {
  const opp  = i.options.getUser('adversaire');
  const mise = i.options.getInteger('mise') || 0;
  if (!isWL(opp.id)) return i.reply({ content: `❌ <@${opp.id}> n'est pas dans la whitelist.`, ephemeral: true });
  if (opp.id === i.user.id) return i.reply({ content: '❌ Tu ne peux pas jouer contre toi-même.', ephemeral: true });
  if (mise > 0 && !hasCoins(i.user.id, mise)) return i.reply({ content: '❌ Pas assez d\'euros.', ephemeral: true });
  if (mise > 0 && !hasCoins(opp.id, mise)) return i.reply({ content: `❌ <@${opp.id}> n'a pas assez d'euros.`, ephemeral: true });

  const gid = `ttt_${i.user.id}_${Date.now()}`;
  const g   = { board: Array(9).fill(null), turn: i.user.id, p1: i.user.id, p2: opp.id, sym: { [i.user.id]: '❌', [opp.id]: '⭕' }, mise };
  games.set(gid, g);
  await i.reply({ embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

function tttEmbed(g, result = null) {
  const labels = ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'];
  const s = g.board.map((c, k) => c || labels[k]);
  const grid = `${s[0]} ${s[1]} ${s[2]}\n${s[3]} ${s[4]} ${s[5]}\n${s[6]} ${s[7]} ${s[8]}`;
  const foot = result === 'draw' ? '🤝 Égalité !'
    : result ? `🎉 <@${result}> gagne !`
    : `🎮 Tour de <@${g.turn}> (${g.sym[g.turn]})`;
  return new EmbedBuilder()
    .setTitle('⬜ Morpion')
    .setDescription(`${grid}\n\n${foot}${g.mise > 0 ? `\n💰 Mise : **${g.mise} €**` : ''}`)
    .setColor(result ? 0x57F287 : 0x5865F2);
}

function tttRows(gid, g, done = false) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      row.addComponents(new ButtonBuilder()
        .setCustomId(`ttt_play_${gid}_${idx}`)
        .setLabel(g.board[idx] || '⬜')
        .setStyle(g.board[idx] === '❌' ? ButtonStyle.Danger : g.board[idx] === '⭕' ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setDisabled(!!g.board[idx] || done));
    }
    rows.push(row);
  }
  return rows;
}

async function handleTTT(i, id) {
  const parts = id.split('_');
  const idx   = parseInt(parts[parts.length - 1]);
  const gid   = parts.slice(2, parts.length - 1).join('_');
  const g     = games.get(gid);
  if (!g) return i.update({ content: '⌛ Partie expirée.', embeds: [], components: [] });
  if (i.user.id !== g.turn) return i.reply({ content: '❌ C\'est pas ton tour.', ephemeral: true });
  if (g.board[idx]) return i.reply({ content: '❌ Case déjà prise.', ephemeral: true });

  g.board[idx] = g.sym[i.user.id];
  const winner = checkTTT(g.board);
  if (winner) {
    games.delete(gid);
    const wid = winner === 'draw' ? null : Object.entries(g.sym).find(([, v]) => v === winner)?.[0];
    if (g.mise > 0 && wid) {
      addCoins(wid, g.mise);
      addCoins(wid === g.p1 ? g.p2 : g.p1, -g.mise);
    }
    return i.update({ embeds: [tttEmbed(g, wid || 'draw')], components: tttRows(gid, g, true) });
  }
  g.turn = g.turn === g.p1 ? g.p2 : g.p1;
  return i.update({ embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

// ═══════════════════════════════════════════════════════════════
//  MEMORY
// ═══════════════════════════════════════════════════════════════

const MEM_EMOJIS = ['🍕', '🎸', '🚀', '🦊', '🌈', '💡', '🎩', '🐉'];

async function cmdMemory(i) {
  const pairs = [...MEM_EMOJIS, ...MEM_EMOJIS].sort(() => Math.random() - 0.5);
  const gid   = `mem_${i.user.id}_${Date.now()}`;
  games.set(gid, { pairs, matched: Array(16).fill(false), flipped: [], moves: 0, uid: i.user.id, locked: false, lastMsg: 'Retourne des cartes pour trouver les paires !' });
  const g = games.get(gid);
  await i.reply({ embeds: [memEmbed(g)], components: memRows(gid, g) });
}

function memEmbed(g) {
  const done   = g.matched.every(Boolean);
  const paires = g.matched.filter(Boolean).length / 2;
  return new EmbedBuilder()
    .setTitle('🃏 Memory — Trouve les 8 paires')
    .setDescription(
      `🎯 Paires trouvées : **${paires}/8**\n` +
      `🔄 Coups joués : **${g.moves}**\n\n` +
      `> ${g.lastMsg}` +
      (done ? '\n\n🎉 **Toutes les paires trouvées ! Bien joué !**' : '')
    ).setColor(done ? 0x57F287 : 0x5865F2);
}

function memRows(gid, g) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 4; c++) {
      const idx    = r * 4 + c;
      const isFlip = g.flipped.includes(idx);
      const isMatch = g.matched[idx];
      const show   = isFlip || isMatch;
      row.addComponents(new ButtonBuilder()
        .setCustomId(`mem_flip_${gid}_${idx}`)
        .setLabel(show ? g.pairs[idx] : '❓')
        .setStyle(isMatch ? ButtonStyle.Success : isFlip ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setDisabled(isMatch || g.locked || isFlip));
    }
    rows.push(row);
  }
  return rows;
}

async function handleMemory(i, id) {
  const parts = id.split('_');
  const idx   = parseInt(parts[parts.length - 1]);
  const gid   = parts.slice(2, parts.length - 1).join('_');
  const g     = games.get(gid);
  if (!g) return i.update({ content: '⌛ Partie expirée.', embeds: [], components: [] });
  if (g.uid !== i.user.id) return i.reply({ content: '❌ C\'est pas ta partie.', ephemeral: true });
  if (g.locked) return i.reply({ content: '⏳ Attends un instant...', ephemeral: true });
  if (g.matched[idx] || g.flipped.includes(idx)) return i.reply({ content: '❌ Carte déjà jouée.', ephemeral: true });

  g.flipped.push(idx);
  g.lastMsg = `Tu as retourné : **${g.pairs[idx]}**`;

  // Afficher la carte retournée immédiatement
  await i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });

  if (g.flipped.length === 2) {
    g.moves++;
    const [a, b] = g.flipped;

    if (g.pairs[a] === g.pairs[b]) {
      // Paire trouvée !
      g.matched[a] = g.matched[b] = true;
      g.flipped    = [];
      g.lastMsg    = `✅ Paire trouvée : **${g.pairs[a]}** !`;
      const done   = g.matched.every(Boolean);
      if (done) games.delete(gid);
      await safeEdit(i.message, { embeds: [memEmbed(g)], components: memRows(gid, g) });
    } else {
      // Pas une paire : lock pendant 1.5s, les 2 cartes restent visibles
      g.locked  = true;
      g.lastMsg = `❌ Pas une paire (**${g.pairs[a]}** ≠ **${g.pairs[b]}**), retournement dans 1s...`;
      await safeEdit(i.message, { embeds: [memEmbed(g)], components: memRows(gid, g) });

      setTimeout(async () => {
        if (!games.has(gid)) return;
        g.flipped = [];
        g.locked  = false;
        g.lastMsg = `❌ Les cartes **${g.pairs[a]}** et **${g.pairs[b]}** ont été retournées. Réessaie !`;
        await safeEdit(i.message, { embeds: [memEmbed(g)], components: memRows(gid, g) });
      }, 1500);
    }
  }
}

// ═══════════════════════════════════════════════════════════════
//  UNO MULTIJOUEUR
// ═══════════════════════════════════════════════════════════════

const UNO_COLORS = ['🔴', '🔵', '🟢', '🟡'];
const UNO_VALS   = ['0','1','2','3','4','5','6','7','8','9','Passe','Reverse','+2'];

function newUnoDeck() {
  const deck = [];
  for (const c of UNO_COLORS) {
    for (const v of UNO_VALS) {
      deck.push({ c, v, wild: false });
      if (v !== '0') deck.push({ c, v, wild: false });
    }
  }
  for (let k = 0; k < 4; k++) {
    deck.push({ c: '⚫', v: 'Joker', wild: true });
    deck.push({ c: '⚫', v: 'Joker+4', wild: true });
  }
  return deck.sort(() => Math.random() - 0.5);
}

function unoStr(card) { return `${card.c}${card.v}`; }
function unoCanPlay(card, top) {
  if (card.wild) return true;
  return card.c === top.c || card.v === top.v;
}

function unoLobbyEmbed(g) {
  const list = g.players.map((p, k) => `${k === 0 ? '👑' : '•'} <@${p}>`).join('\n');
  return new EmbedBuilder()
    .setTitle('🎮 UNO — Salon d\'attente')
    .setDescription(`**Joueurs (${g.players.length}/6) :**\n${list}\n\n*Rejoins la partie en cliquant sur Rejoindre !*\nSeul le créateur peut lancer la partie.`)
    .setColor(0x5865F2);
}

function unoGameEmbed(g) {
  const top   = g.discard[g.discard.length - 1];
  const lines = g.players.map((pid, k) => {
    const count  = g.hands[pid]?.length ?? 0;
    const arrow  = k === g.turn ? '▶️' : '　';
    const uno    = count === 1 ? ' 🚨 **UNO !**' : '';
    return `${arrow} <@${pid}> — **${count}** carte${count !== 1 ? 's' : ''}${uno}`;
  }).join('\n');

  return new EmbedBuilder()
    .setTitle('🃏 UNO en cours')
    .setDescription(
      `🃏 Carte du dessus : **${unoStr(top)}**\n` +
      `🔄 Sens : ${g.direction === 1 ? '→ (normal)' : '← (inversé)'}\n\n` +
      lines +
      `\n\n🎮 C'est le tour de <@${g.players[g.turn]}>`
    ).setColor(0xFEE75C);
}

function unoHandButtons(gid, g) {
  const pid      = g.players[g.turn];
  const hand     = g.hands[pid] || [];
  const top      = g.discard[g.discard.length - 1];
  const playable = hand.map((c, idx) => ({ c, idx })).filter(({ c }) => unoCanPlay(c, top));
  const rows     = [];

  for (let r = 0; r < 4 && r * 5 < playable.length; r++) {
    const row = new ActionRowBuilder();
    playable.slice(r * 5, r * 5 + 5).forEach(({ c: card, idx }) => {
      row.addComponents(new ButtonBuilder()
        .setCustomId(`uno_play_${gid}_${idx}`)
        .setLabel(unoStr(card))
        .setStyle(ButtonStyle.Primary));
    });
    rows.push(row);
  }
  if (rows.length < 5) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`uno_draw_${gid}`).setLabel('🃏 Piocher').setStyle(ButtonStyle.Secondary)
    ));
  }
  return rows;
}

async function cmdUno(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: '❌ Seul le propriétaire peut lancer un UNO.', ephemeral: true });
  const gid = `uno_${i.user.id}_${Date.now()}`;
  games.set(gid, { phase: 'lobby', host: i.user.id, players: [i.user.id], hands: {}, deck: [], discard: [], turn: 0, direction: 1 });
  await i.reply({
    embeds: [unoLobbyEmbed(games.get(gid))],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`uno_join_${gid}`).setLabel('✅ Rejoindre').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`uno_start_${gid}`).setLabel('🎮 Lancer la partie').setStyle(ButtonStyle.Primary),
    )]
  });
}

async function handleUnoButton(i, id) {
  const parts  = id.split('_');
  const action = parts[1];

  if (action === 'join') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply({ content: '❌ Ce salon n\'existe plus.', ephemeral: true });
    if (!isWL(i.user.id)) return i.reply({ content: '❌ Tu n\'es pas dans la whitelist.', ephemeral: true });
    if (g.players.includes(i.user.id)) return i.reply({ content: '✅ T\'es déjà dans la partie.', ephemeral: true });
    if (g.players.length >= 6) return i.reply({ content: '❌ La partie est pleine.', ephemeral: true });
    g.players.push(i.user.id);
    return i.update({ embeds: [unoLobbyEmbed(g)], components: i.message.components });
  }

  if (action === 'start') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply({ content: '❌ Ce salon n\'existe plus.', ephemeral: true });
    if (i.user.id !== OWNER_ID) return i.reply({ content: '❌ Seul le créateur peut lancer.', ephemeral: true });
    if (g.players.length < 2) return i.reply({ content: '❌ Il faut au moins 2 joueurs.', ephemeral: true });

    g.deck  = newUnoDeck();
    g.phase = 'game';
    for (const pid of g.players) g.hands[pid] = g.deck.splice(0, 7);
    let first = g.deck.pop();
    while (first.wild) { g.deck.unshift(first); first = g.deck.pop(); }
    g.discard   = [first];
    g.turn      = 0;
    g.direction = 1;
    return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
  }

  if (action === 'draw') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'game') return i.reply({ content: '❌ Partie introuvable.', ephemeral: true });
    if (i.user.id !== g.players[g.turn]) return i.reply({ content: '❌ C\'est pas ton tour.', ephemeral: true });
    if (g.deck.length === 0) g.deck = newUnoDeck();
    g.hands[i.user.id].push(g.deck.pop());
    unoNextTurn(g);
    return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
  }

  if (action === 'play') {
    const cardIdx = parseInt(parts[parts.length - 1]);
    const gid     = parts.slice(2, parts.length - 1).join('_');
    const g       = games.get(gid);
    if (!g || g.phase !== 'game') return i.reply({ content: '❌ Partie introuvable.', ephemeral: true });
    if (i.user.id !== g.players[g.turn]) return i.reply({ content: '❌ C\'est pas ton tour.', ephemeral: true });

    const pid  = i.user.id;
    const hand = g.hands[pid];
    const card = hand[cardIdx];
    if (!card) return i.reply({ content: '❌ Carte invalide.', ephemeral: true });

    const top = g.discard[g.discard.length - 1];
    if (!unoCanPlay(card, top)) return i.reply({ content: `❌ Tu ne peux pas jouer **${unoStr(card)}** sur **${unoStr(top)}**.`, ephemeral: true });

    hand.splice(cardIdx, 1);

    if (hand.length === 0) {
      g.discard.push(card);
      games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder()
          .setTitle('🎉 Fin de la partie UNO !')
          .setDescription(`<@${pid}> a joué sa dernière carte et remporte la partie !`)
          .setColor(0x57F287)
        ],
        components: []
      });
    }

    if (card.wild) {
      g.discard.push(card);
      g.pendingWild = { card, pid };
      return i.update({
        embeds: [unoGameEmbed(g)],
        components: [new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(`uno_color_${gid}`)
            .setPlaceholder('🎨 Choisis la couleur...')
            .addOptions(UNO_COLORS.map(c => ({ label: c, value: c })))
        )]
      });
    }

    g.discard.push(card);
    unoApplyEffect(g, card);
    unoNextTurn(g);
    return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
  }
}

async function handleUnoColor(i, id) {
  const gid = id.replace('uno_color_', '');
  const g   = games.get(gid);
  if (!g || !g.pendingWild) return i.reply({ content: '❌ Partie introuvable.', ephemeral: true });
  if (i.user.id !== g.pendingWild.pid) return i.reply({ content: '❌ C\'est pas ton choix.', ephemeral: true });

  const color = i.values[0];
  g.discard[g.discard.length - 1].c = color;

  if (g.pendingWild.card.v === 'Joker+4') {
    const n       = g.players.length;
    const nextIdx = (g.turn + g.direction + n) % n;
    const nextPid = g.players[nextIdx];
    if (g.deck.length < 4) g.deck = [...newUnoDeck(), ...g.deck];
    for (let k = 0; k < 4; k++) g.hands[nextPid].push(g.deck.pop());
    g.turn = (nextIdx + g.direction + n) % n;
  } else {
    unoNextTurn(g);
  }
  delete g.pendingWild;
  return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
}

function unoApplyEffect(g, card) {
  const n = g.players.length;
  if (card.v === 'Reverse') { g.direction *= -1; }
  else if (card.v === 'Passe') { g.skipNext = true; }
  else if (card.v === '+2') {
    const nextIdx = (g.turn + g.direction + n) % n;
    if (g.deck.length < 2) g.deck = [...newUnoDeck(), ...g.deck];
    g.hands[g.players[nextIdx]].push(g.deck.pop(), g.deck.pop());
    g.skipNext = true;
  }
}

function unoNextTurn(g) {
  const n = g.players.length;
  g.turn  = (g.turn + g.direction * (g.skipNext ? 2 : 1) + n * 2) % n;
  delete g.skipNext;
}

// ═══════════════════════════════════════════════════════════════
//  CONNEXION
// ═══════════════════════════════════════════════════════════════

client.login(process.env.TOKEN);
