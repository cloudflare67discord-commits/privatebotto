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

// ══════════════════════════════════════════════════════════════════════
//  CONFIGURATION
// ══════════════════════════════════════════════════════════════════════

const OWNER_ID = '1348347939474374786';
const whitelist = new Set([OWNER_ID]);

function isWL(id) { return whitelist.has(id); }

// Toutes les parties en cours, clé = gameId
const games = new Map();

// ══════════════════════════════════════════════════════════════════════
//  READY
// ══════════════════════════════════════════════════════════════════════

client.once('ready', () => {
  console.log(`Connecté : ${client.user.tag}`);
  client.user.setActivity('avec Mirage et ses amis', { type: 0 });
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
  if (cmd === 'ping')             return cmdPing(i);
  if (cmd === 'wl')               return cmdWL(i);
  if (cmd === 'mp')               return cmdMP(i);
  if (cmd === 'blackjack')        return cmdBlackjack(i);
  if (cmd === 'mines')            return cmdMines(i);
  if (cmd === 'slot')             return cmdSlot(i);
  if (cmd === 'rps')              return cmdRPS(i);
  if (cmd === 'defi')             return cmdDefi(i);
  if (cmd === 'pile')             return cmdPile(i);
  if (cmd === 'des')              return cmdDes(i);
  if (cmd === '8ball')            return cmd8Ball(i);
  if (cmd === 'pendu')            return cmdPendu(i);
  if (cmd === 'tictactoe')        return cmdTicTacToe(i);
  if (cmd === 'memory')           return cmdMemory(i);
  if (cmd === 'shifumi_tournament') return cmdShifumiTournament(i);
  if (cmd === 'uno')              return cmdUno(i);
}

// ══════════════════════════════════════════════════════════════════════
//  ROUTER BOUTONS
// ══════════════════════════════════════════════════════════════════════

async function handleButton(i) {
  const id = i.customId;
  if (id.startsWith('bj_'))       return handleBJ(i, id);
  if (id.startsWith('mines_'))    return handleMines(i, id);
  if (id.startsWith('slot_'))     return handleSlot(i, id);
  if (id.startsWith('rps_'))      return handleRPS(i, id);
  if (id.startsWith('defi_'))     return handleDefi(i, id);
  if (id.startsWith('pendu_'))    return handlePendu(i, id);
  if (id.startsWith('ttt_'))      return handleTTT(i, id);
  if (id.startsWith('mem_'))      return handleMemory(i, id);
  if (id.startsWith('sft_'))      return handleShifumi(i, id);
  if (id.startsWith('uno_'))      return handleUnoButton(i, id);
}

async function handleSelect(i) {
  const id = i.customId;
  if (id.startsWith('uno_color_')) return handleUnoColorSelect(i, id);
}

// ══════════════════════════════════════════════════════════════════════
//  UTILITAIRES
// ══════════════════════════════════════════════════════════════════════

async function cmdPing(i) {
  await i.reply(`Pong ! Latence : **${Date.now() - i.createdTimestamp}ms** | API : **${client.ws.ping}ms**`);
}

async function cmdWL(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut gérer la WL.', ephemeral: true });
  const sub = i.options.getSubcommand();
  if (sub === 'add') {
    const u = i.options.getUser('user');
    whitelist.add(u.id);
    return i.reply(`**${u.username}** ajouté à la WL.`);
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

// ══════════════════════════════════════════════════════════════════════
//  BLACKJACK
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
  const deck = newDeck();
  const g = { deck, playerHand: [deck.pop(), deck.pop()], dealerHand: [deck.pop(), deck.pop()], finished: false, userId: i.user.id };
  const gid = `bj_${i.user.id}_${Date.now()}`;
  games.set(gid, g);

  if (handTotal(g.playerHand) === 21) {
    g.finished = true;
    games.delete(gid);
    return i.reply({ embeds: [bjEmbed(g, 'Blackjack ! Tu gagnes !')], components: [] });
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
      return i.update({ embeds: [bjEmbed(g, 'Bust ! Tu perds.')], components: [] });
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
  const msg = dt > 21 || pt > dt ? 'Tu gagnes !' : pt === dt ? 'Égalité.' : 'Tu perds.';
  return i.update({ embeds: [bjEmbed(g, msg)], components: [] });
}

// ══════════════════════════════════════════════════════════════════════
//  MINES
// ══════════════════════════════════════════════════════════════════════

async function cmdMines(i) {
  const bombs = i.options.getInteger('bombes') || 5;
  const SIZE = 5, TOTAL = SIZE * SIZE;
  const grid = Array(TOTAL).fill('safe');
  const bset = new Set();
  while (bset.size < bombs) bset.add(Math.floor(Math.random() * TOTAL));
  bset.forEach(idx => grid[idx] = 'bomb');

  const gid = `mines_${i.user.id}_${Date.now()}`;
  games.set(gid, { grid, revealed: Array(TOTAL).fill(false), bombs, SIZE, safe: 0, userId: i.user.id, active: true });

  await i.reply({ embeds: [minesEmbed(games.get(gid))], components: minesRows(gid, games.get(gid)) });
}

function minesEmbed(g) {
  const mult = (1 + g.safe * 0.4).toFixed(1);
  return new EmbedBuilder()
    .setTitle('💣 Mines')
    .setDescription(`**${g.bombs}** bombes cachées sur la grille\n✅ Cases sûres trouvées : **${g.safe}**\nMultiplicateur actuel : **×${mult}**\n\nClique sur une case ou **Cash Out** pour encaisser !`)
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

async function handleMines(i, id) {
  const parts = id.split('_');
  const action = parts[1];

  if (action === 'cashout') {
    const gid = parts.slice(2).join('_');
    const g = games.get(gid);
    if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
    if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    const mult = (1 + g.safe * 0.4).toFixed(1);
    g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);
    return i.update({
      embeds: [new EmbedBuilder().setTitle('💰 Cash Out').setDescription(`Tu encaisses avec un multiplicateur de **×${mult}** !\n${g.safe} cases sûres trouvées.`).setColor(0x57F287)],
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
        embeds: [new EmbedBuilder().setTitle('💥 BOOM !').setDescription(`Tu as touché une bombe ! Partie terminée.\n${g.safe} cases sûres trouvées.`).setColor(0xED4245)],
        components: minesRows(gid, g)
      });
    }

    g.safe++;
    const totalSafe = g.SIZE * g.SIZE - g.bombs;
    if (g.safe >= totalSafe) {
      const mult = (1 + g.safe * 0.4).toFixed(1);
      g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('🏆 Parfait !').setDescription(`Tu as trouvé toutes les cases sûres ! ×${mult}`).setColor(0x57F287)],
        components: minesRows(gid, g)
      });
    }

    return i.update({ embeds: [minesEmbed(g)], components: minesRows(gid, g) });
  }
}

