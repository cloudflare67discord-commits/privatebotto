require('dotenv').config();
const {
  Client, GatewayIntentBits, EmbedBuilder,
  ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
});

// CONFIGURATION
const OWNER_ID = '1348347939474374786';
const whitelist = new Set([OWNER_ID]);
const games    = new Map();
const wallets  = new Map(); // userId -> { earned: number, bonus: number }
const userCache = new Map(); // userId -> username

function isWL(id) { return whitelist.has(id); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

// COINS
function getWallet(id) {
  if (!wallets.has(id)) wallets.set(id, { earned: 0, bonus: 0 });
  return wallets.get(id);
}
function totalCoins(id)       { const w = getWallet(id); return w.earned + w.bonus; }
function canBet(id, amount)   { return getWallet(id).earned >= amount; }
function placeBet(id, amount) { getWallet(id).earned -= amount; }
function winBet(id, amount)   { getWallet(id).earned += amount; }
function addBonus(id, amount) { getWallet(id).bonus  += amount; }
function removeCoins(id, amt) {
  const w = getWallet(id);
  const fromBonus = Math.min(w.bonus, amt);
  w.bonus   -= fromBonus;
  w.earned  -= (amt - fromBonus);
}

// SHOP ITEMS
const SHOP_ITEMS = [
  { id: 'nounours',  emoji: '🧸', name: 'Nounours',          price: 500,  desc: 'Un doudou tout doux pour les mauvaises nuits' },
  { id: 'fleurs',    emoji: '💐', name: 'Bouquet de fleurs',  price: 300,  desc: 'Des fleurs fraîches pour faire plaisir' },
  { id: 'chocolats', emoji: '🍫', name: 'Boîte de chocolats', price: 200,  desc: 'Fondants et délicieux' },
  { id: 'trophee',   emoji: '🏆', name: 'Trophée doré',       price: 2000, desc: 'Pour les vrais champions du serveur' },
  { id: 'gaming',    emoji: '🎮', name: 'Manette gaming',     price: 800,  desc: 'Pour les gamers qui ne dorment pas' },
  { id: 'mysterbox', emoji: '🎁', name: 'Mystery Box',        price: 1000, desc: 'Surprise ! On sait pas ce que c\'est' },
  { id: 'ticket',    emoji: '🎪', name: 'Ticket VIP',         price: 1500, desc: 'Accès exclusif, style assuré' },
  { id: 'couronne',  emoji: '👑', name: 'Couronne royale',    price: 5000, desc: 'Pour les rois et reines du serveur' },
];

// ROULETTE
const WHEEL    = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const RED_NUMS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
function numEmoji(n)     { return n === 0 ? '🟢' : RED_NUMS.has(n) ? '🔴' : '⚫'; }
function numColorName(n) { return n === 0 ? 'Vert' : RED_NUMS.has(n) ? 'Rouge' : 'Noir'; }

// RPS
const RPS_EMOJI = { pierre: '🪨', feuille: '📄', ciseaux: '✂️' };
const RPS_WIN   = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };

// SLOT
const SLOT_SYMS  = ['🍒','🍋','🍊','🍇','⭐','💎','7️⃣'];
const SLOT_MULTI = { '💎': 20, '7️⃣': 15, '⭐': 8, '🍇': 5, '🍊': 4, '🍋': 3, '🍒': 2 };

// READY
client.once('ready', () => {
  console.log(`Connecté : ${client.user.tag}`);
  client.user.setActivity('avec Mirage et ses amis', { type: 0 });
});

// ROUTER
client.on('interactionCreate', async interaction => {
  try {
    if (interaction.user) userCache.set(interaction.user.id, interaction.user.username);

    if (interaction.isChatInputCommand()) {
      if (!isWL(interaction.user.id))
        return interaction.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
      await handleCommand(interaction);

    } else if (interaction.isButton()) {
      await handleButton(interaction);
    } else if (interaction.isStringSelectMenu()) {
      await handleSelect(interaction);
    }
  } catch (err) {
    console.error(err);
    const msg = { content: 'Une erreur est survenue.', ephemeral: true };
    if (interaction.replied || interaction.deferred) interaction.followUp(msg).catch(() => {});
    else interaction.reply(msg).catch(() => {});
  }
});

// COMMAND ROUTER
async function handleCommand(i) {
  const cmd = i.commandName;
  if (cmd === 'ping')               return cmdPing(i);
  if (cmd === 'wl')                 return cmdWL(i);
  if (cmd === 'mp')                 return cmdMP(i);
  if (cmd === 'coin')               return cmdCoin(i);
  if (cmd === 'addcoins')           return cmdAddCoins(i);
  if (cmd === 'delcoins')           return cmdDelCoins(i);
  if (cmd === 'boutique')           return cmdBoutique(i);
  if (cmd === 'blackjack')          return cmdBlackjack(i);
  if (cmd === 'mines')              return cmdMines(i);
  if (cmd === 'slot')               return cmdSlot(i);
  if (cmd === 'rps')                return cmdRPS(i);
  if (cmd === 'defi')               return cmdDefi(i);
  if (cmd === 'pile')               return cmdPile(i);
  if (cmd === '8ball')              return cmd8Ball(i);
  if (cmd === 'pendu')              return cmdPendu(i);
  if (cmd === 'tictactoe')          return cmdTicTacToe(i);
  if (cmd === 'memory')             return cmdMemory(i);
  if (cmd === 'shifumi_tournament') return cmdShifumiTournament(i);
  if (cmd === 'uno')                return cmdUno(i);
  if (cmd === 'roulette')           return cmdRoulette(i);
  if (cmd === 'crash')              return cmdCrash(i);
  if (cmd === 'baccarat')           return cmdBaccarat(i);
}

// BUTTON ROUTER
async function handleButton(i) {
  const id = i.customId;
  if (id.startsWith('bj_'))      return handleBJ(i, id);
  if (id.startsWith('mines_'))   return handleMines(i, id);
  if (id.startsWith('slot_'))    return handleSlot(i, id);
  if (id.startsWith('rps_'))     return handleRPS(i, id);
  if (id.startsWith('defi_'))    return handleDefi(i, id);
  if (id.startsWith('pendu_'))   return handlePendu(i, id);
  if (id.startsWith('ttt_'))     return handleTTT(i, id);
  if (id.startsWith('mem_'))     return handleMemory(i, id);
  if (id.startsWith('sft_'))     return handleShifumi(i, id);
  if (id.startsWith('uno_'))     return handleUnoButton(i, id);
  if (id.startsWith('crash_'))   return handleCrash(i, id);
  if (id.startsWith('buy_'))     return handleBuy(i, id);
}

// SELECT ROUTER
async function handleSelect(i) {
  const id = i.customId;
  if (id.startsWith('uno_color_')) return handleUnoColorSelect(i, id);
  if (id.startsWith('offer_'))     return handleOffer(i, id);
}

// UTILS
async function cmdPing(i) {
  await i.reply(`🏓 Pong ! Latence : **${Date.now() - i.createdTimestamp}ms** | API : **${client.ws.ping}ms**`);
}

async function cmdWL(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut gérer la WL.', ephemeral: true });
  const sub = i.options.getSubcommand();
  if (sub === 'add') {
    const u = i.options.getUser('user');
    whitelist.add(u.id);
    return i.reply({ embeds: [new EmbedBuilder()
      .setDescription(`✅ <@${u.id}> ajouté à la WL !`)
      .setColor(0x57F287)] });
  }
  if (sub === 'remove') {
    const u = i.options.getUser('user');
    if (u.id === OWNER_ID) return i.reply({ content: 'Tu peux pas te retirer.', ephemeral: true });
    whitelist.delete(u.id);
    return i.reply({ embeds: [new EmbedBuilder()
      .setDescription(`❌ <@${u.id}> retiré de la WL.`)
      .setColor(0xED4245)] });
  }
  if (sub === 'list') {
    const list = [...whitelist].map(id => `<@${id}>`).join('\n') || 'Vide';
    return i.reply({ embeds: [new EmbedBuilder().setTitle('Whitelist').setDescription(list).setColor(0x5865F2)] });
  }
}

