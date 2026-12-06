require('dotenv').config();
const {
  Client, GatewayIntentBits, EmbedBuilder,
  ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// ══════════════════════════════════════════════════════════════════════
//  CONFIGURATION
// ══════════════════════════════════════════════════════════════════════

const OWNER_ID = '1348347939474374786';
const whitelist = new Set([OWNER_ID]);

function isWL(id) { return whitelist.has(id); }

const games = new Map();

// ══════════════════════════════════════════════════════════════════════
//  SYSTÈME DE COINS
// ══════════════════════════════════════════════════════════════════════

const coins = new Map(); // userId -> { balance, earned } (earned = coins gagnés en jouant)

function getCoins(userId) {
  if (!coins.has(userId)) coins.set(userId, { balance: 0, earned: 0 });
  return coins.get(userId);
}

function addCoins(userId, amount, fromGame = false) {
  const c = getCoins(userId);
  c.balance += amount;
  if (fromGame && amount > 0) c.earned += amount;
  return c.balance;
}

function removeCoins(userId, amount) {
  const c = getCoins(userId);
  c.balance = Math.max(0, c.balance - amount);
  return c.balance;
}

function canBuyCoins(userId) {
  return getCoins(userId).earned > 0;
}

// ══════════════════════════════════════════════════════════════════════
//  BOUTIQUE
// ══════════════════════════════════════════════════════════════════════

const SHOP_ITEMS = [
  { id: 'rose',      emoji: '🌹', name: 'Rose',         price: 50,   desc: 'Offre une rose à quelqu\'un ❤️', offrable: true },
  { id: 'couronne',  emoji: '👑', name: 'Couronne',     price: 150,  desc: 'Offre une couronne royale', offrable: true },
  { id: 'bombe',     emoji: '💣', name: 'Bombe',        price: 80,   desc: 'Envoie une bombe à quelqu\'un 💥', offrable: true },
  { id: 'diamant',   emoji: '💎', name: 'Diamant',      price: 300,  desc: 'Le cadeau ultime', offrable: true },
  { id: 'biere',     emoji: '🍺', name: 'Bière',        price: 30,   desc: 'Trinque avec un ami 🍻', offrable: true },
  { id: 'trophee',   emoji: '🏆', name: 'Trophée',      price: 200,  desc: 'Pour le meilleur joueur', offrable: true },
  { id: 'coins100',  emoji: '🪙', name: '+100 Coins',   price: 0,    desc: 'Achète 100 coins (uniquement si tu en as gagné en jeu)', offrable: false, coinsGain: 100, earnedCost: 10 },
  { id: 'coins500',  emoji: '💰', name: '+500 Coins',   price: 0,    desc: 'Pack de 500 coins', offrable: false, coinsGain: 500, earnedCost: 50 },
];

function shopEmbed(page = 0) {
  const e = new EmbedBuilder()
    .setTitle('🛒 Boutique Mirage')
    .setDescription('Achète des objets ou offre-les à tes amis WL !\nLes coins s\'achètent uniquement si tu en as gagné en jouant.')
    .setColor(0xFFD700);
  SHOP_ITEMS.forEach(item => {
    e.addFields({ name: `${item.emoji} ${item.name} — ${item.price > 0 ? item.price + ' 🪙' : 'Gratuit*'}`, value: item.desc, inline: true });
  });
  return e;
}

function shopRows() {
  const rows = [];
  const chunks = [];
  for (let i = 0; i < SHOP_ITEMS.length; i += 4) chunks.push(SHOP_ITEMS.slice(i, i + 4));
  for (const chunk of chunks) {
    const row = new ActionRowBuilder();
    for (const item of chunk) {
      row.addComponents(new ButtonBuilder().setCustomId(`shop_buy_${item.id}`).setLabel(`${item.emoji} ${item.name}`).setStyle(ButtonStyle.Secondary));
    }
    rows.push(row);
  }
  return rows.slice(0, 5);
}

// ══════════════════════════════════════════════════════════════════════
//  READY
// ══════════════════════════════════════════════════════════════════════

client.once('ready', () => {
  console.log(`Connecté : ${client.user.tag}`);
  client.user.setActivity('casino Mirage 🎰', { type: 0 });
});

// ══════════════════════════════════════════════════════════════════════
//  ROUTER PRINCIPAL
// ══════════════════════════════════════════════════════════════════════

client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (!isWL(interaction.user.id)) {
        return interaction.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
      }
      await handleCommand(interaction);
    } else if (interaction.isButton()) {
      await handleButton(interaction);
    } else if (interaction.isStringSelectMenu()) {
      await handleSelect(interaction);
    } else if (interaction.isModalSubmit()) {
      await handleModal(interaction);
    }
  } catch (err) {
    console.error(err);
    const msg = { content: 'Une erreur est survenue.', ephemeral: true };
    if (interaction.replied || interaction.deferred) interaction.followUp(msg).catch(() => {});
    else interaction.reply(msg).catch(() => {});
  }
});

// ══════════════════════════════════════════════════════════════════════
//  COMMANDES
// ══════════════════════════════════════════════════════════════════════

async function handleCommand(i) {
  const cmd = i.commandName;
  if (cmd === 'wl')               return cmdWL(i);
  if (cmd === 'mp')               return cmdMP(i);
  if (cmd === 'blackjack')        return cmdBlackjack(i);
  if (cmd === 'mines')            return cmdMines(i);
  if (cmd === 'slot')             return cmdSlot(i);
  if (cmd === 'chifoumi')         return cmdRPS(i);
  if (cmd === 'defi')             return cmdDefi(i);
  if (cmd === 'pile-ou-face')     return cmdPile(i);
  if (cmd === 'des')              return cmdDes(i);
  if (cmd === '8ball')            return cmd8Ball(i);
  if (cmd === 'pendu')            return cmdPendu(i);
  if (cmd === 'tictactoe')        return cmdTicTacToe(i);
  if (cmd === 'memory')           return cmdMemory(i);
  if (cmd === 'uno')              return cmdUno(i);
  if (cmd === 'roulette')         return cmdRoulette(i);
  if (cmd === 'coin')             return cmdCoin(i);
  if (cmd === 'boutique')         return cmdBoutique(i);
  if (cmd === 'add-coins')        return cmdAddCoins(i);
  if (cmd === 'del-coins')        return cmdDelCoins(i);
}

// ══════════════════════════════════════════════════════════════════════
//  ROUTER BOUTONS
// ══════════════════════════════════════════════════════════════════════

async function handleButton(i) {
  const id = i.customId;
  if (!isWL(i.user.id)) return i.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
  if (id.startsWith('bj_'))       return handleBJ(i, id);
  if (id.startsWith('mines_'))    return handleMines(i, id);
  if (id.startsWith('slot_'))     return handleSlot(i, id);
  if (id.startsWith('rps_'))      return handleRPS(i, id);
  if (id.startsWith('defi_'))     return handleDefi(i, id);
  if (id.startsWith('pendu_'))    return handlePendu(i, id);
  if (id.startsWith('ttt_'))      return handleTTT(i, id);
  if (id.startsWith('mem_'))      return handleMemory(i, id);
  if (id.startsWith('uno_'))      return handleUnoButton(i, id);
  if (id.startsWith('rou_'))      return handleRoulette(i, id);
  if (id.startsWith('shop_'))     return handleShop(i, id);
}

async function handleSelect(i) {
  if (!isWL(i.user.id)) return i.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
  const id = i.customId;
  if (id.startsWith('uno_color_')) return handleUnoColorSelect(i, id);
  if (id.startsWith('rou_bet_'))   return handleRouletteBetType(i, id);
  if (id.startsWith('shop_offer_')) return handleShopOffer(i, id);
}