// ══════════════════════════════════════════════════════════════════════
//  MACHINE À SOUS
// ══════════════════════════════════════════════════════════════════════

const SLOT_SYMS = ['🍒', '🍋', '🍊', '🍇', '⭐', '💎', '7️⃣'];
const SLOT_MULTI = { '💎': 20, '7️⃣': 15, '⭐': 8, '🍇': 5, '🍊': 4, '🍋': 3, '🍒': 2 };

async function cmdSlot(i) {
  const r = Array.from({ length: 3 }, () => SLOT_SYMS[Math.floor(Math.random() * SLOT_SYMS.length)]);
  const display = r.join('  |  ');
  let result = '';

  if (r[0] === r[1] && r[1] === r[2]) {
    result = `**TRIPLE ${r[0]} !** Multiplicateur ×${SLOT_MULTI[r[0]] || 3}`;
  } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) {
    result = 'Paire ! ×1.5';
  } else {
    result = 'Pas de chance cette fois.';
  }

  const gid = `slot_${i.user.id}_${Date.now()}`;
  const embed = new EmbedBuilder()
    .setTitle('🎰 Machine à sous')
    .setDescription(`┌─────────────┐\n│ ${display} │\n└─────────────┘\n\n${result}`)
    .setColor(r[0] === r[1] && r[1] === r[2] ? 0xFFD700 : 0x5865F2);

  await i.reply({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_spin_${gid}`).setLabel('Rejouer').setStyle(ButtonStyle.Primary)
    )]
  });
}

async function handleSlot(i, id) {
  const r = Array.from({ length: 3 }, () => SLOT_SYMS[Math.floor(Math.random() * SLOT_SYMS.length)]);
  const display = r.join('  |  ');
  let result = '';

  if (r[0] === r[1] && r[1] === r[2]) {
    result = `**TRIPLE ${r[0]} !** Multiplicateur ×${SLOT_MULTI[r[0]] || 3}`;
  } else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) {
    result = 'Paire ! ×1.5';
  } else {
    result = 'Pas de chance cette fois.';
  }

  const gid = `slot_${i.user.id}_${Date.now()}`;
  const embed = new EmbedBuilder()
    .setTitle('🎰 Machine à sous')
    .setDescription(`┌─────────────┐\n│ ${display} │\n└─────────────┘\n\n${result}`)
    .setColor(r[0] === r[1] && r[1] === r[2] ? 0xFFD700 : 0x5865F2);

  await i.update({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_spin_${gid}`).setLabel('Rejouer').setStyle(ButtonStyle.Primary)
    )]
  });
}