async function cmdMP(i) {
  const target = i.options.getUser('user');
  const msg    = i.options.getString('message');
  if (!isWL(target.id)) return i.reply({ content: `<@${target.id}> n'est pas dans la WL.`, ephemeral: true });
  try {
    await target.send({ embeds: [new EmbedBuilder()
      .setTitle('Message via le bot')
      .setDescription(msg)
      .setFooter({ text: `De : ${i.user.username}` })
      .setColor(0x57F287)
      .setTimestamp()] });
    await i.reply({ content: `MP envoyé à <@${target.id}> !`, ephemeral: true });
  } catch {
    await i.reply({ content: `Impossible de MP <@${target.id}> (DMs fermés ?)`, ephemeral: true });
  }
}

async function cmdPile(i) {
  await i.deferReply();
  const frames = ['🌀 La pièce tourne...', '🪙 Flip !', '🌀 Presque...'];
  for (const f of frames) {
    await i.editReply({ embeds: [new EmbedBuilder().setDescription(f).setColor(0xFEE75C)] });
    await sleep(380);
  }
  const result = Math.random() < 0.5;
  await i.editReply({ embeds: [new EmbedBuilder()
    .setTitle(result ? '🪙 PILE !' : '🎭 FACE !')
    .setDescription(result ? 'La pièce tombe sur **Pile** !' : 'La pièce tombe sur **Face** !')
    .setColor(result ? 0xFFD700 : 0x5865F2)] });
}

async function cmd8Ball(i) {
  const rep = ['Oui.','Non.','Peut-être.','Clairement.','Aucune idée.','Évidemment.','Pas du tout.','Ça dépend.','Dans tes rêves.','Fonce.','Oublie ça.','T\'as vraiment posé cette question ?','100% oui.','Nope.','Reconsidère.'];
  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('🎱 Boule Magique')
    .setDescription(`**Question :** ${i.options.getString('question')}\n\n**Réponse :** ${rep[Math.floor(Math.random() * rep.length)]}`)
    .setColor(0x2C2F33)] });
}

// COINS
async function cmdCoin(i) {
  const w = getWallet(i.user.id);
  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('💰 Ton portefeuille')
    .setDescription(
      `🎮 **Coins gagnés en jeu :** ${w.earned} 🪙\n` +
      `🔒 **Coins non jouables :** ${w.bonus} 🪙\n\n` +
      `💎 **Total :** ${w.earned + w.bonus} 🪙\n\n` +
      `> Les coins non jouables sont donnés par l\'admin.\n> Mise en jeu pour en gagner toi-même !`
    )
    .setColor(0xFFD700)] });
}

async function cmdAddCoins(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut ajouter des coins.', ephemeral: true });
  const target = i.options.getUser('user');
  const amount = i.options.getInteger('montant');
  if (!isWL(target.id)) return i.reply({ content: `<@${target.id}> n\'est pas dans la WL.`, ephemeral: true });
  addBonus(target.id, amount);
  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('💰 Coins ajoutés')
    .setDescription(`<@${target.id}> reçoit **+${amount} 🪙** !\nNouveau solde : **${totalCoins(target.id)} 🪙**`)
    .setColor(0x57F287)] });
}

async function cmdDelCoins(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut retirer des coins.', ephemeral: true });
  const target = i.options.getUser('user');
  const amount = i.options.getInteger('montant');
  if (!isWL(target.id)) return i.reply({ content: `<@${target.id}> n\'est pas dans la WL.`, ephemeral: true });
  if (totalCoins(target.id) < amount)
    return i.reply({ content: `<@${target.id}> n\'a que **${totalCoins(target.id)} 🪙**, impossible d\'en retirer **${amount}**.`, ephemeral: true });
  removeCoins(target.id, amount);
  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('💸 Coins retirés')
    .setDescription(`<@${target.id}> perd **${amount} 🪙**.\nNouveau solde : **${totalCoins(target.id)} 🪙**`)
    .setColor(0xED4245)] });
}

// BOUTIQUE
async function cmdBoutique(i) {
  const bal = totalCoins(i.user.id);
  const desc = SHOP_ITEMS.map(it =>
    `${it.emoji} **${it.name}** : ${it.price} 🪙\n*${it.desc}*`
  ).join('\n\n');

  const rows = [];
  for (let k = 0; k < SHOP_ITEMS.length; k += 4) {
    const row = new ActionRowBuilder();
    for (const item of SHOP_ITEMS.slice(k, k + 4)) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`buy_${item.id}_${i.user.id}`)
          .setLabel(`${item.emoji} ${item.name} (${item.price})`)
          .setStyle(ButtonStyle.Secondary)
          .setDisabled(bal < item.price)
      );
    }
    rows.push(row);
  }

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🛍️ Boutique')
      .setDescription(`Ton solde : **${bal} 🪙**\n\n${desc}`)
      .setColor(0x5865F2)
      .setFooter({ text: 'Boutons grisés = pas assez de coins' })],
    components: rows
  });
}

async function handleBuy(i, id) {
  // id = buy_<itemId>_<userId>
  const parts  = id.split('_');
  const itemId = parts[1];
  const owner  = parts[2];
  if (i.user.id !== owner) return i.reply({ content: 'C\'est pas ta boutique.', ephemeral: true });

  const item = SHOP_ITEMS.find(it => it.id === itemId);
  if (!item) return i.reply({ content: 'Article introuvable.', ephemeral: true });
  if (totalCoins(i.user.id) < item.price)
    return i.reply({ content: `Pas assez de coins ! Il te faut **${item.price} 🪙**.`, ephemeral: true });

  // Build select: self + all WL users
  const opts = [...whitelist].map(uid => ({
    label: uid === i.user.id
      ? '✅ Acheter pour moi'
      : `🎁 Offrir à ${userCache.get(uid) || uid}`,
    value: uid,
  })).slice(0, 25);

  await i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🛒 Confirmation d\'achat')
      .setDescription(`Souhaitez-vous vraiment acheter **${item.emoji} ${item.name}** pour **${item.price} 🪙** ?`)
      .setColor(0x0099FF)],
    components: [new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`offer_${itemId}_${i.user.id}`)
        .setPlaceholder('Pour moi ou pour quelqu\'un ?')
        .addOptions(opts)
    )],
    ephemeral: true
  });
}

async function handleOffer(i, id) {
  // id = offer_<itemId>_<buyerId>
  const parts   = id.split('_');
  const itemId  = parts[1];
  const buyerId = parts[2];
  if (i.user.id !== buyerId) return i.reply({ content: 'C\'est pas ton achat.', ephemeral: true });

  const item = SHOP_ITEMS.find(it => it.id === itemId);
  if (!item) return i.update({ content: 'Article introuvable.', embeds: [], components: [] });
  if (totalCoins(buyerId) < item.price)
    return i.update({ embeds: [new EmbedBuilder().setDescription('Pas assez de coins !').setColor(0xED4245)], components: [] });

  const recipientId = i.values[0];
  removeCoins(buyerId, item.price);

  if (recipientId === buyerId) {
    await i.update({
      embeds: [new EmbedBuilder()
        .setTitle(`${item.emoji} Achat confirmé !`)
        .setDescription(`Tu as acheté **${item.name}** !\nIl te reste **${totalCoins(buyerId)} 🪙**.`)
        .setColor(0x0099FF)],
      components: []
    });
  } else {
    try {
      const recipient = await client.users.fetch(recipientId);
      await recipient.send({ embeds: [new EmbedBuilder()
        .setTitle('🎁 Tu reçois un cadeau !')
        .setDescription(`<@${buyerId}> t\'a offert **${item.emoji} ${item.name}** !`)
        .setColor(0x57F287)] });
    } catch {}

    await i.update({
      embeds: [new EmbedBuilder()
        .setTitle('🎁 Cadeau envoyé !')
        .setDescription(`Tu as offert **${item.emoji} ${item.name}** à <@${recipientId}> !\nIl te reste **${totalCoins(buyerId)} 🪙**.`)
        .setColor(0x0099FF)],
      components: []
    });
  }
}