async function handleModal(i) {
  if (!isWL(i.user.id)) return i.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
  const id = i.customId;
  if (id.startsWith('defi_rep_'))  return handleDefiReply(i, id);
  if (id.startsWith('mines_bet_')) return handleMinesBetModal(i, id);
  if (id.startsWith('bj_bet_'))    return handleBJBetModal(i, id);
  if (id.startsWith('slot_bet_'))  return handleSlotBetModal(i, id);
}

// ══════════════════════════════════════════════════════════════════════
//  UTILITAIRES
// ══════════════════════════════════════════════════════════════════════

async function cmdWL(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut gérer la WL.', ephemeral: true });
  const sub = i.options.getSubcommand();
  if (sub === 'add') {
    const u = i.options.getUser('user');
    whitelist.add(u.id);
    addCoins(u.id, 5, false);
    return i.reply(`**${u.username}** ajouté à la WL. Il reçoit **5 🪙** de bienvenue !`);
  }
  if (sub === 'remove') {
    const u = i.options.getUser('user');
    if (u.id === OWNER_ID) return i.reply({ content: 'Tu peux pas te retirer.', ephemeral: true });
    whitelist.delete(u.id);
    return i.reply(`**${u.username}** retiré de la WL.`);
  }
  if (sub === 'list') {
    const list = [...whitelist].map(id => `<@${id}>`).join('\n') || 'Vide';
    return i.reply({ embeds: [new EmbedBuilder().setTitle('Whitelist').setDescription(list).setColor(0x5865F2)] });
  }
}

async function cmdMP(i) {
  const target = i.options.getUser('user');
  const msg = i.options.getString('message');
  if (!isWL(target.id)) return i.reply({ content: `**${target.username}** n'est pas dans la WL.`, ephemeral: true });
  try {
    await target.send({ embeds: [new EmbedBuilder().setTitle('Message via le bot').setDescription(msg).setFooter({ text: `De : ${i.user.username}` }).setColor(0x57F287).setTimestamp()] });
    await i.reply({ content: `MP envoyé à **${target.username}**.`, ephemeral: true });
  } catch {
    await i.reply({ content: `Impossible de MP **${target.username}** (DMs fermés ?).`, ephemeral: true });
  }
}

async function cmdPile(i) {
  await i.reply(Math.random() < 0.5 ? '🪙 **Pile**' : '🎰 **Face**');
}

async function cmdDes(i) {
  const n = i.options.getInteger('nombre') || 1;
  const f = i.options.getInteger('faces') || 6;
  const res = Array.from({ length: n }, () => Math.floor(Math.random() * f) + 1);
  const total = res.reduce((a, b) => a + b, 0);
  await i.reply(`🎲 ${res.map(r => `**${r}**`).join(' + ')}${n > 1 ? ` = **${total}**` : ''}`);
}

async function cmd8Ball(i) {
  const rep = ['Oui.', 'Non.', 'Peut-être.', 'Clairement.', 'Aucune idée.', 'Évidemment.', 'Pas du tout.', 'Ça dépend.', 'Dans tes rêves.', 'Fonce.', 'Oublie ça.', 'T\'as vraiment posé cette question ?', '100% oui.', 'Nope.', 'Reconsidère.'];
  await i.reply(`🎱 "${i.options.getString('question')}"\n> ${rep[Math.floor(Math.random() * rep.length)]}`);
}

async function cmdCoin(i) {
  const c = getCoins(i.user.id);
  await i.reply({ embeds: [new EmbedBuilder().setTitle('🪙 Tes coins').setDescription(`Tu as **${c.balance} 🪙**\nCoins gagnés en jeu : **${c.earned} 🪙**`).setColor(0xFFD700)] });
}

async function cmdAddCoins(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Commande Mirage uniquement.', ephemeral: true });
  const target = i.options.getUser('user');
  const amount = i.options.getInteger('montant');
  const bal = addCoins(target.id, amount, false);
  await i.reply(`✅ **+${amount} 🪙** à **${target.username}**. Solde : **${bal} 🪙**`);
}

async function cmdDelCoins(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Commande Mirage uniquement.', ephemeral: true });
  const target = i.options.getUser('user');
  const amount = i.options.getInteger('montant');
  const bal = removeCoins(target.id, amount);
  await i.reply(`✅ **-${amount} 🪙** à **${target.username}**. Solde : **${bal} 🪙**`);
}

// ══════════════════════════════════════════════════════════════════════
//  BOUTIQUE
// ══════════════════════════════════════════════════════════════════════

async function cmdBoutique(i) {
  await i.reply({ embeds: [shopEmbed()], components: shopRows() });
}

async function handleShop(i, id) {
  const parts = id.split('_');
  const action = parts[1];

  if (action === 'buy') {
    const itemId = parts[2];
    const item = SHOP_ITEMS.find(x => x.id === itemId);
    if (!item) return i.reply({ content: 'Objet introuvable.', ephemeral: true });

    const c = getCoins(i.user.id);

    // Achat de coins
    if (item.coinsGain) {
      if (!canBuyCoins(i.user.id)) {
        return i.reply({ content: '❌ Tu peux acheter des coins uniquement si tu en as gagné en jouant à des jeux !', ephemeral: true });
      }
      if (c.earned < item.earnedCost) {
        return i.reply({ content: `❌ Tu dois avoir gagné au moins **${item.earnedCost} 🪙** en jeu pour acheter ce pack.`, ephemeral: true });
      }
      addCoins(i.user.id, item.coinsGain, false);
      return i.reply({ content: `✅ Tu as reçu **+${item.coinsGain} 🪙** ! Nouveau solde : **${getCoins(i.user.id).balance} 🪙**`, ephemeral: true });
    }

    // Objet normal
    if (c.balance < item.price) {
      return i.reply({ content: `❌ Pas assez de coins ! Il te faut **${item.price} 🪙** (tu as **${c.balance} 🪙**).`, ephemeral: true });
    }

    if (item.offrable) {
      // Choisir à qui offrir
      const wlList = [...whitelist].filter(id => id !== i.user.id);
      if (wlList.length === 0) return i.reply({ content: 'Personne à qui offrir !', ephemeral: true });
      const select = new StringSelectMenuBuilder()
        .setCustomId(`shop_offer_${item.id}`)
        .setPlaceholder('Choisir la personne...')
        .addOptions(wlList.slice(0, 25).map(uid => ({ label: `<@${uid}>`, value: uid, description: `Offrir ${item.emoji} ${item.name}` })));
      return i.reply({ content: `À qui offrir **${item.emoji} ${item.name}** (${item.price} 🪙) ?`, components: [new ActionRowBuilder().addComponents(select)], ephemeral: true });
    }

    removeCoins(i.user.id, item.price);
    return i.reply({ content: `✅ Tu as acheté **${item.emoji} ${item.name}** !`, ephemeral: true });
  }
}

async function handleShopOffer(i, id) {
  const itemId = id.replace('shop_offer_', '');
  const item = SHOP_ITEMS.find(x => x.id === itemId);
  const targetId = i.values[0];
  const c = getCoins(i.user.id);

  if (c.balance < item.price) return i.update({ content: `❌ Plus assez de coins !`, components: [] });

  removeCoins(i.user.id, item.price);

  try {
    const target = await client.users.fetch(targetId);
    await target.send({ embeds: [new EmbedBuilder()
      .setTitle(`${item.emoji} Cadeau reçu !`)
      .setDescription(`**${i.user.username}** t'offre **${item.emoji} ${item.name}** !\n\n*${item.desc}*`)
      .setColor(0xFF69B4).setTimestamp()] });
    await i.update({ content: `✅ **${item.emoji} ${item.name}** offert à <@${targetId}> pour **${item.price} 🪙** !`, components: [] });
  } catch {
    await i.update({ content: `✅ Cadeau offert à <@${targetId}> ! (DMs fermés, le joueur ne recevra pas de MP)`, components: [] });
  }
}