// ══════════════════════════════════════════════════════════════════════
//  PIERRE FEUILLE CISEAUX
// ══════════════════════════════════════════════════════════════════════

const RPS_EMOJI = { pierre: '🪨', feuille: '📄', ciseaux: '✂️' };
const RPS_WIN = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };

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
    content: `<@${i.user.id}> défie <@${opp.id}> à Pierre Feuille Ciseaux ! À vous deux de choisir.`,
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
//  ACTION OU VÉRITÉ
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
      new ButtonBuilder().setCustomId(`defi_v_${target.id}`).setLabel('🔍 Vérité').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`defi_a_${target.id}`).setLabel('💪 Action').setStyle(ButtonStyle.Danger),
    )]
  });
}

async function handleDefi(i, id) {
  const parts = id.split('_');
  const type = parts[1];
  const targetId = parts[2];
  if (i.user.id !== targetId) return i.reply({ content: 'C\'est pas pour toi ce défi.', ephemeral: true });
  const list = type === 'v' ? VERITES : ACTIONS;
  const choix = list[Math.floor(Math.random() * list.length)];
  await i.update({ content: `**${type === 'v' ? '🔍 Vérité' : '💪 Action'} :** ${choix}`, components: [] });
}

// ══════════════════════════════════════════════════════════════════════
//  PENDU
// ══════════════════════════════════════════════════════════════════════

const MOTS = [
  'banane', 'soleil', 'montagne', 'chocolat', 'musique', 'ordinateur', 'galaxie',
  'vampire', 'licorne', 'diamant', 'tempête', 'pyramide', 'dragon', 'cactus',
  'fantôme', 'lézard', 'éclair', 'bonbon', 'baleine', 'fusée', 'trampoline',
  'skateboard', 'framboise', 'avalanche', 'guépard',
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
  const fini = g.mot.split('').every(c => g.found.has(c));
  const mort = g.tries >= 6;
  return new EmbedBuilder()
    .setTitle('🪦 Pendu')
    .setDescription(`${PENDU_ART[g.tries]}\n${affiche}\n\nErreurs : **${g.tries}/6**\n${lettres}${fini ? '\n\n🎉 Bravo, tu as trouvé !' : mort ? `\n\n💀 Perdu ! Le mot était : **${g.mot}**` : ''}`)
    .setColor(g.tries >= 6 ? 0xED4245 : fini ? 0x57F287 : 0x5865F2);
}