// BLACKJACK
function newDeck() {
  const deck = [];
  for (const s of ['♠','♥','♦','♣'])
    for (const v of ['A','2','3','4','5','6','7','8','9','10','J','Q','K'])
      deck.push([v, s]);
  return deck.sort(() => Math.random() - 0.5);
}
function cardVal(c)   { return c[0] === 'A' ? 11 : ['J','Q','K'].includes(c[0]) ? 10 : +c[0]; }
function handTotal(h) {
  let t = h.reduce((s, c) => s + cardVal(c), 0), a = h.filter(c => c[0] === 'A').length;
  while (t > 21 && a--) t -= 10;
  return t;
}
function showHand(h, hide = false) {
  return h.map((c, idx) => hide && idx === 1 ? '🂠' : `${c[0]}${c[1]}`).join(' ');
}

function bjEmbed(g, msg = '') {
  const pTotal = handTotal(g.playerHand);
  const dTotal = g.finished ? handTotal(g.dealerHand) : '?';
  const col    = msg.includes('gagnes') || msg.includes('gagné') ? 0x57F287
               : msg.includes('perds') || msg.includes('Bust')  ? 0xED4245
               : 0x2D7D46;
  return new EmbedBuilder()
    .setTitle('🃏 Blackjack')
    .setDescription(
      `**Croupier :** ${showHand(g.dealerHand, !g.finished)} (${dTotal})\n\n` +
      `**Ta main :** ${showHand(g.playerHand)} (${pTotal})\n\n` +
      (msg ? `> ${msg}` : '')
    )
    .setColor(col);
}

function bjRows(gid) {
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`bj_hit_${gid}`).setLabel('🃏 Tirer une carte').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`bj_stand_${gid}`).setLabel('✋ Rester').setStyle(ButtonStyle.Secondary),
  )];
}

async function cmdBlackjack(i) {
  const mise = i.options.getInteger('mise') || 0;
  if (mise > 0 && !canBet(i.user.id, mise))
    return i.reply({ content: `Pas assez de coins jouables ! Tu as **${getWallet(i.user.id).earned} 🪙**.`, ephemeral: true });
  if (mise > 0) placeBet(i.user.id, mise);

  const deck = newDeck();
  const g = { deck, playerHand: [deck.pop(), deck.pop()], dealerHand: [deck.pop(), deck.pop()], finished: false, userId: i.user.id, mise };
  const gid = `bj_${i.user.id}_${Date.now()}`;
  games.set(gid, g);

  if (handTotal(g.playerHand) === 21) {
    g.finished = true; games.delete(gid);
    const gain = mise > 0 ? Math.floor(mise * 2.5) : 0;
    if (mise > 0) winBet(i.user.id, gain);
    return i.reply({ embeds: [bjEmbed(g, `Blackjack ! Tu gagnes !${mise > 0 ? ` +${gain} 🪙` : ''}`)], components: [] });
  }
  await i.reply({ embeds: [bjEmbed(g)], components: bjRows(gid) });
}

async function handleBJ(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const gid    = parts.slice(2).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

  if (action === 'hit') {
    g.playerHand.push(g.deck.pop());
    const t = handTotal(g.playerHand);
    if (t > 21) {
      g.finished = true; games.delete(gid);
      return i.update({ embeds: [bjEmbed(g, `Bust ! Tu perds.${g.mise > 0 ? ` -${g.mise} 🪙` : ''}`)], components: [] });
    }
    if (t === 21) return finishBJ(i, g, gid);
    return i.update({ embeds: [bjEmbed(g)], components: bjRows(gid) });
  }
  if (action === 'stand') return finishBJ(i, g, gid);
}

async function finishBJ(i, g, gid) {
  while (handTotal(g.dealerHand) < 17) g.dealerHand.push(g.deck.pop());
  g.finished = true; games.delete(gid);
  const pt = handTotal(g.playerHand), dt = handTotal(g.dealerHand);
  let msg;
  if (dt > 21 || pt > dt) {
    const gain = g.mise * 2;
    if (g.mise > 0) winBet(i.user.id, gain);
    msg = `Tu gagnes !${g.mise > 0 ? ` +${gain} 🪙` : ''}`;
  } else if (pt === dt) {
    if (g.mise > 0) winBet(i.user.id, g.mise);
    msg = `Égalité.${g.mise > 0 ? ' Mise remboursée.' : ''}`;
  } else {
    msg = `Tu perds.${g.mise > 0 ? ` -${g.mise} 🪙` : ''}`;
  }
  return i.update({ embeds: [bjEmbed(g, msg)], components: [] });
}

// MINES
function minesEmbed(g) {
  const mult = (1 + g.safe * 0.4).toFixed(1);
  const gain = g.mise > 0 ? Math.floor(g.mise * parseFloat(mult)) : 0;
  return new EmbedBuilder()
    .setTitle('💣 Mines')
    .setDescription(
      `**${g.bombs}** bombes cachées sur la grille\n` +
      `✅ Cases sûres : **${g.safe}**\n` +
      `Multiplicateur : **×${mult}**` +
      (g.mise > 0 ? `\nGain potentiel : **${gain} 🪙** (mise : ${g.mise} 🪙)` : '') +
      `\n\nClique sur une case ou **Cash Out** !`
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
  if (g.active) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`mines_cashout_${gid}`).setLabel('💰 Cash Out').setStyle(ButtonStyle.Primary)
    ));
  }
  return rows;
}

async function cmdMines(i) {
  const bombs = i.options.getInteger('bombes') || 5;
  const mise  = i.options.getInteger('mise')   || 0;
  if (mise > 0 && !canBet(i.user.id, mise))
    return i.reply({ content: `Pas assez de coins jouables ! Tu as **${getWallet(i.user.id).earned} 🪙**.`, ephemeral: true });
  if (mise > 0) placeBet(i.user.id, mise);

  const SIZE = 5, TOTAL = 25;
  const grid = Array(TOTAL).fill('safe');
  const bset = new Set();
  while (bset.size < bombs) bset.add(Math.floor(Math.random() * TOTAL));
  bset.forEach(idx => { grid[idx] = 'bomb'; });

  const gid = `mines_${i.user.id}_${Date.now()}`;
  const g   = { grid, revealed: Array(TOTAL).fill(false), bombs, SIZE, safe: 0, userId: i.user.id, active: true, mise };
  games.set(gid, g);

  await i.reply({ embeds: [minesEmbed(g)], components: minesRows(gid, g) });
}

async function handleMines(i, id) {
  const parts  = id.split('_');
  const action = parts[1];

  if (action === 'cashout') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
    if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    const mult = parseFloat((1 + g.safe * 0.4).toFixed(1));
    const gain = g.mise > 0 ? Math.floor(g.mise * mult) : 0;
    if (g.mise > 0) winBet(i.user.id, gain);
    g.active   = false;
    games.delete(gid);
    return i.update({
      embeds: [new EmbedBuilder()
        .setTitle('💰 Cash Out !')
        .setDescription(`Tu encaisses avec **×${mult}** !\n${g.safe} cases sûres trouvées.${g.mise > 0 ? `\n\n🎉 **+${gain} 🪙** !` : ''}`)
        .setColor(0x57F287)],
      components: []
    });
  }

  if (action === 'click') {
    const idx = parseInt(parts[parts.length - 1]);
    const gid = parts.slice(2, parts.length - 1).join('_');
    const g   = games.get(gid);
    if (!g || !g.active) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
    if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

    g.revealed[idx] = true;

    if (g.grid[idx] === 'bomb') {
      g.active  = false;
      g.revealed = g.revealed.map(() => true);
      games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder()
          .setTitle('💥 BOOM !')
          .setDescription(`Tu as touché une bombe !\n${g.safe} cases sûres trouvées.${g.mise > 0 ? `\n\n💸 **-${g.mise} 🪙**` : ''}`)
          .setColor(0xED4245)],
        components: minesRows(gid, g)
      });
    }

    g.safe++;
    if (g.safe >= g.SIZE * g.SIZE - g.bombs) {
      const mult = parseFloat((1 + g.safe * 0.4).toFixed(1));
      const gain = g.mise > 0 ? Math.floor(g.mise * mult) : 0;
      if (g.mise > 0) winBet(i.user.id, gain);
      g.active  = false;
      g.revealed = g.revealed.map(() => true);
      games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder()
          .setTitle('🏆 Parfait !')
          .setDescription(`Toutes les cases sûres ! **×${mult}**${g.mise > 0 ? `\n\n🎉 **+${gain} 🪙** !` : ''}`)
          .setColor(0x57F287)],
        components: minesRows(gid, g)
      });
    }

    return i.update({ embeds: [minesEmbed(g)], components: minesRows(gid, g) });
  }
}