// ══════════════════════════════════════════════════════════════════════
//  BLACKJACK (avec mise)
// ══════════════════════════════════════════════════════════════════════

function newDeck() {
  const deck = [];
  for (const s of ['♠','♥','♦','♣']) for (const v of ['A','2','3','4','5','6','7','8','9','10','J','Q','K']) deck.push([v, s]);
  return deck.sort(() => Math.random() - 0.5);
}
function cardVal(c) { return c[0] === 'A' ? 11 : ['J','Q','K'].includes(c[0]) ? 10 : +c[0]; }
function handTotal(h) {
  let t = h.reduce((s, c) => s + cardVal(c), 0), a = h.filter(c => c[0] === 'A').length;
  while (t > 21 && a--) t -= 10;
  return t;
}
function showHand(h, hide = false) { return h.map((c, i) => hide && i === 1 ? '🂠' : `${c[0]}${c[1]}`).join(' '); }

function bjEmbed(g, msg = '') {
  const pTotal = handTotal(g.playerHand);
  const dTotal = g.finished ? handTotal(g.dealerHand) : '?';
  return new EmbedBuilder()
    .setTitle('Blackjack')
    .setDescription(
      `**Mise : ${g.bet} 🪙**\n\n` +
      `**Croupier :** ${showHand(g.dealerHand, !g.finished)} (${dTotal})\n\n` +
      `**Ta main :** ${showHand(g.playerHand)} (${pTotal})\n\n` +
      (msg ? `> ${msg}` : '')
    )
    .setColor(msg.includes('gagnes') ? 0x57F287 : msg.includes('perds') || msg.includes('Bust') ? 0xED4245 : 0x2D7D46);
}

function bjRows(gid, finished) {
  if (finished) return [];
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`bj_hit_${gid}`).setLabel('Tirer une carte').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`bj_stand_${gid}`).setLabel('Rester').setStyle(ButtonStyle.Secondary),
  )];
}

async function cmdBlackjack(i) {
  const bal = getCoins(i.user.id).balance;
  const modal = new ModalBuilder().setCustomId(`bj_bet_${i.user.id}`).setTitle('Blackjack — Mise');
  modal.addComponents(new ActionRowBuilder().addComponents(
    new TextInputBuilder().setCustomId('bet').setLabel(`Mise en coins (solde: ${bal} 🪙)`).setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('Ex: 50')
  ));
  await i.showModal(modal);
}

async function handleBJBetModal(i, id) {
  const bet = parseInt(i.fields.getTextInputValue('bet'));
  if (isNaN(bet) || bet < 1) return i.reply({ content: 'Mise invalide.', ephemeral: true });
  const bal = getCoins(i.user.id).balance;
  if (bet > bal) return i.reply({ content: `Pas assez de coins ! Tu as **${bal} 🪙**.`, ephemeral: true });

  removeCoins(i.user.id, bet);
  const deck = newDeck();
  const g = { deck, playerHand: [deck.pop(), deck.pop()], dealerHand: [deck.pop(), deck.pop()], finished: false, userId: i.user.id, bet };
  const gid = `bj_${i.user.id}_${Date.now()}`;
  games.set(gid, g);

  if (handTotal(g.playerHand) === 21) {
    g.finished = true; games.delete(gid);
    const gain = Math.floor(bet * 2.5);
    addCoins(i.user.id, gain, true);
    return i.reply({ embeds: [bjEmbed(g, `Blackjack ! Tu gagnes **${gain} 🪙** !`)], components: [] });
  }
  await i.reply({ embeds: [bjEmbed(g)], components: bjRows(gid, false) });
}

async function handleBJ(i, id) {
  const parts = id.split('_');
  const action = parts[1];
  const gid = parts.slice(2).join('_');
  const g = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

  if (action === 'hit') {
    g.playerHand.push(g.deck.pop());
    const t = handTotal(g.playerHand);
    if (t > 21) {
      g.finished = true; games.delete(gid);
      return i.update({ embeds: [bjEmbed(g, `Bust ! Tu perds ta mise de ${g.bet} 🪙.`)], components: [] });
    }
    if (t === 21) return finishBJ(i, g, gid);
    return i.update({ embeds: [bjEmbed(g)], components: bjRows(gid, false) });
  }
  if (action === 'stand') return finishBJ(i, g, gid);
}

async function finishBJ(i, g, gid) {
  while (handTotal(g.dealerHand) < 17) g.dealerHand.push(g.deck.pop());
  g.finished = true; games.delete(gid);
  const pt = handTotal(g.playerHand), dt = handTotal(g.dealerHand);
  let msg;
  if (dt > 21 || pt > dt) {
    const gain = g.bet * 2;
    addCoins(g.userId, gain, true);
    msg = `Tu gagnes ! **+${gain} 🪙**`;
  } else if (pt === dt) {
    addCoins(g.userId, g.bet, false);
    msg = `Égalité. Remboursé **${g.bet} 🪙**`;
  } else {
    msg = `Tu perds ta mise de **${g.bet} 🪙**.`;
  }
  return i.update({ embeds: [bjEmbed(g, msg)], components: [] });
}

// ══════════════════════════════════════════════════════════════════════
//  MINES (avec mise et multiplicateur progressif)
// ══════════════════════════════════════════════════════════════════════

async function cmdMines(i) {
  const bombs = i.options.getInteger('bombes') || 5;
  const bal = getCoins(i.user.id).balance;
  const modal = new ModalBuilder().setCustomId(`mines_bet_${i.user.id}_${bombs}`).setTitle('Mines — Mise');
  modal.addComponents(new ActionRowBuilder().addComponents(
    new TextInputBuilder().setCustomId('bet').setLabel(`Mise en coins (solde: ${bal} 🪙)`).setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('Ex: 20')
  ));
  await i.showModal(modal);
}

async function handleMinesBetModal(i, id) {
  const parts = id.split('_');
  const bombs = parseInt(parts[parts.length - 1]) || 5;
  const bet = parseInt(i.fields.getTextInputValue('bet'));
  if (isNaN(bet) || bet < 1) return i.reply({ content: 'Mise invalide.', ephemeral: true });
  const bal = getCoins(i.user.id).balance;
  if (bet > bal) return i.reply({ content: `Pas assez de coins ! Tu as **${bal} 🪙**.`, ephemeral: true });

  removeCoins(i.user.id, bet);

  const SIZE = 5, TOTAL = SIZE * SIZE;
  const grid = Array(TOTAL).fill('safe');
  const bset = new Set();
  while (bset.size < bombs) bset.add(Math.floor(Math.random() * TOTAL));
  bset.forEach(idx => grid[idx] = 'bomb');

  const gid = `mines_${i.user.id}_${Date.now()}`;
  games.set(gid, { grid, revealed: Array(TOTAL).fill(false), bombs, SIZE, safe: 0, userId: i.user.id, active: true, bet, totalSafe: TOTAL - bombs });

  await i.reply({ embeds: [minesEmbed(games.get(gid))], components: minesRows(gid, games.get(gid)) });
}

function minesMultiplier(safe, totalSafe, bombs) {
  // Plus il y a de bombes ET de cases révélées, plus le mult monte vite
  const baseGrowth = bombs >= 15 ? 0.9 : bombs >= 10 ? 0.6 : bombs >= 5 ? 0.4 : 0.25;
  const speedBonus = safe >= totalSafe * 0.7 ? 1.5 : 1; // accélère quand presque fini
  return (1 + safe * baseGrowth * speedBonus).toFixed(2);
}