function penduRows(gid, g) {
  const fini = g.mot.split('').every(c => g.found.has(c));
  if (g.tries >= 6 || fini) return [];

  const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !g.found.has(c));
  const rows = [];
  for (let r = 0; r < 4 && r * 6 < alphabet.length; r++) {
    const row = new ActionRowBuilder();
    const slice = alphabet.slice(r * 6, r * 6 + 6);
    for (const l of slice) {
      row.addComponents(new ButtonBuilder().setCustomId(`pendu_l_${gid}_${l}`).setLabel(l.toUpperCase()).setStyle(ButtonStyle.Secondary));
    }
    rows.push(row);
  }
  return rows.slice(0, 4);
}

async function handlePendu(i, id) {
  const parts = id.split('_');
  const lettre = parts[parts.length - 1];
  const gid = parts.slice(2, parts.length - 1).join('_');
  const g = games.get(gid);
  if (!g) return i.update({ content: 'Partie expirée.', embeds: [], components: [] });
  if (g.userId !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

  g.found.add(lettre);
  if (!g.mot.includes(lettre)) g.tries++;

  const fini = g.mot.split('').every(c => g.found.has(c));
  if (fini || g.tries >= 6) games.delete(gid);

  return i.update({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

// ══════════════════════════════════════════════════════════════════════
//  MORPION (TIC-TAC-TOE)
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
//  MEMORY (JEU DE PAIRES)
// ══════════════════════════════════════════════════════════════════════

const MEM_EMOJIS = ['🍕','🎸','🚀','🦊','🌈','💡','🎩','🐉'];

async function cmdMemory(i) {
  const pairs = [...MEM_EMOJIS, ...MEM_EMOJIS].sort(() => Math.random() - 0.5);
  const gid = `mem_${i.user.id}_${Date.now()}`;
  games.set(gid, { pairs, revealed: Array(16).fill(false), matched: Array(16).fill(false), flipped: [], moves: 0, userId: i.user.id });

  await i.reply({ embeds: [memEmbed(games.get(gid))], components: memRows(gid, games.get(gid)) });
}

function memEmbed(g) {
  const done = g.matched.every(Boolean);
  return new EmbedBuilder()
    .setTitle('🃏 Memory — Trouve les paires')
    .setDescription(`Coups joués : **${g.moves}**${done ? '\n\n🎉 Toutes les paires trouvées !' : '\nRetourne deux cartes pour trouver une paire.'}`)
    .setColor(done ? 0x57F287 : 0x5865F2);
}

function memRows(gid, g) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 4; c++) {
      const idx = r * 4 + c;
      const show = g.revealed[idx] || g.matched[idx];
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`mem_flip_${gid}_${idx}`)
          .setLabel(show ? g.pairs[idx] : '❓')
          .setStyle(g.matched[idx] ? ButtonStyle.Success : show ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(g.matched[idx] || g.flipped.includes(idx))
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
  if (g.flipped.includes(idx) || g.matched[idx]) return i.reply({ content: 'Carte déjà retournée.', ephemeral: true });

  g.flipped.push(idx);
  g.revealed[idx] = true;

  if (g.flipped.length === 2) {
    g.moves++;
    const [a, b] = g.flipped;
    if (g.pairs[a] === g.pairs[b]) {
      g.matched[a] = g.matched[b] = true;
    } else {
      // On révèle 1.5s puis on recouvre via le prochain clic (simplification sans setTimeout)
      g.revealed[a] = g.revealed[b] = false;
    }
    g.flipped = [];
  }

  const done = g.matched.every(Boolean);
  if (done) games.delete(gid);

  return i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
}

// ══════════════════════════════════════════════════════════════════════
//  TOURNOI SHIFUMI (bracket)
// ══════════════════════════════════════════════════════════════════════

async function cmdShifumiTournament(i) {
  const players = [i.user, i.options.getUser('j2'), i.options.getUser('j3'), i.options.getUser('j4')].filter(Boolean);
  if (players.some(p => !isWL(p.id))) return i.reply({ content: 'Tous les joueurs doivent être dans la WL.', ephemeral: true });
  if (players.length < 2) return i.reply({ content: 'Il faut au moins 2 joueurs.', ephemeral: true });

  const gid = `sft_${i.user.id}_${Date.now()}`;
  const game = { players: players.map(p => ({ id: p.id, name: p.username })), choices: {}, round: 1, matches: buildBracket(players) };
  games.set(gid, game);

  await i.reply({ embeds: [sftEmbed(game)], components: sftRows(gid, game) });
}

function buildBracket(players) {
  const matches = [];
  for (let k = 0; k < Math.floor(players.length / 2); k++) {
    matches.push({ p1: players[k * 2].id, p2: players[k * 2 + 1].id, winner: null });
  }
  return matches;
}

function sftEmbed(g) {
  const lines = g.matches.map((m, idx) => {
    const c1 = g.choices[`${idx}_${m.p1}`];
    const c2 = g.choices[`${idx}_${m.p2}`];
    const name1 = g.players.find(p => p.id === m.p1)?.name || m.p1;
    const name2 = g.players.find(p => p.id === m.p2)?.name || m.p2;
    const w = m.winner ? g.players.find(p => p.id === m.winner)?.name : '?';
    return `**Match ${idx + 1} :** ${name1} ${c1 ? RPS_EMOJI[c1] : '❓'} vs ${c2 ? RPS_EMOJI[c2] : '❓'} ${name2}${m.winner ? ` → **${w} gagne**` : ''}`;
  }).join('\n');

  const allDone = g.matches.every(m => m.winner);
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
      rows.push(new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`sft_pick_${gid}_${idx}_${pid}_pierre`).setLabel(`<@${pid}> : 🪨`).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`sft_pick_${gid}_${idx}_${pid}_feuille`).setLabel(`<@${pid}> : 📄`).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`sft_pick_${gid}_${idx}_${pid}_ciseaux`).setLabel(`<@${pid}> : ✂️`).setStyle(ButtonStyle.Secondary),
      ));
    });
  });
  return rows.slice(0, 5);
}