// SLOT
function spinSlot() {
  const r   = Array.from({ length: 3 }, () => SLOT_SYMS[Math.floor(Math.random() * SLOT_SYMS.length)]);
  let mult  = 0, resultText = '';
  if (r[0] === r[1] && r[1] === r[2]) {
    mult       = SLOT_MULTI[r[0]] || 3;
    resultText = `🎊 **TRIPLE ${r[0]}** ! Multiplicateur **×${mult}** !`;
  } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) {
    mult       = 1.5;
    resultText = `✨ Paire ! **×1.5**`;
  } else {
    resultText = '😬 Pas de chance cette fois !';
  }
  return { r, display: r.join('  |  '), resultText, mult };
}

function slotEmbed({ r, display, resultText, mult }, mise = 0) {
  const gain = mise > 0 && mult > 0 ? Math.floor(mise * mult) : 0;
  let desc   = `\`\`\`\n[ ${display} ]\n\`\`\`\n\n${resultText}`;
  if (mise > 0) desc += mult > 0 ? `\n\n🎉 **+${gain} 🪙** !` : `\n\n💸 **-${mise} 🪙**`;
  return new EmbedBuilder()
    .setTitle('🎰 Machine à sous')
    .setDescription(desc)
    .setColor(r[0] === r[1] && r[1] === r[2] ? 0xFFD700 : mult > 0 ? 0x57F287 : 0x5865F2);
}

async function runSlotAnim(deferFn, editFn) {
  await deferFn();
  for (let f = 0; f < 3; f++) {
    const spins = Array.from({ length: 3 }, () => SLOT_SYMS[Math.floor(Math.random() * SLOT_SYMS.length)]);
    await editFn({ embeds: [new EmbedBuilder()
      .setTitle('🎰 Machine à sous')
      .setDescription(`\`\`\`\n[ ${spins.join('  |  ')} ]\n\`\`\`\n\n🌀 Les rouleaux tournent...`)
      .setColor(0x5865F2)] });
    await sleep(380);
  }
}

async function cmdSlot(i) {
  const mise = i.options.getInteger('mise') || 0;
  if (mise > 0 && !canBet(i.user.id, mise))
    return i.reply({ content: `Pas assez de coins jouables ! Tu as **${getWallet(i.user.id).earned} 🪙**.`, ephemeral: true });
  if (mise > 0) placeBet(i.user.id, mise);

  await runSlotAnim(
    () => i.deferReply(),
    opts => i.editReply(opts)
  );

  const result = spinSlot();
  if (mise > 0 && result.mult > 0) winBet(i.user.id, Math.floor(mise * result.mult));
  const gid = `slot_${i.user.id}_${Date.now()}`;
  games.set(gid, { mise, userId: i.user.id });

  await i.editReply({
    embeds: [slotEmbed(result, mise)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_spin_${gid}`).setLabel('🎰 Rejouer').setStyle(ButtonStyle.Primary)
    )]
  });
}

async function handleSlot(i, id) {
  const parts = id.split('_');
  const gid   = parts.slice(2).join('_');
  const g     = games.get(gid);
  const mise  = g?.mise   || 0;
  const uid   = g?.userId || i.user.id;

  if (mise > 0 && !canBet(uid, mise))
    return i.reply({ content: `Pas assez de coins pour rejouer (mise : ${mise} 🪙).`, ephemeral: true });
  if (mise > 0) placeBet(uid, mise);

  await i.update({ embeds: [new EmbedBuilder().setTitle('🎰 Machine à sous').setDescription('🌀 Les rouleaux tournent...').setColor(0x5865F2)], components: [] });
  for (let f = 0; f < 3; f++) {
    const spins = Array.from({ length: 3 }, () => SLOT_SYMS[Math.floor(Math.random() * SLOT_SYMS.length)]);
    await i.message.edit({ embeds: [new EmbedBuilder()
      .setTitle('🎰 Machine à sous')
      .setDescription(`\`\`\`\n[ ${spins.join('  |  ')} ]\n\`\`\`\n\n🌀 Les rouleaux tournent...`)
      .setColor(0x5865F2)], components: [] }).catch(() => {});
    await sleep(380);
  }

  const result = spinSlot();
  if (mise > 0 && result.mult > 0) winBet(uid, Math.floor(mise * result.mult));
  const newGid = `slot_${uid}_${Date.now()}`;
  games.delete(gid);
  games.set(newGid, { mise, userId: uid });

  await i.message.edit({
    embeds: [slotEmbed(result, mise)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_spin_${newGid}`).setLabel('🎰 Rejouer').setStyle(ButtonStyle.Primary)
    )]
  }).catch(() => {});
}

// RPS
function rpsRow(prefix) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`${prefix}_pierre`).setLabel('🪨 Pierre').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_feuille`).setLabel('📄 Feuille').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`${prefix}_ciseaux`).setLabel('✂️ Ciseaux').setStyle(ButtonStyle.Secondary),
  );
}

async function cmdRPS(i) {
  const opp  = i.options.getUser('adversaire');
  const mise = i.options.getInteger('mise') || 0;
  const gid  = `rps_${i.user.id}_${Date.now()}`;

  if (!opp) {
    if (mise > 0 && !canBet(i.user.id, mise))
      return i.reply({ content: `Pas assez de coins jouables ! Tu as **${getWallet(i.user.id).earned} 🪙**.`, ephemeral: true });
    games.set(gid, { solo: true, p1: i.user.id, mise });
    return i.reply({
      embeds: [new EmbedBuilder()
        .setTitle('🪨📄✂️ Pierre Feuille Ciseaux')
        .setDescription(`${mise > 0 ? `Mise : **${mise} 🪙**\n` : ''}Choisis ta main !`)
        .setColor(0x5865F2)],
      components: [rpsRow(`rps_bot_${gid}`)]
    });
  }

  if (!isWL(opp.id)) return i.reply({ content: `<@${opp.id}> n\'est pas dans la WL.`, ephemeral: true });
  games.set(gid, { solo: false, p1: i.user.id, p2: opp.id, choices: {}, mise: 0 });
  return i.reply({
    embeds: [new EmbedBuilder()
      .setTitle('🪨📄✂️ Pierre Feuille Ciseaux')
      .setDescription(`<@${i.user.id}> défie <@${opp.id}> !\n\n⏳ <@${i.user.id}> en attente...\n⏳ <@${opp.id}> en attente...`)
      .setColor(0x5865F2)],
    components: [rpsRow(`rps_pick_${gid}`)]
  });
}