function minesEmbed(g) {
  const mult = minesMultiplier(g.safe, g.totalSafe, g.bombs);
  const potential = Math.floor(g.bet * parseFloat(mult));
  return new EmbedBuilder()
    .setTitle('💣 Mines')
    .setDescription(
      `**Mise : ${g.bet} 🪙** | **${g.bombs}** bombes cachées\n` +
      `✅ Cases sûres trouvées : **${g.safe}/${g.totalSafe}**\n` +
      `Multiplicateur actuel : **×${mult}**\n` +
      `Gain potentiel : **${potential} 🪙**\n\n` +
      `Clique sur une case ou **Cash Out** pour encaisser !`
    )
    .setColor(0xFEE75C);
}

function minesRows(gid, g) {
  const rows = [];
  for (let r = 0; r < g.SIZE; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < g.SIZE; c++) {
      const idx = r * g.SIZE + c;
      const rev = g.revealed[idx];
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`mines_click_${gid}_${idx}`)
          .setLabel(rev ? (g.grid[idx] === 'bomb' ? '💣' : '✅') : '⬛')
          .setStyle(rev ? (g.grid[idx] === 'bomb' ? ButtonStyle.Danger : ButtonStyle.Success) : ButtonStyle.Secondary)
          .setDisabled(rev || !g.active)
      );
    }
    rows.push(row);
  }
  if (g.active && g.safe > 0) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`mines_cashout_${gid}`).setLabel('💰 Cash Out').setStyle(ButtonStyle.Primary)
    ));
  }
  return rows;
}

async function handleMines(i, id) {
  const parts = id.split('_');
  const action = parts[1];

  if (action === 'cashout') {
    const gid = parts.slice(2).join('_');
    const g = games.get(gid);
    if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
    if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    const mult = minesMultiplier(g.safe, g.totalSafe, g.bombs);
    const gain = Math.floor(g.bet * parseFloat(mult));
    addCoins(g.userId, gain, true);
    g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);
    return i.update({
      embeds: [new EmbedBuilder().setTitle('💰 Cash Out').setDescription(`Tu encaisses **${gain} 🪙** (×${mult}) !\n${g.safe} cases sûres trouvées.`).setColor(0x57F287)],
      components: minesRows(gid, g)
    });
  }

  if (action === 'click') {
    const idx = parseInt(parts[parts.length - 1]);
    const gid = parts.slice(2, parts.length - 1).join('_');
    const g = games.get(gid);
    if (!g || !g.active) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
    if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

    g.revealed[idx] = true;

    if (g.grid[idx] === 'bomb') {
      g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('💥 BOOM !').setDescription(`Tu as touché une bombe ! Tu perds ta mise de **${g.bet} 🪙**.\n${g.safe} cases sûres trouvées.`).setColor(0xED4245)],
        components: minesRows(gid, g)
      });
    }

    g.safe++;
    if (g.safe >= g.totalSafe) {
      const mult = minesMultiplier(g.safe, g.totalSafe, g.bombs);
      const gain = Math.floor(g.bet * parseFloat(mult));
      addCoins(g.userId, gain, true);
      g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('🏆 Parfait !').setDescription(`Tu as trouvé toutes les cases sûres ! **+${gain} 🪙** (×${mult})`).setColor(0x57F287)],
        components: minesRows(gid, g)
      });
    }

    return i.update({ embeds: [minesEmbed(g)], components: minesRows(gid, g) });
  }
}

// ══════════════════════════════════════════════════════════════════════
//  MACHINE À SOUS (avec mise)
// ══════════════════════════════════════════════════════════════════════

const SLOT_SYMS = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '7️⃣'];
const SLOT_MULTI = { '💎': 20, '7️⃣': 15, '⭐': 8, '🍇': 5, '🍊': 4, '🍋': 3, '🍒': 2 };

async function cmdSlot(i) {
  const bal = getCoins(i.user.id).balance;
  const modal = new ModalBuilder().setCustomId(`slot_bet_${i.user.id}`).setTitle('Machine à sous — Mise');
  modal.addComponents(new ActionRowBuilder().addComponents(
    new TextInputBuilder().setCustomId('bet').setLabel(`Mise en coins (solde: ${bal} 🪙)`).setStyle(TextInputStyle.Short).setRequired(true).setPlaceholder('Ex: 10')
  ));
  await i.showModal(modal);
}

async function handleSlotBetModal(i, id) {
  const bet = parseInt(i.fields.getTextInputValue('bet'));
  if (isNaN(bet) || bet < 1) return i.reply({ content: 'Mise invalide.', ephemeral: true });
  const bal = getCoins(i.user.id).balance;
  if (bet > bal) return i.reply({ content: `Pas assez de coins ! Tu as **${bal} 🪙**.`, ephemeral: true });

  removeCoins(i.user.id, bet);
  const { embed, gain } = spinSlot(bet);
  if (gain > 0) addCoins(i.user.id, gain, true);

  const gid = `slot_${i.user.id}_${Date.now()}`;
  await i.reply({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_spin_${gid}_${bet}`).setLabel('Rejouer (même mise)').setStyle(ButtonStyle.Primary)
    )]
  });
}

function spinSlot(bet) {
  const r = Array.from({ length: 3 }, () => SLOT_SYMS[Math.floor(Math.random() * SLOT_SYMS.length)]);
  const display = r.join('  |  ');
  let result = '', gain = 0;

  if (r[0] === r[1] && r[1] === r[2]) {
    const mult = SLOT_MULTI[r[0]] || 3;
    gain = bet * mult;
    result = `**TRIPLE ${r[0]} !** ×${mult} → **+${gain} 🪙**`;
  } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) {
    gain = Math.floor(bet * 1.5);
    result = `Paire ! ×1.5 → **+${gain} 🪙**`;
  } else {
    result = `Pas de chance. **-${bet} 🪙**`;
  }

  const embed = new EmbedBuilder()
    .setTitle('🎰 Machine à sous')
    .setDescription(`**Mise : ${bet} 🪙**\n\n┌─────────────┐\n│ ${display} │\n└─────────────┘\n\n${result}`)
    .setColor(r[0] === r[1] && r[1] === r[2] ? 0xFFD700 : 0x5865F2);

  return { embed, gain };
}

async function handleSlot(i, id) {
  const parts = id.split('_');
  const bet = parseInt(parts[parts.length - 1]) || 10;
  const bal = getCoins(i.user.id).balance;
  if (bet > bal) return i.update({ content: `Pas assez de coins ! Tu as **${bal} 🪙**.`, embeds: [], components: [] });

  removeCoins(i.user.id, bet);
  const { embed, gain } = spinSlot(bet);
  if (gain > 0) addCoins(i.user.id, gain, true);

  const gid = `slot_${i.user.id}_${Date.now()}`;
  await i.update({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_spin_${gid}_${bet}`).setLabel('Rejouer (même mise)').setStyle(ButtonStyle.Primary)
    )]
  });
}

// ══════════════════════════════════════════════════════════════════════
//  CHIFOUMI (simple 1v1)
// ══════════════════════════════════════════════════════════════════════

const RPS_WIN = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };
const RPS_EMOJI = { pierre: '🪨', feuille: '📄', ciseaux: '✂️' };