async function handleShifumi(i, id) {
  const parts = id.split('_');
  // sft_pick_<gid>_<matchIdx>_<pid>_<choice>
  const choice = parts[parts.length - 1];
  const pid = parts[parts.length - 2];
  const matchIdx = parseInt(parts[parts.length - 3]);
  const gid = parts.slice(2, parts.length - 3).join('_');
  const g = games.get(gid);
  if (!g) return i.update({ content: 'Tournoi expiré.', embeds: [], components: [] });
  if (i.user.id !== pid) return i.reply({ content: 'C\'est pas ton choix.', ephemeral: true });
  if (g.choices[`${matchIdx}_${pid}`]) return i.reply({ content: 'T\'as déjà choisi.', ephemeral: true });

  g.choices[`${matchIdx}_${pid}`] = choice;
  await i.reply({ content: `Tu as choisi ${RPS_EMOJI[choice]} (secret).`, ephemeral: true });

  const m = g.matches[matchIdx];
  const c1 = g.choices[`${matchIdx}_${m.p1}`];
  const c2 = g.choices[`${matchIdx}_${m.p2}`];

  if (c1 && c2) {
    if (c1 === c2) {
      // Égalité : on remet à zéro ce match
      delete g.choices[`${matchIdx}_${m.p1}`];
      delete g.choices[`${matchIdx}_${m.p2}`];
    } else {
      m.winner = RPS_WIN[c1] === c2 ? m.p1 : m.p2;
    }

    if (g.matches.every(m => m.winner)) {
      // Prochaine manche si > 2 gagnants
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

// ══════════════════════════════════════════════════════════════════════
//  UNO MULTIJOUEUR SUR SERVEUR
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

// État lobby UNO : avant le début
// État game UNO : pendant la partie

function unoLobbyEmbed(g) {
  const list = g.players.map((p, i) => `${i === 0 ? '👑' : '•'} <@${p}>`).join('\n');
  return new EmbedBuilder()
    .setTitle('🃏 UNO — Lobby')
    .setDescription(`Joueurs (${g.players.length}/6) :\n${list}\n\nSeul Mirage peut lancer la partie.`)
    .setColor(0x5865F2);
}

function unoGameEmbed(g) {
  const top = g.discard[g.discard.length - 1];
  const currentPlayer = g.players[g.turn];
  const lines = g.players.map((pid, idx) => {
    const count = g.hands[pid]?.length || 0;
    const arrow = idx === g.turn ? '▶' : '  ';
    return `${arrow} <@${pid}> — ${count} carte${count > 1 ? 's' : ''}${count === 1 ? ' (**UNO !**)' : ''}`;
  }).join('\n');

  return new EmbedBuilder()
    .setTitle('🃏 UNO en cours')
    .setDescription(
      `**Carte du dessus :** ${unoCardStr(top)}\n**Sens :** ${g.direction === 1 ? '→' : '←'}\n\n${lines}\n\n` +
      `C'est le tour de <@${currentPlayer}> — Regarde tes boutons ci-dessous !`
    )
    .setColor(0xFEE75C);
}

function unoHandButtons(gid, g) {
  // Affiche les cartes jouables du joueur courant (max 20 boutons = 4 lignes de 5)
  const pid = g.players[g.turn];
  const hand = g.hands[pid] || [];
  const top = g.discard[g.discard.length - 1];
  const playable = hand.filter(c => unoCanPlay(c, top));

  const rows = [];

  // Cartes jouables (jusqu'à 4 lignes de 5)
  const chunks = [];
  for (let k = 0; k < Math.min(playable.length, 20); k += 5) chunks.push(playable.slice(k, k + 5));
  chunks.forEach((chunk, ri) => {
    if (ri >= 4) return;
    const row = new ActionRowBuilder();
    chunk.forEach((card, ci) => {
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

  // Bouton Piocher toujours dispo (si aucune carte jouable ou par choix)
  const drawRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`uno_draw_${gid}`).setLabel('🃏 Piocher').setStyle(ButtonStyle.Secondary)
  );
  if (rows.length < 5) rows.push(drawRow);

  return rows;
}

async function cmdUno(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut lancer un UNO.', ephemeral: true });

  const gid = `uno_${i.user.id}_${Date.now()}`;
  games.set(gid, {
    phase: 'lobby',
    host: i.user.id,
    players: [i.user.id],
    hands: {},
    deck: [],
    discard: [],
    turn: 0,
    direction: 1,
  });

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

  // ─── JOIN ───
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

  // ─── START ───
  if (action === 'start') {
    const gid = parts.slice(2).join('_');
    const g = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply({ content: 'Ce lobby n\'existe plus.', ephemeral: true });
    if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut lancer la partie.', ephemeral: true });
    if (g.players.length < 2) return i.reply({ content: 'Il faut au moins 2 joueurs.', ephemeral: true });

    g.deck = newUnoDeck();
    g.phase = 'game';

    // Distribuer 7 cartes par joueur
    for (const pid of g.players) {
      g.hands[pid] = g.deck.splice(0, 7);
    }

    // Première carte du deck (pas de wild pour commencer)
    let first = g.deck.pop();
    while (first.wild) { g.deck.unshift(first); first = g.deck.pop(); }
    g.discard = [first];
    g.turn = 0;
    g.direction = 1;

    return i.update({
      embeds: [unoGameEmbed(g)],
      components: unoHandButtons(gid, g)
    });
  }

  // ─── DRAW ───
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

  // ─── PLAY ───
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

    // Victoire ?
    if (hand.length === 0) {
      g.discard.push(card);
      games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('🏆 UNO — FIN !').setDescription(`<@${pid}> a joué sa dernière carte et remporte la partie !`).setColor(0x57F287)],
        components: []
      });
    }

    // Carte joker : demander la couleur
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
    // Le joueur suivant pioche 4
    const nextIdx = (g.turn + g.direction + g.players.length) % g.players.length;
    const nextPid = g.players[nextIdx];
    if (g.deck.length < 4) g.deck = [...newUnoDeck(), ...g.deck];
    for (let k = 0; k < 4; k++) g.hands[nextPid].push(g.deck.pop());
    // Passe son tour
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
    // Skip : on avance 2 fois au lieu d'une (géré dans nextTurn en doublant)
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
//  LOGIN
// ══════════════════════════════════════════════════════════════════════

client.login(process.env.TOKEN);