async function handleRPS(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const choice = parts[parts.length - 1];
  const gid    = parts.slice(2, parts.length - 1).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });

  if (action === 'bot') {
    if (i.user.id !== g.p1) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    if (g.mise > 0) placeBet(i.user.id, g.mise);
    const bot    = ['pierre','feuille','ciseaux'][Math.floor(Math.random() * 3)];
    const isWin  = RPS_WIN[choice] === bot;
    const isDraw = choice === bot;
    if (isWin && g.mise > 0)   winBet(i.user.id, g.mise * 2);
    if (isDraw && g.mise > 0)  winBet(i.user.id, g.mise);
    const res = isDraw
      ? 'Égalité !'
      : isWin
        ? `Tu gagnes !${g.mise > 0 ? ` +${g.mise * 2} 🪙` : ''}`
        : `Le bot gagne !${g.mise > 0 ? ` -${g.mise} 🪙` : ''}`;
    games.delete(gid);
    return i.update({
      embeds: [new EmbedBuilder()
        .setTitle('🪨📄✂️ Pierre Feuille Ciseaux')
        .setDescription(`Toi : ${RPS_EMOJI[choice]}  vs  Bot : ${RPS_EMOJI[bot]}\n\n**${res}**`)
        .setColor(isWin ? 0x57F287 : isDraw ? 0xFEE75C : 0xED4245)],
      components: []
    });
  }

  if (action === 'pick') {
    if (i.user.id !== g.p1 && i.user.id !== g.p2)
      return i.reply({ content: 'T\'es pas dans cette partie.', ephemeral: true });
    if (g.choices[i.user.id]) return i.reply({ content: 'T\'as déjà choisi !', ephemeral: true });
    g.choices[i.user.id] = choice;
    await i.reply({ content: `Tu as choisi ${RPS_EMOJI[choice]} 🤫`, ephemeral: true });

    if (g.choices[g.p1] && g.choices[g.p2]) {
      const c1 = g.choices[g.p1], c2 = g.choices[g.p2];
      const isP1Win = RPS_WIN[c1] === c2;
      const isDraw  = c1 === c2;
      const res = isDraw ? 'Égalité !' : isP1Win ? `<@${g.p1}> gagne !` : `<@${g.p2}> gagne !`;
      games.delete(gid);
      await i.message.edit({
        embeds: [new EmbedBuilder()
          .setTitle('🪨📄✂️ Pierre Feuille Ciseaux')
          .setDescription(`<@${g.p1}> : ${RPS_EMOJI[c1]}  vs  <@${g.p2}> : ${RPS_EMOJI[c2]}\n\n**${res}**`)
          .setColor(isDraw ? 0xFEE75C : 0x57F287)],
        components: []
      });
    } else {
      const waitingFor = g.choices[g.p1] ? g.p2 : g.p1;
      await i.message.edit({
        embeds: [new EmbedBuilder()
          .setTitle('🪨📄✂️ Pierre Feuille Ciseaux')
          .setDescription(
            `<@${g.p1}> défie <@${g.p2}> !\n\n` +
            `${g.choices[g.p1] ? `✅ <@${g.p1}> a choisi` : `⏳ <@${g.p1}> en attente...`}\n` +
            `${g.choices[g.p2] ? `✅ <@${g.p2}> a choisi` : `⏳ <@${g.p2}> en attente...`}`
          )
          .setColor(0x5865F2)],
        components: i.message.components
      });
    }
  }
}

// ACTION OU VERITE
const VERITES = [
  'C\'est quoi ton plus gros mensonge ?','T\'as déjà volé quelque chose ?',
  'C\'est quoi ton pire souvenir ?','T\'as un secret que personne sait ?',
  'C\'est quoi ta plus grande peur ?','T\'as déjà trahi un ami ?',
  'La chose la plus bizarre que t\'as faite ?','T\'as pleuré devant quelqu\'un récemment ?',
  'Ton plus grand regret ?','Tu ferais quoi avec 1 million demain ?',
  'T\'as déjà espionné le téléphone de quelqu\'un ?','Ta pire phase de ta vie ?',
];
const ACTIONS = [
  'Fais 20 pompes.','Envoie un message bizarre à la dernière personne dans tes contacts.',
  'Imite quelqu\'un du groupe.','Chante 10 secondes d\'une chanson au hasard.',
  'Dis quelque chose de gênant sur toi.','Fais un dessin au hasard et envoie-le.',
  'Écris un poème de 4 lignes maintenant.','Fais une blague nulle.',
  'Mets ton plus vieux mème en photo de profil pendant 10 min.',
  'Fais une imitation vocale d\'un personnage connu.','Envoie un mème au hasard dans le chat.',
  'Décris ta journée comme si c\'était un film d\'action.',
];

async function cmdDefi(i) {
  const target = i.options.getUser('user');
  if (!isWL(target.id)) return i.reply({ content: `<@${target.id}> n\'est pas dans la WL.`, ephemeral: true });
  await i.reply({
    content: `<@${target.id}>, <@${i.user.id}> te défie ! Qu\'est-ce que tu choisis ?`,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`defi_v_${target.id}`).setLabel('🔍 Vérité').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`defi_a_${target.id}`).setLabel('💪 Action').setStyle(ButtonStyle.Danger),
    )]
  });
}

async function handleDefi(i, id) {
  const parts    = id.split('_');
  const type     = parts[1];
  const targetId = parts[2];
  if (i.user.id !== targetId) return i.reply({ content: 'C\'est pas pour toi ce défi.', ephemeral: true });
  const list  = type === 'v' ? VERITES : ACTIONS;
  const choix = list[Math.floor(Math.random() * list.length)];
  await i.update({
    embeds: [new EmbedBuilder()
      .setTitle(type === 'v' ? '🔍 Vérité' : '💪 Action')
      .setDescription(choix)
      .setColor(type === 'v' ? 0x5865F2 : 0xED4245)],
    content: null, components: []
  });
}

// PENDU
const MOTS = [
  'banane','soleil','montagne','chocolat','musique','ordinateur','galaxie',
  'vampire','licorne','diamant','tempête','pyramide','dragon','cactus',
  'fantôme','lézard','éclair','bonbon','baleine','fusée','trampoline',
  'skateboard','framboise','avalanche','guépard',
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
  await i.reply({ embeds: [penduEmbed(games.get(gid))], components: penduRows(gid, games.get(gid)) });
}

function penduEmbed(g) {
  const affiche = g.mot.split('').map(c => g.found.has(c) ? `**${c.toUpperCase()}**` : '\\_').join(' ');
  const lettres = g.found.size > 0 ? `Lettres essayées : ${[...g.found].join(', ')}` : '';
  const fini    = g.mot.split('').every(c => g.found.has(c));
  const mort    = g.tries >= 6;
  return new EmbedBuilder()
    .setTitle('🪦 Pendu')
    .setDescription(
      `${PENDU_ART[g.tries]}\n${affiche}\n\nErreurs : **${g.tries}/6**\n${lettres}` +
      (fini ? '\n\n🎉 Bravo, tu as trouvé !' : mort ? `\n\n💀 Perdu ! Le mot était : **${g.mot}**` : '')
    )
    .setColor(g.tries >= 6 ? 0xED4245 : fini ? 0x57F287 : 0x5865F2);
}

function penduRows(gid, g) {
  const fini = g.mot.split('').every(c => g.found.has(c));
  if (g.tries >= 6 || fini) return [];
  const alpha = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !g.found.has(c));
  const rows  = [];
  for (let r = 0; r < 4 && r * 6 < alpha.length; r++) {
    const row = new ActionRowBuilder();
    for (const l of alpha.slice(r * 6, r * 6 + 6))
      row.addComponents(new ButtonBuilder().setCustomId(`pendu_l_${gid}_${l}`).setLabel(l.toUpperCase()).setStyle(ButtonStyle.Secondary));
    rows.push(row);
  }
  return rows.slice(0, 4);
}

async function handlePendu(i, id) {
  const parts  = id.split('_');
  const lettre = parts[parts.length - 1];
  const gid    = parts.slice(2, parts.length - 1).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
  g.found.add(lettre);
  if (!g.mot.includes(lettre)) g.tries++;
  const fini = g.mot.split('').every(c => g.found.has(c));
  if (fini || g.tries >= 6) games.delete(gid);
  return i.update({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

// TIC TAC TOE
function checkTTT(board) {
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a,b,c] of wins)
    if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a];
  if (board.every(c => c)) return 'draw';
  return null;
}

async function cmdTicTacToe(i) {
  const opp = i.options.getUser('adversaire');
  if (!isWL(opp.id)) return i.reply({ content: `<@${opp.id}> n\'est pas dans la WL.`, ephemeral: true });
  if (opp.id === i.user.id) return i.reply({ content: 'Tu peux pas jouer contre toi-même.', ephemeral: true });
  const gid = `ttt_${i.user.id}_${Date.now()}`;
  games.set(gid, { board: Array(9).fill(null), turn: i.user.id, p1: i.user.id, p2: opp.id, sym: { [i.user.id]: '❌', [opp.id]: '⭕' } });
  await i.reply({ embeds: [tttEmbed(games.get(gid))], components: tttRows(gid, games.get(gid)) });
}