async function cmdRPS(i) {
  const opp = i.options.getUser('adversaire');
  const gid = `rps_${i.user.id}_${Date.now()}`;

  if (!opp) {
    games.set(gid, { solo: true, p1: i.user.id });
    return i.reply({ content: 'Choisis ta main !', components: [rpsRow(`rps_bot_${gid}`)] });
  }

  if (!isWL(opp.id)) return i.reply({ content: `**${opp.username}** n'est pas dans la WL.`, ephemeral: true });
  games.set(gid, { solo: false, p1: i.user.id, p2: opp.id, choices: {} });
  return i.reply({
    content: `<@${i.user.id}> défie <@${opp.id}> à Chifoumi ! À vous deux de choisir.`,
    components: [rpsRow(`rps_pick_${gid}`)]
  });
}

function rpsRow(prefix) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${prefix}_pierre`).setLabel('🪨 Pierre').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_feuille`).setLabel('📄 Feuille').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_ciseaux`).setLabel('✂️ Ciseaux').setStyle(ButtonStyle.Secondary),
  );
}

async function handleRPS(i, id) {
  const parts = id.split('_');
  const action = parts[1];
  const choice = parts[parts.length - 1];
  const gid = parts.slice(2, parts.length - 1).join('_');
  const g = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', components: [] });

  if (action === 'bot') {
    if (i.user.id !== g.p1) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    const bot = ['pierre', 'feuille', 'ciseaux'][Math.floor(Math.random() * 3)];
    const res = choice === bot ? 'Égalité !' : RPS_WIN[choice] === bot ? 'Tu gagnes !' : 'Le bot gagne !';
    games.delete(gid);
    return i.update({ content: `Toi : ${RPS_EMOJI[choice]}  vs  Bot : ${RPS_EMOJI[bot]}\n**${res}**`, components: [] });
  }

  if (action === 'pick') {
    if (i.user.id !== g.p1 && i.user.id !== g.p2) return i.reply({ content: 'T\'es pas dans cette partie.', ephemeral: true });
    if (g.choices[i.user.id]) return i.reply({ content: 'T\'as déjà choisi !', ephemeral: true });
    g.choices[i.user.id] = choice;
    await i.reply({ content: `Tu as choisi ${RPS_EMOJI[choice]} (secret).`, ephemeral: true });

    if (g.choices[g.p1] && g.choices[g.p2]) {
      const c1 = g.choices[g.p1], c2 = g.choices[g.p2];
      const res = c1 === c2 ? 'Égalité !' : RPS_WIN[c1] === c2 ? `<@${g.p1}> gagne !` : `<@${g.p2}> gagne !`;
      games.delete(gid);
      await i.message.edit({ content: `<@${g.p1}> : ${RPS_EMOJI[c1]}  vs  <@${g.p2}> : ${RPS_EMOJI[c2]}\n**${res}**`, components: [] });
    }
  }
}

// ══════════════════════════════════════════════════════════════════════
//  ACTION OU VÉRITÉ (réponse par MP)
// ══════════════════════════════════════════════════════════════════════

const VERITES = [
  'C\'est quoi ton plus gros mensonge ?', 'T\'as déjà volé quelque chose ?',
  'C\'est quoi ton pire souvenir ?', 'T\'as un secret que personne sait ?',
  'C\'est quoi ta plus grande peur ?', 'T\'as déjà trahi un ami ?',
  'La chose la plus bizarre que t\'as faite ?', 'T\'as pleuré devant quelqu\'un récemment ?',
  'Ton plus grand regret ?', 'Tu ferais quoi avec 1 million demain ?',
  'T\'as déjà espionné le téléphone de quelqu\'un ?', 'Ta pire phase de ta vie ?',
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
  if (!isWL(target.id)) return i.reply({ content: `**${target.username}** n'est pas dans la WL.`, ephemeral: true });

  await i.reply({
    content: `<@${target.id}>, <@${i.user.id}> te défie ! Qu'est-ce que tu choisis ?`,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`defi_v_${i.user.id}_${target.id}`).setLabel('🔍 Vérité').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`defi_a_${i.user.id}_${target.id}`).setLabel('💪 Action').setStyle(ButtonStyle.Danger),
    )]
  });
}

async function handleDefi(i, id) {
  const parts = id.split('_');
  const type = parts[1];
  const challengerId = parts[2];
  const targetId = parts[3];
  if (i.user.id !== targetId) return i.reply({ content: 'C\'est pas pour toi ce défi.', ephemeral: true });
  const list = type === 'v' ? VERITES : ACTIONS;
  const choix = list[Math.floor(Math.random() * list.length)];

  // Afficher le défi et demander une réponse via modal
  await i.update({ content: `**${type === 'v' ? '🔍 Vérité' : '💪 Action'} pour <@${targetId}> :** ${choix}`, components: [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`defi_rep_${challengerId}_${targetId}_${type}`).setLabel('✍️ Répondre (en MP au challenger)').setStyle(ButtonStyle.Secondary)
    )
  ]});
}

async function handleDefiReply(i, id) {
  // Cette fonction est déclenchée depuis un bouton qui ouvre un modal
  // On gère le modal ici
  const parts = id.split('_');
  const challengerId = parts[2];
  const targetId = parts[3];
  const type = parts[4];

  const reponse = i.fields.getTextInputValue('reponse');

  try {
    const challenger = await client.users.fetch(challengerId);
    await challenger.send({ embeds: [new EmbedBuilder()
      .setTitle(`${type === 'v' ? '🔍 Vérité' : '💪 Action'} — Réponse reçue`)
      .setDescription(`<@${targetId}> a répondu à ton défi :\n\n> ${reponse}`)
      .setColor(0x5865F2).setTimestamp()] });
    await i.reply({ content: '✅ Ta réponse a été envoyée en MP au challenger !', ephemeral: true });
  } catch {
    await i.reply({ content: '❌ Impossible d\'envoyer le MP au challenger (DMs fermés).', ephemeral: true });
  }
}

// Bouton pour ouvrir le modal de réponse au défi
client.on('interactionCreate', async interaction => {
  // Ce handler est dédié au bouton "defi_rep_"
  // Note: il est géré dans handleButton via la clé defi_, mais on a besoin d'ouvrir un modal
  // On surcharge handleDefi pour le bouton de réponse
});

// Patch handleButton pour le bouton defi_rep_
const origHandleButton = handleButton;
// On ajoute dans handleButton le cas defi_rep_

// ══════════════════════════════════════════════════════════════════════
//  PENDU (corrigé)
// ══════════════════════════════════════════════════════════════════════

const MOTS = [
  'banane', 'soleil', 'montagne', 'chocolat', 'musique', 'ordinateur', 'galaxie',
  'vampire', 'licorne', 'diamant', 'tempete', 'pyramide', 'dragon', 'cactus',
  'fantome', 'lezard', 'eclair', 'bonbon', 'baleine', 'fusee', 'trampoline',
  'skateboard', 'framboise', 'avalanche', 'guepard', 'labyrinthe', 'crocodile',
];

const PENDU_ART = [
  '```\n  +---+\n  |   |\n      |\n      |\n      |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n      |\n      |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n  |   |\n      |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|   |\n      |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|\\  |\n      |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|\\  |\n /    |\n      |\n=========```',
  '```\n  +---+\n  |   |\n  O   |\n /|\\  |\n / \\  |\n      |\n=========```',
];