function tttEmbed(g, result = null) {
  const syms = g.board.map(c => c || '⬜');
  const grid = `${syms[0]} ${syms[1]} ${syms[2]}\n${syms[3]} ${syms[4]} ${syms[5]}\n${syms[6]} ${syms[7]} ${syms[8]}`;
  let desc   = grid + '\n\n';
  if (result === 'draw') desc += 'Égalité !';
  else if (result)       desc += `<@${result}> gagne ! 🎉`;
  else                   desc += `Tour de <@${g.turn}> (${g.sym[g.turn]})`;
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
  const parts  = id.split('_');
  const idx    = parseInt(parts[parts.length - 1]);
  const gid    = parts.slice(2, parts.length - 1).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (i.user.id !== g.turn) return i.reply({ content: 'C\'est pas ton tour.', ephemeral: true });
  if (g.board[idx]) return i.reply({ content: 'Case déjà prise.', ephemeral: true });
  g.board[idx]   = g.sym[i.user.id];
  const winner   = checkTTT(g.board);
  if (winner) {
    games.delete(gid);
    const winnerId = winner === 'draw' ? null : Object.entries(g.sym).find(([, v]) => v === winner)?.[0];
    return i.update({ embeds: [tttEmbed(g, winnerId || 'draw')], components: tttRows(gid, g, true) });
  }
  g.turn = g.turn === g.p1 ? g.p2 : g.p1;
  return i.update({ embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

// MEMORY
const MEM_EMOJIS = ['🍕','🎸','🚀','🦊','🌈','💡','🎩','🐉'];

async function cmdMemory(i) {
  const pairs = [...MEM_EMOJIS, ...MEM_EMOJIS].sort(() => Math.random() - 0.5);
  const gid   = `mem_${i.user.id}_${Date.now()}`;
  games.set(gid, {
    pairs,
    revealed: Array(16).fill(false),
    matched:  Array(16).fill(false),
    flipped:  [],
    moves:    0,
    userId:   i.user.id,
    locked:   false,
  });
  await i.reply({ embeds: [memEmbed(games.get(gid))], components: memRows(gid, games.get(gid)) });
}

function memEmbed(g) {
  const done = g.matched.every(Boolean);
  return new EmbedBuilder()
    .setTitle('🃏 Memory')
    .setDescription(`Coups joués : **${g.moves}**${done ? '\n\n🎉 Toutes les paires trouvées !' : '\nRetourne deux cartes pour trouver une paire.'}`)
    .setColor(done ? 0x57F287 : 0x5865F2);
}

function memRows(gid, g) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 4; c++) {
      const idx  = r * 4 + c;
      const show = g.revealed[idx] || g.matched[idx];
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`mem_flip_${gid}_${idx}`)
          .setLabel(show ? g.pairs[idx] : '❓')
          .setStyle(g.matched[idx] ? ButtonStyle.Success : show ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(g.matched[idx] || g.locked || g.flipped.includes(idx))
      );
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
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
  if (g.locked) return i.reply({ content: 'Attends un peu !', ephemeral: true });
  if (g.flipped.includes(idx) || g.matched[idx]) return i.reply({ content: 'Carte déjà retournée.', ephemeral: true });

  g.flipped.push(idx);
  g.revealed[idx] = true;

  if (g.flipped.length === 2) {
    g.moves++;
    const [a, b] = g.flipped;
    if (g.pairs[a] === g.pairs[b]) {
      // Paire trouvée
      g.matched[a] = g.matched[b] = true;
      g.flipped    = [];
      const done   = g.matched.every(Boolean);
      if (done) {
        games.delete(gid);
        return i.update({
          embeds: [new EmbedBuilder()
            .setTitle('🎉 Bravo !')
            .setDescription(`Toutes les paires trouvées en **${g.moves} coups** !`)
            .setColor(0x57F287)],
          components: []
        });
      }
      return i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
    } else {
      // Pas de paire : montrer les 2 cartes puis les cacher après 1.5s
      g.locked = true;
      await i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
      setTimeout(async () => {
        if (!games.has(gid)) return;
        g.revealed[a] = g.revealed[b] = false;
        g.flipped      = [];
        g.locked       = false;
        try {
          await i.message.edit({ embeds: [memEmbed(g)], components: memRows(gid, g) });
        } catch {}
      }, 1500);
      return;
    }
  }

  return i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
}

// SHIFUMI TOURNAMENT
async function cmdShifumiTournament(i) {
  const players = [i.user, i.options.getUser('j2'), i.options.getUser('j3'), i.options.getUser('j4')].filter(Boolean);
  if (players.some(p => !isWL(p.id))) return i.reply({ content: 'Tous les joueurs doivent être dans la WL.', ephemeral: true });
  if (players.length < 2) return i.reply({ content: 'Il faut au moins 2 joueurs.', ephemeral: true });
  const gid  = `sft_${i.user.id}_${Date.now()}`;
  const game = { players: players.map(p => ({ id: p.id, name: p.username })), choices: {}, round: 1, matches: buildBracket(players) };
  games.set(gid, game);
  await i.reply({ embeds: [sftEmbed(game)], components: sftRows(gid, game) });
}

function buildBracket(players) {
  const matches = [];
  for (let k = 0; k < Math.floor(players.length / 2); k++)
    matches.push({ p1: players[k * 2].id, p2: players[k * 2 + 1].id, winner: null });
  return matches;
}

function sftEmbed(g) {
  const lines = g.matches.map((m, idx) => {
    const c1    = g.choices[`${idx}_${m.p1}`];
    const c2    = g.choices[`${idx}_${m.p2}`];
    const name1 = g.players.find(p => p.id === m.p1)?.name || `<@${m.p1}>`;
    const name2 = g.players.find(p => p.id === m.p2)?.name || `<@${m.p2}>`;
    if (m.winner) {
      const w = g.players.find(p => p.id === m.winner)?.name || `<@${m.winner}>`;
      return [
        `**Match ${idx + 1}**`,
        `• ${name1} : ${c1 ? RPS_EMOJI[c1] : '❓'}`,
        `• ${name2} : ${c2 ? RPS_EMOJI[c2] : '❓'}`,
        `🏆 **${w} gagne !**`,
      ].join('\n');
    }
    return [
      `**Match ${idx + 1}**`,
      `• ${name1} : ${c1 ? '✅ A choisi' : '⏳ En attente...'}`,
      `• ${name2} : ${c2 ? '✅ A choisi' : '⏳ En attente...'}`,
    ].join('\n');
  }).join('\n\n');

  const allDone  = g.matches.every(m => m.winner);
  const champion = allDone ? g.players.find(p => p.id === g.matches[g.matches.length - 1].winner)?.name : null;

  return new EmbedBuilder()
    .setTitle('🏆 Tournoi Shifumi')
    .setDescription(`Round **${g.round}**\n\n${lines}${champion ? `\n\n🏆 **Champion : ${champion} !**` : ''}`)
    .setColor(allDone ? 0xFFD700 : 0x5865F2);
}

function sftRows(gid, g) {
  const rows = [];
  g.matches.forEach((m, idx) => {
    if (m.winner) return;
    [m.p1, m.p2].forEach(pid => {
      if (g.choices[`${idx}_${pid}`]) return;
      const name = g.players.find(p => p.id === pid)?.name || pid;
      rows.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`sft_pick_${gid}_${idx}_${pid}_pierre`).setLabel(`${name} : 🪨`).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`sft_pick_${gid}_${idx}_${pid}_feuille`).setLabel(`${name} : 📄`).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`sft_pick_${gid}_${idx}_${pid}_ciseaux`).setLabel(`${name} : ✂️`).setStyle(ButtonStyle.Secondary),
      ));
    });
  });
  return rows.slice(0, 5);
}

async function handleShifumi(i, id) {
  const parts    = id.split('_');
  const choice   = parts[parts.length - 1];
  const pid      = parts[parts.length - 2];
  const matchIdx = parseInt(parts[parts.length - 3]);
  const gid      = parts.slice(2, parts.length - 3).join('_');
  const g        = games.get(gid);
  if (!g) return i.update({ content: 'Tournoi expiré.', embeds: [], components: [] });
  if (i.user.id !== pid) return i.reply({ content: 'C\'est pas ton choix.', ephemeral: true });
  if (g.choices[`${matchIdx}_${pid}`]) return i.reply({ content: 'T\'as déjà choisi.', ephemeral: true });

  g.choices[`${matchIdx}_${pid}`] = choice;
  await i.reply({ content: `Tu as choisi ${RPS_EMOJI[choice]} 🤫`, ephemeral: true });

  const m  = g.matches[matchIdx];
  const c1 = g.choices[`${matchIdx}_${m.p1}`];
  const c2 = g.choices[`${matchIdx}_${m.p2}`];

  if (c1 && c2) {
    if (c1 === c2) {
      delete g.choices[`${matchIdx}_${m.p1}`];
      delete g.choices[`${matchIdx}_${m.p2}`];
    } else {
      m.winner = RPS_WIN[c1] === c2 ? m.p1 : m.p2;
    }
    if (g.matches.every(m => m.winner)) {
      const winners = g.matches.map(m => ({ id: m.winner, name: g.players.find(p => p.id === m.winner)?.name }));
      if (winners.length >= 2) {
        g.round++;
        g.matches = buildBracket(winners);
        g.choices = {};
        g.players = winners;
      } else {
        games.delete(gid);
      }
    }
  }

  await i.message.edit({ embeds: [sftEmbed(g)], components: sftRows(gid, g) });
}

// UNO
const UNO_COLORS = ['🔴','🔵','🟢','🟡'];
const UNO_VALS   = ['0','1','2','3','4','5','6','7','8','9','Passe','Reverse','+2'];

function newUnoDeck() {
  const deck = [];
  for (const c of UNO_COLORS)
    for (const v of UNO_VALS) {
      deck.push({ c, v, wild: false });
      if (v !== '0') deck.push({ c, v, wild: false });
    }
  for (let k = 0; k < 4; k++) {
    deck.push({ c: '⚫', v: 'Joker',   wild: true });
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
  const list = g.players.map((p, i) => `${i === 0 ? '👑' : '•'} <@${p}>`).join('\n');
  return new EmbedBuilder()
    .setTitle('🃏 UNO — Lobby')
    .setDescription(`Joueurs (${g.players.length}/6) :\n${list}\n\nSeul Mirage peut lancer la partie.`)
    .setColor(0x5865F2);
}

function unoGameEmbed(g) {
  const top    = g.discard[g.discard.length - 1];
  const lines  = g.players.map((pid, idx) => {
    const count = g.hands[pid]?.length || 0;
    const arrow = idx === g.turn ? '▶' : '  ';
    return `${arrow} <@${pid}> : ${count} carte${count > 1 ? 's' : ''}${count === 1 ? ' (**UNO !**)' : ''}`;
  }).join('\n');
  return new EmbedBuilder()
    .setTitle('🃏 UNO en cours')
    .setDescription(
      `**Carte du dessus :** ${unoCardStr(top)}\n**Sens :** ${g.direction === 1 ? '→' : '←'}\n\n${lines}\n\n` +
      `C'est le tour de <@${g.players[g.turn]}> !`
    )
    .setColor(0xFEE75C);
}

function unoHandButtons(gid, g) {
  const pid      = g.players[g.turn];
  const hand     = g.hands[pid] || [];
  const top      = g.discard[g.discard.length - 1];
  const playable = hand.filter(c => unoCanPlay(c, top));
  const rows     = [];
  const chunks   = [];
  for (let k = 0; k < Math.min(playable.length, 20); k += 5) chunks.push(playable.slice(k, k + 5));
  chunks.forEach((chunk, ri) => {
    if (ri >= 4) return;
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
  const parts  = id.split('_');
  const action = parts[1];

  if (action === 'join') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply({ content: 'Ce lobby n\'existe plus.', ephemeral: true });
    if (!isWL(i.user.id)) return i.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
    if (g.players.includes(i.user.id)) return i.reply({ content: 'T\'es déjà dans la partie.', ephemeral: true });
    if (g.players.length >= 6) return i.reply({ content: 'Partie pleine (6 joueurs max).', ephemeral: true });
    g.players.push(i.user.id);
    return i.update({ embeds: [unoLobbyEmbed(g)], components: i.message.components });
  }

  if (action === 'start') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply({ content: 'Ce lobby n\'existe plus.', ephemeral: true });
    if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut lancer.', ephemeral: true });
    if (g.players.length < 2) return i.reply({ content: 'Il faut au moins 2 joueurs.', ephemeral: true });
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
    if (!g || g.phase !== 'game') return i.reply({ content: 'Partie introuvable.', ephemeral: true });
    if (i.user.id !== g.players[g.turn]) return i.reply({ content: 'C\'est pas ton tour.', ephemeral: true });
    if (g.deck.length === 0) g.deck = newUnoDeck();
    g.hands[i.user.id].push(g.deck.pop());
    unoNextTurn(g);
    return i.update({ embeds: [unoGameEmbed(g)], components: unoHandButtons(gid, g) });
  }

  if (action === 'play') {
    const cardIdx = parseInt(parts[parts.length - 1]);
    const gid     = parts.slice(2, parts.length - 1).join('_');
    const g       = games.get(gid);
    if (!g || g.phase !== 'game') return i.reply({ content: 'Partie introuvable.', ephemeral: true });
    if (i.user.id !== g.players[g.turn]) return i.reply({ content: 'C\'est pas ton tour.', ephemeral: true });
    const pid  = i.user.id;
    const hand = g.hands[pid];
    const card = hand[cardIdx];
    if (!card) return i.reply({ content: 'Carte invalide.', ephemeral: true });
    const top  = g.discard[g.discard.length - 1];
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
  const g   = games.get(gid);
  if (!g || !g.pendingWild) return i.reply({ content: 'Partie introuvable.', ephemeral: true });
  if (i.user.id !== g.pendingWild.pid) return i.reply({ content: 'C\'est pas ton choix.', ephemeral: true });
  const color = i.values[0];
  g.discard[g.discard.length - 1].c = color;
  if (g.pendingWild.card.v === 'Joker+4') {
    const nextIdx  = (g.turn + g.direction + g.players.length) % g.players.length;
    const nextPid  = g.players[nextIdx];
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
  if (g.skipNext) { g.turn = (g.turn + g.direction * 2 + n * 2) % n; delete g.skipNext; }
  else             { g.turn = (g.turn + g.direction + n) % n; }
}

// ROULETTE ANIMEE
function rouletteWin(result, type, choixNum) {
  if (type === 'rouge')  return RED_NUMS.has(result);
  if (type === 'noir')   return !RED_NUMS.has(result) && result !== 0;
  if (type === 'pair')   return result !== 0 && result % 2 === 0;
  if (type === 'impair') return result !== 0 && result % 2 !== 0;
  if (type === 'numero') return result === choixNum;
  return false;
}

async function cmdRoulette(i) {
  const type     = i.options.getString('type');
  const mise     = i.options.getInteger('mise')   || 0;
  const choixNum = i.options.getInteger('numero');

  if (type === 'numero' && choixNum === null)
    return i.reply({ content: 'Précise un numéro (0-36) avec l\'option `numero`.', ephemeral: true });
  if (mise > 0 && !canBet(i.user.id, mise))
    return i.reply({ content: `Pas assez de coins jouables ! Tu as **${getWallet(i.user.id).earned} 🪙**.`, ephemeral: true });
  if (mise > 0) placeBet(i.user.id, mise);

  await i.deferReply();

  const result    = Math.floor(Math.random() * 37);
  const resultPos = WHEEL.indexOf(result);
  const SHOW      = 9;
  const half      = Math.floor(SHOW / 2);

  const makeWheel = (center, isLast = false) => {
    const nums = [];
    for (let k = -half; k <= half; k++) {
      const idx = ((center + k) % 37 + 37) % 37;
      const n   = WHEEL[idx];
      const e   = numEmoji(n);
      if (k === 0 && isLast) nums.push(`**[${e}${n}]**`);
      else if (k === 0)      nums.push(`__${e}__`);
      else                   nums.push(e);
    }
    return nums.join(' ');
  };

  const betLabel = {
    rouge:  '🔴 Rouge',
    noir:   '⚫ Noir',
    pair:   '2️⃣ Pair',
    impair: '1️⃣ Impair',
    numero: `🎯 Numéro ${choixNum}`,
  }[type];

  const betDesc = `Pari : **${betLabel}**${mise > 0 ? ` | Mise : **${mise} 🪙**` : ''}`;

  // Frames d'animation : on approche progressivement du résultat
  const positions = [
    resultPos - 20,
    resultPos - 13,
    resultPos - 8,
    resultPos - 4,
    resultPos - 2,
    resultPos - 1,
    resultPos,
  ];
  const delays = [300, 350, 450, 600, 850, 1100];

  for (let f = 0; f < positions.length; f++) {
    const isLast = f === positions.length - 1;
    const pos    = ((positions[f] % 37) + 37) % 37;
    const wheel  = makeWheel(pos, isLast);

    let desc;
    if (isLast) {
      const isW  = rouletteWin(result, type, choixNum);
      const mult = isW ? (type === 'numero' ? 35 : 1.9) : 0;
      const gain = mise > 0 ? Math.floor(mise * mult) : 0;
      if (mise > 0 && isW) winBet(i.user.id, gain);
      const isEven = result !== 0 && result % 2 === 0;
      desc =
        `${wheel}\n\n` +
        `🎯 **${numEmoji(result)} ${result}** (${numColorName(result)}${result !== 0 ? `, ${isEven ? 'pair' : 'impair'}` : ''})\n\n` +
        `${betDesc}\n\n` +
        (isW
          ? `🎉 **Gagné ! +${gain} 🪙** (×${mult})`
          : `😔 **Perdu !**${mise > 0 ? ` **-${mise} 🪙**` : ''}`);
    } else {
      desc = `${wheel}\n\n🌀 La roue tourne...\n\n${betDesc}`;
    }

    const isW   = isLast && rouletteWin(result, type, choixNum);
    const color = isLast
      ? (isW ? 0x57F287 : 0xED4245)
      : [0x5865F2, 0x5865F2, 0x5865F2, 0x5865F2, 0xFEE75C, 0xFEE75C, 0xFFD700][f];

    await i.editReply({ embeds: [new EmbedBuilder().setTitle('🎡 Roulette').setDescription(desc).setColor(color)] });
    if (!isLast) await sleep(delays[f]);
  }
}

// CRASH
function genCrashPoint() {
  const r = Math.random();
  if (r < 0.1) return 1.0 + Math.random() * 0.4;
  return Math.max(1.0, parseFloat((0.95 / r).toFixed(2)));
}

function crashEmbed(g) {
  const bar   = '█'.repeat(Math.min(Math.floor((g.multiplier - 1) * 4), 20));
  const color = g.multiplier < 2 ? 0x57F287 : g.multiplier < 5 ? 0xFEE75C : 0xED4245;
  return new EmbedBuilder()
    .setTitle('🚀 Crash')
    .setDescription(
      `**×${g.multiplier.toFixed(2)}**\n\n` +
      `\`${bar.padEnd(20, '░')}\`\n\n` +
      (g.mise > 0 ? `Mise : **${g.mise} 🪙** | Gain potentiel : **${Math.floor(g.mise * g.multiplier)} 🪙**\n\n` : '') +
      `🔥 Encaisse avant que ça crash !`
    )
    .setColor(color);
}

async function cmdCrash(i) {
  const mise = i.options.getInteger('mise') || 0;
  if (mise > 0 && !canBet(i.user.id, mise))
    return i.reply({ content: `Pas assez de coins jouables ! Tu as **${getWallet(i.user.id).earned} 🪙**.`, ephemeral: true });
  if (mise > 0) placeBet(i.user.id, mise);

  const crashAt = genCrashPoint();
  const gid     = `crash_${i.user.id}_${Date.now()}`;
  const g       = { multiplier: 1.00, crashAt, mise, userId: i.user.id, cashedOut: false };
  games.set(gid, g);

  await i.reply({
    embeds: [crashEmbed(g)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`crash_cashout_${gid}`).setLabel('💰 Cash Out !').setStyle(ButtonStyle.Success)
    )]
  });
  const msg = await i.fetchReply();

  const interval = setInterval(async () => {
    const game = games.get(gid);
    if (!game || game.cashedOut) { clearInterval(interval); return; }

    game.multiplier = Math.round((game.multiplier + 0.07 + Math.random() * 0.06) * 100) / 100;

    if (game.multiplier >= game.crashAt) {
      clearInterval(interval);
      games.delete(gid);
      await msg.edit({
        embeds: [new EmbedBuilder()
          .setTitle('💥 CRASH !')
          .setDescription(
            `La fusée a crashé à **×${game.crashAt.toFixed(2)}** !\n\n` +
            (game.mise > 0 ? `Tu as perdu **${game.mise} 🪙** !` : 'Dommage, t\'étais trop gourmand !')
          )
          .setColor(0xED4245)],
        components: []
      }).catch(() => {});
      return;
    }

    await msg.edit({
      embeds: [crashEmbed(game)],
      components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`crash_cashout_${gid}`).setLabel('💰 Cash Out !').setStyle(ButtonStyle.Success)
      )]
    }).catch(() => {});
  }, 1300);
}