async function cmdPendu(i) {
  const mot = MOTS[Math.floor(Math.random() * MOTS.length)].toLowerCase();
  const gid = `pendu_${i.user.id}_${Date.now()}`;
  games.set(gid, { mot, tries: 0, found: new Set(), userId: i.user.id });
  const g = games.get(gid);
  await i.reply({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

function penduEmbed(g) {
  const affiche = g.mot.split('').map(c => g.found.has(c) ? `**${c.toUpperCase()}**` : '\\_').join(' ');
  const lettres = g.found.size > 0 ? `Lettres essayées : ${[...g.found].join(', ')}` : '';
  const fini = g.mot.split('').every(c => g.found.has(c));
  const mort = g.tries >= 6;
  return new EmbedBuilder()
    .setTitle('🪦 Pendu')
    .setDescription(`${PENDU_ART[Math.min(g.tries, 6)]}\n${affiche}\n\nErreurs : **${g.tries}/6**\n${lettres}${fini ? '\n\n🎉 Bravo, tu as trouvé !' : mort ? `\n\n💀 Perdu ! Le mot était : **${g.mot}**` : ''}`)
    .setColor(g.tries >= 6 ? 0xED4245 : fini ? 0x57F287 : 0x5865F2);
}

function penduRows(gid, g) {
  const fini = g.mot.split('').every(c => g.found.has(c));
  if (g.tries >= 6 || fini) return [];

  // Alphabet sans accents pour éviter les bugs de boutons Discord
  const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !g.found.has(c));
  const rows = [];
  // 5 rangées de max 5 boutons (Discord max 5 boutons par rangée)
  for (let r = 0; r < 5 && r * 5 < alphabet.length; r++) {
    const row = new ActionRowBuilder();
    const slice = alphabet.slice(r * 5, r * 5 + 5);
    for (const l of slice) {
      row.addComponents(new ButtonBuilder().setCustomId(`pendu_l_${gid}_${l}`).setLabel(l.toUpperCase()).setStyle(ButtonStyle.Secondary));
    }
    rows.push(row);
  }
  return rows.slice(0, 5);
}

async function handlePendu(i, id) {
  const parts = id.split('_');
  const lettre = parts[parts.length - 1];
  const gid = parts.slice(2, parts.length - 1).join('_');
  const g = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
  if (g.found.has(lettre)) return i.reply({ content: 'Lettre déjà essayée.', ephemeral: true });

  g.found.add(lettre);
  if (!g.mot.includes(lettre)) g.tries++;

  const fini = g.mot.split('').every(c => g.found.has(c));
  if (fini || g.tries >= 6) games.delete(gid);

  return i.update({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

// ══════════════════════════════════════════════════════════════════════
//  MORPION
// ══════════════════════════════════════════════════════════════════════

function checkTTT(board) {
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a,b,c] of wins) if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a];
  if (board.every(c => c)) return 'draw';
  return null;
}

async function cmdTicTacToe(i) {
  const opp = i.options.getUser('adversaire');
  if (!isWL(opp.id)) return i.reply({ content: `**${opp.username}** n'est pas dans la WL.`, ephemeral: true });
  if (opp.id === i.user.id) return i.reply({ content: 'Tu peux pas jouer contre toi-même.', ephemeral: true });

  const gid = `ttt_${i.user.id}_${Date.now()}`;
  games.set(gid, { board: Array(9).fill(null), turn: i.user.id, p1: i.user.id, p2: opp.id, sym: { [i.user.id]: '❌', [opp.id]: '⭕' } });

  await i.reply({ embeds: [tttEmbed(games.get(gid))], components: tttRows(gid, games.get(gid)) });
}

function tttEmbed(g, result = null) {
  const syms = g.board.map(c => c || '⬜');
  const grid = `${syms[0]} ${syms[1]} ${syms[2]}\n${syms[3]} ${syms[4]} ${syms[5]}\n${syms[6]} ${syms[7]} ${syms[8]}`;
  let desc = grid + '\n\n';
  if (result === 'draw') desc += 'Égalité !';
  else if (result) desc += `<@${result}> gagne !`;
  else desc += `Tour de <@${g.turn}> (${g.sym[g.turn]})`;
  return new EmbedBuilder().setTitle('Morpion').setDescription(desc).setColor(result ? 0x57F287 : 0x5865F2);
}

function tttRows(gid, g, finished = false) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`ttt_play_${gid}_${idx}`)
          .setLabel(g.board[idx] || '⬜')
          .setStyle(g.board[idx] === '❌' ? ButtonStyle.Danger : g.board[idx] === '⭕' ? ButtonStyle.Success : ButtonStyle.Secondary)
          .setDisabled(!!g.board[idx] || finished)
      );
    }
    rows.push(row);
  }
  return rows;
}

async function handleTTT(i, id) {
  const parts = id.split('_');
  const idx = parseInt(parts[parts.length - 1]);
  const gid = parts.slice(2, parts.length - 1).join('_');
  const g = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (i.user.id !== g.turn) return i.reply({ content: 'C\'est pas ton tour.', ephemeral: true });
  if (g.board[idx]) return i.reply({ content: 'Case déjà prise.', ephemeral: true });

  g.board[idx] = g.sym[i.user.id];
  const winner = checkTTT(g.board);
  if (winner) {
    games.delete(gid);
    const winnerId = winner === 'draw' ? null : Object.entries(g.sym).find(([, v]) => v === winner)?.[0];
    return i.update({ embeds: [tttEmbed(g, winnerId || 'draw')], components: tttRows(gid, g, true) });
  }

  g.turn = g.turn === g.p1 ? g.p2 : g.p1;
  return i.update({ embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

// ══════════════════════════════════════════════════════════════════════
//  MEMORY (bug 2ème carte corrigé)
// ══════════════════════════════════════════════════════════════════════

const MEM_EMOJIS = ['🍕','🎸','🚀','🦊','🌈','💡','🎩','🐉'];

async function cmdMemory(i) {
  const pairs = [...MEM_EMOJIS, ...MEM_EMOJIS].sort(() => Math.random() - 0.5);
  const gid = `mem_${i.user.id}_${Date.now()}`;
  games.set(gid, { pairs, matched: Array(16).fill(false), flipped: null, moves: 0, userId: i.user.id });

  await i.reply({ embeds: [memEmbed(games.get(gid))], components: memRows(gid, games.get(gid)) });
}

function memEmbed(g) {
  const done = g.matched.every(Boolean);
  return new EmbedBuilder()
    .setTitle('🃏 Memory — Trouve les paires')
    .setDescription(`Coups joués : **${g.moves}**${g.flipped !== null ? `\nTu as retourné : **${g.pairs[g.flipped]}** — choisis la 2ème carte !` : ''}${done ? '\n\n🎉 Toutes les paires trouvées !' : ''}`)
    .setColor(done ? 0x57F287 : 0x5865F2);
}

function memRows(gid, g) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 4; c++) {
      const idx = r * 4 + c;
      const isFirstFlipped = g.flipped === idx;
      const show = isFirstFlipped || g.matched[idx];
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`mem_flip_${gid}_${idx}`)
          .setLabel(show ? g.pairs[idx] : '❓')
          .setStyle(g.matched[idx] ? ButtonStyle.Success : isFirstFlipped ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(g.matched[idx] || isFirstFlipped)
      );
    }
    rows.push(row);
  }
  return rows;
}

async function handleMemory(i, id) {
  const parts = id.split('_');
  const idx = parseInt(parts[parts.length - 1]);
  const gid = parts.slice(2, parts.length - 1).join('_');
  const g = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
  if (g.matched[idx]) return i.reply({ content: 'Carte déjà trouvée.', ephemeral: true });

  if (g.flipped === null) {
    // Première carte retournée
    g.flipped = idx;
    return i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
  }

  // Deuxième carte
  const first = g.flipped;
  g.flipped = null;
  g.moves++;

  if (g.pairs[first] === g.pairs[idx]) {
    // Paire trouvée !
    g.matched[first] = g.matched[idx] = true;
  }
  // Si pas paire : les deux cartes se recouvrent (état flipped = null)

  const done = g.matched.every(Boolean);
  if (done) games.delete(gid);

  return i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
}

// ══════════════════════════════════════════════════════════════════════
//  ROULETTE 🎡
// ══════════════════════════════════════════════════════════════════════

const ROULETTE_NUMBERS = Array.from({ length: 37 }, (_, i) => i); // 0-36
const ROULETTE_REDS = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];

function rouletteColor(n) {
  if (n === 0) return '🟢';
  return ROULETTE_REDS.includes(n) ? '🔴' : '⚫';
}

async function cmdRoulette(i) {
  const bal = getCoins(i.user.id).balance;
  const gid = `rou_${i.user.id}_${Date.now()}`;
  games.set(gid, { userId: i.user.id, bet: 0, betType: null });

  const embed = new EmbedBuilder()
    .setTitle('🎡 Roulette')
    .setDescription(`Solde : **${bal} 🪙**\nChoisis ton type de mise :`)
    .setColor(0xED4245);

  const select = new StringSelectMenuBuilder()
    .setCustomId(`rou_bet_${gid}`)
    .setPlaceholder('Type de mise...')
    .addOptions([
      { label: '🔴 Rouge (×2)', value: 'rouge', description: 'Mise sur les cases rouges' },
      { label: '⚫ Noir (×2)', value: 'noir', description: 'Mise sur les cases noires' },
      { label: '🟢 Zéro (×35)', value: 'zero', description: 'Mise sur le 0' },
      { label: '🎯 Pair (×2)', value: 'pair', description: 'Mise sur les chiffres pairs' },
      { label: '🎯 Impair (×2)', value: 'impair', description: 'Mise sur les chiffres impairs' },
      { label: '⬇️ 1-18 (×2)', value: 'low', description: 'Mise sur 1-18' },
      { label: '⬆️ 19-36 (×2)', value: 'high', description: 'Mise sur 19-36' },
    ]);

  await i.reply({ embeds: [embed], components: [new ActionRowBuilder().addComponents(select)] });
}

async function handleRouletteBetType(i, id) {
  const gid = id.replace('rou_bet_', '');
  const g = games.get(gid);
  if (!g) return i.reply({ content: 'Session expirée.', ephemeral: true });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta session.', ephemeral: true });

  g.betType = i.values[0];
  const bal = getCoins(i.user.id).balance;

  const betLabels = { rouge: '🔴 Rouge', noir: '⚫ Noir', zero: '🟢 Zéro', pair: 'Pair', impair: 'Impair', low: '1-18', high: '19-36' };

  const embed = new EmbedBuilder()
    .setTitle('🎡 Roulette')
    .setDescription(`Type : **${betLabels[g.betType]}**\nSolde : **${bal} 🪙**\nCombien tu mises ?`)
    .setColor(0xED4245);

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`rou_mise_${gid}_10`).setLabel('10 🪙').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`rou_mise_${gid}_50`).setLabel('50 🪙').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`rou_mise_${gid}_100`).setLabel('100 🪙').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`rou_mise_${gid}_500`).setLabel('500 🪙').setStyle(ButtonStyle.Danger),
  );

  await i.update({ embeds: [embed], components: [row] });
}

async function handleRoulette(i, id) {
  const parts = id.split('_');
  const action = parts[1];

  if (action === 'mise') {
    const bet = parseInt(parts[parts.length - 1]);
    const gid = parts.slice(2, parts.length - 1).join('_');
    const g = games.get(gid);
    if (!g) return i.update({ content: 'Session expirée.', embeds: [], components: [] });
    if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta session.', ephemeral: true });

    const bal = getCoins(i.user.id).balance;
    if (bet > bal) return i.reply({ content: `Pas assez de coins ! Tu as **${bal} 🪙**.`, ephemeral: true });

    removeCoins(i.user.id, bet);

    // Faire tourner la roulette
    const result = ROULETTE_NUMBERS[Math.floor(Math.random() * 37)];
    const color = rouletteColor(result);
    const isRed = ROULETTE_REDS.includes(result);
    const isBlack = result !== 0 && !isRed;

    let win = false, mult = 0;
    switch (g.betType) {
      case 'rouge':  win = isRed;             mult = 2; break;
      case 'noir':   win = isBlack;           mult = 2; break;
      case 'zero':   win = result === 0;      mult = 35; break;
      case 'pair':   win = result !== 0 && result % 2 === 0; mult = 2; break;
      case 'impair': win = result % 2 === 1;  mult = 2; break;
      case 'low':    win = result >= 1 && result <= 18; mult = 2; break;
      case 'high':   win = result >= 19 && result <= 36; mult = 2; break;
    }

    const gain = win ? bet * mult : 0;
    if (gain > 0) addCoins(g.userId, gain, true);
    games.delete(gid);

    // Animation texte de la bille
    const balls = ['🔴','⚫','🟢','🔴','⚫','🟢','🔴','⚫'];
    const anim = balls[Math.floor(Math.random() * balls.length)];

    const betLabels = { rouge: '🔴 Rouge', noir: '⚫ Noir', zero: '🟢 Zéro', pair: 'Pair', impair: 'Impair', low: '1-18', high: '19-36' };

    const embed = new EmbedBuilder()
      .setTitle('🎡 Roulette')
      .setDescription(
        `La bille tourne... ${anim}\n\n` +
        `**Résultat : ${color} ${result}**\n\n` +
        `Ta mise : **${betLabels[g.betType]}** — **${bet} 🪙**\n` +
        (win ? `🏆 **Tu gagnes ! +${gain} 🪙**` : `💀 **Perdu ! -${bet} 🪙**`)
      )
      .setColor(win ? 0x57F287 : 0xED4245);

    return i.update({ embeds: [embed], components: [] });
  }
}

// ══════════════════════════════════════════════════════════════════════
//  UNO MULTIJOUEUR
// ══════════════════════════════════════════════════════════════════════

const UNO_COLORS = ['🔴', '🔵', '🟢', '🟡'];
const UNO_VALS   = ['0','1','2','3','4','5','6','7','8','9','Passe','Reverse','+2'];
const UNO_WILDS  = ['Joker','Joker+4'];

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

function unoCardStr(card) { return `${card.c}${card.v}`; }
function unoCanPlay(card, top) {
  if (card.wild) return true;
  return card.c === top.c || card.v === top.v;
}

function unoLobbyEmbed(g) {
  const players = g.players.map(id => `<@${id}>`).join('\n');
  return new EmbedBuilder()
    .setTitle('🃏 UNO — Lobby')
    .setDescription(`Joueurs (${g.players.length}/6) :\n${players}\n\nMirage peut lancer la partie.`)
    .setColor(0xED4245);
}

function unoGameEmbed(g) {
  const top = g.discard[g.discard.length - 1];
  const current = g.players[g.turn];
  const handSizes = g.players.map(pid => `<@${pid}> : ${g.hands[pid].length} cartes`).join('\n');
  return new EmbedBuilder()
    .setTitle('🃏 UNO')
    .setDescription(`Carte du dessus : **${unoCardStr(top)}**\n\nTour de <@${current}>\n\n${handSizes}`)
    .setColor(0xED4245);
}

function unoHandButtons(gid, g) {
  const pid = g.players[g.turn];
  const hand = g.hands[pid];
  const top = g.discard[g.discard.length - 1];
  const playable = hand.filter(c => unoCanPlay(c, top));

  const rows = [];
  const chunks = [];
  for (let i = 0; i < playable.length; i += 4) chunks.push(playable.slice(i, i + 4));

  chunks.slice(0, 4).forEach(chunk => {
    const row = new ActionRowBuilder();
    chunk.forEach(card => {
      const rawIdx = hand.indexOf(card);
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`uno_play_${gid}_${rawIdx}`)
          .setLabel(unoCardStr(card))
          .setStyle(ButtonStyle.Primary)
      );
    });
    rows.push(row);
  });

  const drawRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`uno_draw_${gid}`).setLabel('🃏 Piocher').setStyle(ButtonStyle.Secondary)
  );
  if (rows.length < 5) rows.push(drawRow);
  return rows;
}