async function handleCrash(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const gid    = parts.slice(2).join('_');
  const g      = games.get(gid);

  if (action === 'cashout') {
    if (!g || g.cashedOut) return i.reply({ content: 'Trop tard, le jeu est terminé !', ephemeral: true });
    if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    g.cashedOut = true;
    const mult  = g.multiplier;
    const gain  = g.mise > 0 ? Math.floor(g.mise * mult) : 0;
    if (g.mise > 0) winBet(i.user.id, gain);
    games.delete(gid);
    await i.update({
      embeds: [new EmbedBuilder()
        .setTitle('💰 Cash Out !')
        .setDescription(`Tu as cashouté à **×${mult.toFixed(2)}** !${g.mise > 0 ? `\n\n🎉 **+${gain} 🪙** !` : ''}`)
        .setColor(0x57F287)],
      components: []
    });
  }
}

// BACCARAT
function baccaratVal(card) {
  if (['J','Q','K','10'].includes(card[0])) return 0;
  if (card[0] === 'A') return 1;
  return parseInt(card[0]);
}
function baccaratTotal(hand) { return hand.reduce((s, c) => s + baccaratVal(c), 0) % 10; }

async function cmdBaccarat(i) {
  const pari = i.options.getString('pari');
  const mise = i.options.getInteger('mise') || 0;
  if (mise > 0 && !canBet(i.user.id, mise))
    return i.reply({ content: `Pas assez de coins jouables ! Tu as **${getWallet(i.user.id).earned} 🪙**.`, ephemeral: true });
  if (mise > 0) placeBet(i.user.id, mise);

  const deck   = newDeck();
  const player = [deck.pop(), deck.pop()];
  const banker = [deck.pop(), deck.pop()];
  const pt     = baccaratTotal(player);
  const bt     = baccaratTotal(banker);

  let winner;
  if (pt > bt)      winner = 'player';
  else if (bt > pt) winner = 'banker';
  else               winner = 'tie';

  const isW   = pari === winner;
  const mult  = isW ? (winner === 'tie' ? 8 : 1.95) : 0;
  const gain  = mise > 0 ? Math.floor(mise * mult) : 0;
  if (mise > 0 && isW) winBet(i.user.id, gain);

  const labels = { player: '👤 Player', banker: '🏦 Banker', tie: '🤝 Tie' };

  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('🃏 Baccarat')
    .setDescription(
      `**👤 Player :** ${showHand(player)} = **${pt}**\n` +
      `**🏦 Banker :** ${showHand(banker)} = **${bt}**\n\n` +
      `**Résultat :** ${labels[winner]} gagne !\n` +
      `**Ton pari :** ${labels[pari]}\n\n` +
      (isW
        ? `🎉 **Tu gagnes !**${mise > 0 ? ` **+${gain} 🪙** (×${mult})` : ''}`
        : `😔 **Tu perds.**${mise > 0 ? ` **-${mise} 🪙**` : ''}`)
    )
    .setColor(isW ? 0x57F287 : 0xED4245)] });
}

// LOGIN
client.login(process.env.TOKEN);