async function cmdUno(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut lancer un UNO.', ephemeral: true });

  const gid = `uno_${i.user.id}_${Date.now()}`;
  games.set(gid, { phase: 'lobby', host: i.user.id, players: [i.user.id], hands: {}, deck: [], discard: [], turn: 0, direction: 1 });

  await i.reply({
    embeds: [unoLobbyEmbed(games.get(gid))],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`uno_join_${gid}`).setLabel('Rejoindre la partie').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`uno_start_${gid}`).setLabel('Lancer (Mirage seulement)').setStyle(ButtonStyle.Primary),
    )]
  });
}

async function handleUnoButton(i, id) {
  const parts = id.split('_');
  const action = parts[1];

  if (action === 'join') {
    const gid = parts.slice(2).join('_');
    const g = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply({ content: 'Ce lobby n\'existe plus.', ephemeral: true });
    if (!isWL(i.user.id)) return i.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
    if (g.players.includes(i.user.id)) return i.reply({ content: 'T\'es déjà dans la partie.', ephemeral: true });
    if (g.players.length >= 6) return i.reply({ content: 'Partie pleine (6 joueurs max).', ephemeral: true });
    g.players.push(i.user.id);
    return i.update({ embeds: [unoLobbyEmbed(g)], components: i.message.components });
  }

  if (action === 'start') {
    const gid = parts.slice(2).join('_');
    const g = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply({ content: 'Ce lobby n\'existe plus.', ephemeral: true });
    if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut lancer la partie.', ephemeral: true });
    if (g.players.length < 2) return i.reply({ content: 'Il faut au moins 2 joueurs.', ephemeral: true });

    g.deck = newUnoDeck();
    g.phase = 'game';
    for (const pid of g.players) g.hands[pid] = g.deck.splice(0, 7);

    let first = g.deck.pop();
    while (first.wild) { g.deck.unshift(first); first = g.deck.pop(); }
    g.discard = [first];
    g.turn = 0;
    g.direction = 1;

    return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
  }

  if (action === 'draw') {
    const gid = parts.slice(2).join('_');
    const g = games.get(gid);
    if (!g || g.phase !== 'game') return i.reply({ content: 'Partie introuvable.', ephemeral: true });
    if (i.user.id !== g.players[g.turn]) return i.reply({ content: 'C\'est pas ton tour.', ephemeral: true });
    if (g.deck.length === 0) g.deck = newUnoDeck();
    g.hands[i.user.id].push(g.deck.pop());
    unoNextTurn(g);
    return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
  }

  if (action === 'play') {
    const cardIdx = parseInt(parts[parts.length - 1]);
    const gid = parts.slice(2, parts.length - 1).join('_');
    const g = games.get(gid);
    if (!g || g.phase !== 'game') return i.reply({ content: 'Partie introuvable.', ephemeral: true });
    if (i.user.id !== g.players[g.turn]) return i.reply({ content: 'C\'est pas ton tour.', ephemeral: true });

    const pid = i.user.id;
    const hand = g.hands[pid];
    const card = hand[cardIdx];
    if (!card) return i.reply({ content: 'Carte invalide.', ephemeral: true });

    const top = g.discard[g.discard.length - 1];
    if (!unoCanPlay(card, top)) return i.reply({ content: `Tu peux pas jouer ${unoCardStr(card)} sur ${unoCardStr(top)}.`, ephemeral: true });

    hand.splice(cardIdx, 1);

    if (hand.length === 0) {
      g.discard.push(card);
      games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('🏆 UNO — FIN !').setDescription(`<@${pid}> a joué sa dernière carte et remporte la partie !`).setColor(0x57F287)],
        components: []
      });
    }

    if (card.wild) {
      g.pendingWild = { card, pid };
      g.discard.push(card);
      return i.update({
        embeds: [unoGameEmbed(g)],
        components: [new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(`uno_color_${gid}`)
            .setPlaceholder('Choisis la couleur...')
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

async function handleUnoColorSelect(i, id) {
  const gid = id.replace('uno_color_', '');
  const g = games.get(gid);
  if (!g || !g.pendingWild) return i.reply({ content: 'Partie introuvable.', ephemeral: true });
  if (i.user.id !== g.pendingWild.pid) return i.reply({ content: 'C\'est pas ton choix.', ephemeral: true });

  const color = i.values[0];
  g.discard[g.discard.length - 1].c = color;

  if (g.pendingWild.card.v === 'Joker+4') {
    const nextIdx = (g.turn + g.direction + g.players.length) % g.players.length;
    const nextPid = g.players[nextIdx];
    if (g.deck.length < 4) g.deck = [...newUnoDeck(), ...g.deck];
    for (let k = 0; k < 4; k++) g.hands[nextPid].push(g.deck.pop());
    g.turn = (nextIdx + g.direction + g.players.length) % g.players.length;
  } else {
    unoNextTurn(g);
  }

  delete g.pendingWild;
  return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
}

function unoApplyEffect(g, card) {
  const n = g.players.length;
  if (card.v === 'Reverse') {
    g.direction *= -1;
  } else if (card.v === 'Passe') {
    g.skipNext = true;
  } else if (card.v === '+2') {
    const nextIdx = (g.turn + g.direction + n) % n;
    const nextPid = g.players[nextIdx];
    if (g.deck.length < 2) g.deck = [...newUnoDeck(), ...g.deck];
    g.hands[nextPid].push(g.deck.pop(), g.deck.pop());
    g.skipNext = true;
  }
}

function unoNextTurn(g) {
  const n = g.players.length;
  if (g.skipNext) {
    g.turn = (g.turn + g.direction * 2 + n * 2) % n;
    delete g.skipNext;
  } else {
    g.turn = (g.turn + g.direction + n) % n;
  }
}

// ══════════════════════════════════════════════════════════════════════
//  PATCH HANDLER BUTTON — bouton réponse défi (ouvre modal)
// ══════════════════════════════════════════════════════════════════════

// On réécrit handleButton pour inclure le bouton defi_rep_
const _handleButtonOriginal = handleButton;
// En fait on a déjà tout intégré dans handleButton ci-dessus,
// mais il faut gérer le cas defi_rep_ qui ouvre un modal.
// On patch l'interactionCreate existant.

client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isButton() && interaction.customId.startsWith('defi_rep_')) {
      if (!isWL(interaction.user.id)) return interaction.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
      const parts = interaction.customId.split('_');
      const challengerId = parts[2];
      const targetId = parts[3];
      const type = parts[4];
      if (interaction.user.id !== targetId) return interaction.reply({ content: 'C\'est pas pour toi.', ephemeral: true });

      const modal = new ModalBuilder()
        .setCustomId(`defi_rep_${challengerId}_${targetId}_${type}`)
        .setTitle('Ta réponse au défi');
      modal.addComponents(new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('reponse')
          .setLabel('Ta réponse (sera envoyée en MP au challenger)')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setPlaceholder('Tape ta réponse ici...')
      ));
      await interaction.showModal(modal);
    }
  } catch (err) {
    console.error(err);
  }
});

// ══════════════════════════════════════════════════════════════════════
//  LOGIN
// ══════════════════════════════════════════════════════════════════════

client.login(process.env.TOKEN);
