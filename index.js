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

// ══════════════════════════════════════════════════════════════
//  CONFIG
// ══════════════════════════════════════════════════════════════

const OWNER_ID = '1348347939474374786';
const whitelist = new Set([OWNER_ID]);
function isWL(id) { return whitelist.has(id); }

// ══════════════════════════════════════════════════════════════
//  ECONOMIE
// ══════════════════════════════════════════════════════════════

const economy   = new Map(); // userId -> coins
const cooldowns = new Map(); // userId -> timestamp daily
const inventory = new Map(); // userId -> { nomObjet: quantite }

function getCoins(id) { if (!economy.has(id)) economy.set(id, 500); return economy.get(id); }
function addCoins(id, n) { economy.set(id, Math.max(0, getCoins(id) + n)); }
function hasCoins(id, n) { return getCoins(id) >= n; }

function getInv(id) { if (!inventory.has(id)) inventory.set(id, {}); return inventory.get(id); }
function addItem(id, item) { const inv = getInv(id); inv[item] = (inv[item] || 0) + 1; }
function removeItem(id, item) {
  const inv = getInv(id);
  if (!inv[item]) return false;
  inv[item]--;
  if (inv[item] === 0) delete inv[item];
  return true;
}

const SHOP_ITEMS = [
  { name: 'Rose',          emoji: '🌹', price: 150,  desc: 'Offrir à quelqu\'un pour lui montrer ton amour' },
  { name: 'Couronne',      emoji: '👑', price: 500,  desc: 'Symbole de prestige suprême' },
  { name: 'Bombe',         emoji: '💣', price: 300,  desc: 'Envoyer une explosion symbolique à un ami' },
  { name: 'Diamant',       emoji: '💎', price: 1000, desc: 'L\'objet le plus rare de la boutique' },
  { name: 'Pizza',         emoji: '🍕', price: 80,   desc: 'Pour les soirées gaming' },
  { name: 'Trophée',       emoji: '🏆', price: 750,  desc: 'Pour les vrais champions' },
  { name: 'Coeur',         emoji: '❤️',  price: 200,  desc: 'Un coeur pour un ami' },
  { name: 'Potion',        emoji: '🧪', price: 400,  desc: 'Mystérieuse... on sait pas trop' },
  { name: 'Alien',         emoji: '👽', price: 250,  desc: 'T\'es différent des autres' },
  { name: 'Feu',           emoji: '🔥', price: 120,  desc: 'Pour les moments chauds' },
];

// ══════════════════════════════════════════════════════════════
//  PARTIES EN COURS
// ══════════════════════════════════════════════════════════════

const games = new Map();

// ══════════════════════════════════════════════════════════════
//  READY
// ══════════════════════════════════════════════════════════════

client.once('ready', () => {
  console.log(`Connecte : ${client.user.tag}`);
  client.user.setActivity('avec Mirage et ses amis', { type: 0 });
});

// ══════════════════════════════════════════════════════════════
//  ROUTER PRINCIPAL
// ══════════════════════════════════════════════════════════════

client.on('interactionCreate', async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      if (!isWL(interaction.user.id)) return interaction.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
      await handleCommand(interaction);
    } else if (interaction.isButton()) {
      if (!isWL(interaction.user.id)) return interaction.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
      await handleButton(interaction);
    } else if (interaction.isStringSelectMenu()) {
      if (!isWL(interaction.user.id)) return interaction.reply({ content: 'T\'es pas dans la WL.', ephemeral: true });
      await handleSelect(interaction);
    }
  } catch (err) {
    console.error('Erreur interaction :', err);
    try {
      const msg = { content: 'Une erreur est survenue.', ephemeral: true };
      if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
      else await interaction.reply(msg);
    } catch {}
  }
});

// ══════════════════════════════════════════════════════════════
//  DISPATCH COMMANDES
// ══════════════════════════════════════════════════════════════

async function handleCommand(i) {
  const c = i.commandName;
  if (c === 'wl')           return cmdWL(i);
  if (c === 'mp')           return cmdMP(i);
  if (c === 'solde')        return cmdSolde(i);
  if (c === 'daily')        return cmdDaily(i);
  if (c === 'classement')   return cmdClassement(i);
  if (c === 'shop')         return cmdShop(i);
  if (c === 'inventaire')   return cmdInventaire(i);
  if (c === 'offrir')       return cmdOffrir(i);
  if (c === 'pile-ou-face') return cmdPile(i);
  if (c === 'des')          return cmdDes(i);
  if (c === '8ball')        return cmd8Ball(i);
  if (c === 'defi')         return cmdDefi(i);
  if (c === 'chifoumi')     return cmdChifoumi(i);
  if (c === 'blackjack')    return cmdBlackjack(i);
  if (c === 'slot')         return cmdSlot(i);
  if (c === 'mines')        return cmdMines(i);
  if (c === 'roulette')     return cmdRoulette(i);
  if (c === 'coin')         return cmdCoin(i);
  if (c === 'uno')          return cmdUno(i);
  if (c === 'tictactoe')    return cmdTicTacToe(i);
  if (c === 'pendu')        return cmdPendu(i);
  if (c === 'memory')       return cmdMemory(i);
}

async function handleButton(i) {
  const id = i.customId;
  if (id.startsWith('bj_'))     return handleBJ(i, id);
  if (id.startsWith('mines_'))  return handleMines(i, id);
  if (id.startsWith('rlt_'))    return handleRoulette(i, id);
  if (id.startsWith('cfd_'))    return handleDefi(i, id);
  if (id.startsWith('cff_'))    return handleChifoumi(i, id);
  if (id.startsWith('pendu_'))  return handlePendu(i, id);
  if (id.startsWith('ttt_'))    return handleTTT(i, id);
  if (id.startsWith('mem_'))    return handleMemory(i, id);
  if (id.startsWith('uno_'))    return handleUnoButton(i, id);
  if (id.startsWith('shop_'))   return handleShopBuy(i, id);
}

async function handleSelect(i) {
  const id = i.customId;
  if (id.startsWith('uno_color_')) return handleUnoColor(i, id);
}

// ══════════════════════════════════════════════════════════════
//  UTILITAIRES
// ══════════════════════════════════════════════════════════════

async function cmdWL(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut gerer la WL.', ephemeral: true });
  const sub = i.options.getSubcommand();
  if (sub === 'add') {
    const u = i.options.getUser('user');
    whitelist.add(u.id);
    return i.reply(`**${u.username}** ajoute a la WL.`);
  }
  if (sub === 'remove') {
    const u = i.options.getUser('user');
    if (u.id === OWNER_ID) return i.reply({ content: 'Tu peux pas te retirer.', ephemeral: true });
    whitelist.delete(u.id);
    return i.reply(`**${u.username}** retire de la WL.`);
  }
  if (sub === 'list') {
    const list = [...whitelist].map(id => `<@${id}>`).join('\n') || 'Vide';
    return i.reply({ embeds: [new EmbedBuilder().setTitle('Whitelist').setDescription(list).setColor(0x5865F2)] });
  }
}

async function cmdMP(i) {
  const target = i.options.getUser('user');
  const msg    = i.options.getString('message');
  if (!isWL(target.id)) return i.reply({ content: `**${target.username}** n'est pas dans la WL.`, ephemeral: true });
  try {
    await target.send({ embeds: [new EmbedBuilder().setTitle('Message via le bot').setDescription(msg).setFooter({ text: `De : ${i.user.username}` }).setColor(0x57F287).setTimestamp()] });
    await i.reply({ content: `MP envoye a **${target.username}**.`, ephemeral: true });
  } catch {
    await i.reply({ content: `Impossible de MP **${target.username}** (DMs fermes?).`, ephemeral: true });
  }
}

// ══════════════════════════════════════════════════════════════
//  ECONOMIE COMMANDES
// ══════════════════════════════════════════════════════════════

async function cmdSolde(i) {
  await i.reply({ embeds: [new EmbedBuilder().setTitle('Solde').setDescription(`Tu as **${getCoins(i.user.id)} coins**.`).setColor(0xFFD700)] });
}

async function cmdDaily(i) {
  const now = Date.now(), last = cooldowns.get(i.user.id) || 0;
  const cd = 24 * 3600 * 1000;
  if (now - last < cd) {
    const h = Math.ceil((cd - (now - last)) / 3600000);
    return i.reply({ content: `Reviens dans **${h}h** pour ton daily.`, ephemeral: true });
  }
  const gain = Math.floor(Math.random() * 300) + 200;
  addCoins(i.user.id, gain);
  cooldowns.set(i.user.id, now);
  await i.reply({ embeds: [new EmbedBuilder().setTitle('Daily').setDescription(`Tu recuperes **${gain} coins** ! Solde : **${getCoins(i.user.id)}**`).setColor(0x57F287)] });
}

async function cmdClassement(i) {
  const sorted = [...economy.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (!sorted.length) return i.reply('Personne a encore de coins.');
  const lines = sorted.map(([id, coins], k) => {
    const medal = k === 0 ? '🥇' : k === 1 ? '🥈' : k === 2 ? '🥉' : `${k + 1}.`;
    return `${medal} <@${id}> — **${coins}** coins`;
  }).join('\n');
  await i.reply({ embeds: [new EmbedBuilder().setTitle('Classement').setDescription(lines).setColor(0xFFD700)] });
}

async function cmdShop(i) {
  const lines = SHOP_ITEMS.map(item => `${item.emoji} **${item.name}** — ${item.price} coins\n> ${item.desc}`).join('\n\n');
  const rows = [];
  for (let r = 0; r < Math.ceil(SHOP_ITEMS.length / 5); r++) {
    const row = new ActionRowBuilder();
    SHOP_ITEMS.slice(r * 5, r * 5 + 5).forEach(item => {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`shop_buy_${item.name}`)
          .setLabel(`${item.emoji} ${item.name} (${item.price})`)
          .setStyle(ButtonStyle.Secondary)
      );
    });
    rows.push(row);
  }
  await i.reply({
    embeds: [new EmbedBuilder().setTitle('Boutique').setDescription(lines).setColor(0x5865F2).setFooter({ text: `Ton solde : ${getCoins(i.user.id)} coins` })],
    components: rows.slice(0, 5)
  });
}

async function handleShopBuy(i, id) {
  const itemName = id.replace('shop_buy_', '');
  const item = SHOP_ITEMS.find(x => x.name === itemName);
  if (!item) return i.reply({ content: 'Objet introuvable.', ephemeral: true });
  if (!hasCoins(i.user.id, item.price)) return i.reply({ content: `Pas assez de coins. Il te faut **${item.price}**, t'as **${getCoins(i.user.id)}**.`, ephemeral: true });
  addCoins(i.user.id, -item.price);
  addItem(i.user.id, item.name);
  await i.reply({ content: `Tu as achete ${item.emoji} **${item.name}** pour **${item.price} coins** ! Solde : **${getCoins(i.user.id)}**`, ephemeral: false });
}

async function cmdInventaire(i) {
  const inv = getInv(i.user.id);
  const keys = Object.keys(inv);
  if (!keys.length) return i.reply({ content: 'Ton inventaire est vide.', ephemeral: true });
  const lines = keys.map(name => {
    const shopItem = SHOP_ITEMS.find(x => x.name === name);
    return `${shopItem ? shopItem.emoji : '?'} **${name}** x${inv[name]}`;
  }).join('\n');
  await i.reply({ embeds: [new EmbedBuilder().setTitle('Inventaire').setDescription(lines).setColor(0x5865F2)] });
}

async function cmdOffrir(i) {
  const itemName = i.options.getString('objet');
  const target   = i.options.getUser('user');
  if (!isWL(target.id)) return i.reply({ content: `**${target.username}** n'est pas dans la WL.`, ephemeral: true });
  if (target.id === i.user.id) return i.reply({ content: 'Tu peux pas t\'offrir un cadeau tout seul.', ephemeral: true });

  const found = SHOP_ITEMS.find(x => x.name.toLowerCase() === itemName.toLowerCase());
  if (!found) return i.reply({ content: `Objet "${itemName}" introuvable. Verifie le nom.`, ephemeral: true });

  if (!removeItem(i.user.id, found.name)) return i.reply({ content: `Tu n'as pas de **${found.name}** dans ton inventaire.`, ephemeral: true });

  addItem(target.id, found.name);

  await i.reply(`${found.emoji} **${i.user.username}** offre un **${found.name}** a <@${target.id}> !`);
  try {
    await target.send({ embeds: [new EmbedBuilder().setTitle('Tu as recu un cadeau !').setDescription(`${found.emoji} **${i.user.username}** t'a offert un **${found.name}** !`).setColor(0x57F287)] });
  } catch {}
}

// ══════════════════════════════════════════════════════════════
//  JEUX SIMPLES
// ══════════════════════════════════════════════════════════════

async function cmdPile(i) {
  const r = Math.random() < 0.5;
  await i.reply({ embeds: [new EmbedBuilder().setTitle('Pile ou Face').setDescription(r ? '🪙 **Pile**' : '🎰 **Face**').setColor(r ? 0xFFD700 : 0x5865F2)] });
}

async function cmdDes(i) {
  const n = i.options.getInteger('nombre') ?? 1;
  const f = i.options.getInteger('faces')  ?? 6;
  const res = Array.from({ length: n }, () => Math.floor(Math.random() * f) + 1);
  const total = res.reduce((a, b) => a + b, 0);
  await i.reply({ embeds: [
    new EmbedBuilder()
      .setTitle(`Lancer de ${n} de${n > 1 ? 's' : ''} (${f} faces)`)
      .setDescription(res.map(r => `**${r}**`).join('  +  ') + (n > 1 ? `\n\nTotal : **${total}**` : ''))
      .setColor(0x5865F2)
  ]});
}

async function cmd8Ball(i) {
  const rep = ['Oui.','Non.','Peut-etre.','Clairement.','Aucune idee.','Evidemment.','Pas du tout.','Ca depend.','Dans tes reves.','Fonce.','Oublie ca.','T\'as vraiment pose cette question ?','100% oui.','Nope.','Reconsidere.','Je pense pas.','Sans aucun doute.'];
  await i.reply({ embeds: [new EmbedBuilder().setTitle('Boule magique').setDescription(`"${i.options.getString('question')}"\n\n> ${rep[Math.floor(Math.random() * rep.length)]}`).setColor(0x2D7D46)] });
}

// ══════════════════════════════════════════════════════════════
//  DEFI (Action ou Verite) — reponse via boutons, envoi MP
// ══════════════════════════════════════════════════════════════

const VERITES = [
  'C\'est quoi ton plus gros mensonge ?','T\'as deja vole quelque chose ?',
  'C\'est quoi ton pire souvenir ?','T\'as un secret que personne sait ?',
  'C\'est quoi ta plus grande peur ?','T\'as deja trahi un ami ?',
  'La chose la plus bizarre que t\'as faite ?','T\'as pleure devant quelqu\'un recemment ?',
  'Ton plus grand regret ?','Tu ferais quoi avec 1 million demain ?',
  'T\'as deja espionne le telephone de quelqu\'un ?','Ta pire phase de ta vie ?',
  'Le truc le plus genant que t\'as fait en public ?','T\'as deja menti a tes parents sur quelque chose de gros ?',
];
const ACTIONS = [
  'Fais 20 pompes.','Envoie un message bizarre a la derniere personne dans tes contacts.',
  'Imite quelqu\'un du groupe.','Chante 10 secondes d\'une chanson au hasard.',
  'Dis quelque chose de genants sur toi.','Fais un dessin au hasard et envoie-le.',
  'Ecris un poeme de 4 lignes maintenant.','Fais une blague nulle.',
  'Mets ton plus vieux meme en photo de profil pendant 10 min.',
  'Fais une imitation vocale d\'un personnage connu.','Envoie un meme au hasard dans le chat.',
  'Decris ta journee comme si c\'etait un film d\'action.',
];

async function cmdDefi(i) {
  const target = i.options.getUser('user');
  if (!isWL(target.id)) return i.reply({ content: `**${target.username}** n'est pas dans la WL.`, ephemeral: true });
  if (target.id === i.user.id) return i.reply({ content: 'Tu peux pas te defier toi-meme.', ephemeral: true });

  const gid = `cfd_${i.user.id}_${target.id}_${Date.now()}`;
  games.set(gid, { challenger: i.user.id, target: target.id });

  await i.reply({
    content: `<@${target.id}>, **${i.user.username}** te defie ! Qu'est-ce que tu choisis ?`,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`cfd_v_${gid}`).setLabel('Verite').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`cfd_a_${gid}`).setLabel('Action').setStyle(ButtonStyle.Danger),
    )]
  });
}

async function handleDefi(i, id) {
  const parts = id.split('_');
  const type  = parts[1];
  // reconstruire gid = tout ce qui est apres "cfd_v_" ou "cfd_a_"
  const gid   = parts.slice(2).join('_');
  const g     = games.get(gid);
  if (!g) return i.update({ content: 'Ce defi a expire.', components: [] });
  if (i.user.id !== g.target) return i.reply({ content: 'C\'est pas pour toi ce defi.', ephemeral: true });

  const list  = type === 'v' ? VERITES : ACTIONS;
  const choix = list[Math.floor(Math.random() * list.length)];
  const label = type === 'v' ? 'Verite' : 'Action';

  // Afficher le defi sur le serveur
  await i.update({
    content: `<@${g.target}> a choisi **${label}** :\n> ${choix}\n\n*Tape ta reponse en dessous (bouton Repondre).*`,
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`cfd_rep_${gid}_${type}`).setLabel('Repondre via le bot').setStyle(ButtonStyle.Success)
    )]
  });
}

// Quand la cible clique "Repondre"
// On lui envoie un MP pour qu'elle ecrive sa reponse
// On utilise un collector de DM

client.on('interactionCreate', async interaction => {}); // deja catch plus haut

// Pour le bouton "Repondre" on ouvre un modal... Discord.js v14 permet les modals
// Mais pour rester simple : on envoie un MP au joueur et on attend sa reponse par DM

async function handleDefiRep(i, id) {
  // Gere dans handleButton via "cfd_rep_"
  const parts = id.split('_');
  // cfd_rep_<gid>_<type>
  const type  = parts[parts.length - 1];
  const gid   = parts.slice(3, parts.length - 1).join('_');
  const g     = games.get(gid);
  if (!g) return i.reply({ content: 'Defi expire.', ephemeral: true });
  if (i.user.id !== g.target) return i.reply({ content: 'C\'est pas ton defi.', ephemeral: true });

  await i.reply({ content: 'Je t\'envoie un MP, reponds-y pour envoyer ta reponse !', ephemeral: true });

  let dmChannel;
  try {
    dmChannel = await i.user.createDM();
    await dmChannel.send(`Envoie ta reponse ici (un seul message) pour le defi "${type === 'v' ? 'Verite' : 'Action'}". Tu as 2 minutes.`);
  } catch {
    return i.followUp({ content: 'Impossible de t\'envoyer un MP (DMs fermes?).', ephemeral: true });
  }

  const collector = dmChannel.createMessageCollector({ filter: m => m.author.id === i.user.id, max: 1, time: 120000 });
  collector.on('collect', async msg => {
    const reponse = msg.content;
    // Envoyer la reponse en MP au challenger
    try {
      const challenger = await client.users.fetch(g.challenger);
      await challenger.send({
        embeds: [new EmbedBuilder()
          .setTitle(`Reponse au defi de ${i.user.username}`)
          .setDescription(reponse)
          .setFooter({ text: `Defi : ${type === 'v' ? 'Verite' : 'Action'}` })
          .setColor(0x57F287)
        ]
      });
      await dmChannel.send('Ta reponse a ete envoyee !');
    } catch {
      await dmChannel.send('Impossible d\'envoyer la reponse (DMs fermes?).');
    }
    games.delete(gid);
  });
  collector.on('end', (collected) => {
    if (collected.size === 0) dmChannel.send('Temps ecoule, defi annule.').catch(() => {});
  });
}

// ══════════════════════════════════════════════════════════════
//  CHIFOUMI 1v1
// ══════════════════════════════════════════════════════════════

const CF_EMOJI = { pierre: '🪨', feuille: '📄', ciseaux: '✂️' };
const CF_WIN   = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };

async function cmdChifoumi(i) {
  const opp = i.options.getUser('adversaire');
  const gid = `cff_${i.user.id}_${Date.now()}`;

  if (!opp) {
    games.set(gid, { solo: true, p1: i.user.id });
    return i.reply({ content: 'Choisis ta main !', components: [cfRow(`cff_bot_${gid}`)] });
  }
  if (!isWL(opp.id)) return i.reply({ content: `**${opp.username}** n'est pas dans la WL.`, ephemeral: true });
  if (opp.id === i.user.id) return i.reply({ content: 'Tu peux pas jouer contre toi-meme.', ephemeral: true });

  games.set(gid, { solo: false, p1: i.user.id, p2: opp.id, choices: {} });
  return i.reply({
    content: `<@${i.user.id}> defie <@${opp.id}> ! Choisissez votre main.`,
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

async function handleChifoumi(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const choice = parts[parts.length - 1];
  const gid    = parts.slice(2, parts.length - 1).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: 'Partie expiree.', components: [] });

  if (action === 'bot') {
    if (i.user.id !== g.p1) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    const bot = ['pierre', 'feuille', 'ciseaux'][Math.floor(Math.random() * 3)];
    const res = choice === bot ? 'Egalite !' : CF_WIN[choice] === bot ? 'Tu gagnes !' : 'Le bot gagne !';
    games.delete(gid);
    return i.update({ content: `Toi : ${CF_EMOJI[choice]}  vs  Bot : ${CF_EMOJI[bot]}\n**${res}**`, components: [] });
  }

  if (action === 'pick') {
    if (i.user.id !== g.p1 && i.user.id !== g.p2) return i.reply({ content: 'T\'es pas dans cette partie.', ephemeral: true });
    if (g.choices[i.user.id]) return i.reply({ content: 'T\'as deja choisi.', ephemeral: true });
    g.choices[i.user.id] = choice;
    await i.reply({ content: `Tu as choisi ${CF_EMOJI[choice]} (secret).`, ephemeral: true });

    if (g.choices[g.p1] && g.choices[g.p2]) {
      const c1 = g.choices[g.p1], c2 = g.choices[g.p2];
      const res = c1 === c2 ? 'Egalite !' : CF_WIN[c1] === c2 ? `<@${g.p1}> gagne !` : `<@${g.p2}> gagne !`;
      games.delete(gid);
      await i.message.edit({ content: `<@${g.p1}> : ${CF_EMOJI[c1]}  vs  <@${g.p2}> : ${CF_EMOJI[c2]}\n**${res}**`, components: [] });
    }
  }
}

// ══════════════════════════════════════════════════════════════
//  COIN (Pari pile ou face)
// ══════════════════════════════════════════════════════════════

async function cmdCoin(i) {
  const mise   = i.options.getInteger('mise');
  const choix  = i.options.getString('choix').toLowerCase();
  if (!['pile', 'face'].includes(choix)) return i.reply({ content: 'Ecris "pile" ou "face".', ephemeral: true });
  if (!hasCoins(i.user.id, mise)) return i.reply({ content: `Pas assez de coins (tu as **${getCoins(i.user.id)}**).`, ephemeral: true });

  const result = Math.random() < 0.5 ? 'pile' : 'face';
  const win    = choix === result;
  if (win) addCoins(i.user.id, mise);
  else addCoins(i.user.id, -mise);

  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('Pile ou Face — Pari')
    .setDescription(`Tu joues **${mise} coins** sur **${choix}**.\nResultat : **${result === 'pile' ? '🪙 Pile' : '🎰 Face'}**\n\n${win ? `Tu gagnes **${mise} coins** !` : `Tu perds **${mise} coins**.`} Solde : **${getCoins(i.user.id)}**`)
    .setColor(win ? 0x57F287 : 0xED4245)
  ]});
}

// ══════════════════════════════════════════════════════════════
//  ROULETTE
// ══════════════════════════════════════════════════════════════

const ROULETTE_RED   = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const ROULETTE_BLACK = [2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35];

async function cmdRoulette(i) {
  const mise  = i.options.getInteger('mise');
  const pari  = i.options.getString('pari').toLowerCase().trim();
  if (!hasCoins(i.user.id, mise)) return i.reply({ content: `Pas assez de coins (tu as **${getCoins(i.user.id)}**).`, ephemeral: true });

  const num   = Math.floor(Math.random() * 37); // 0-36
  const color = num === 0 ? 'vert' : ROULETTE_RED.includes(num) ? 'rouge' : 'noir';
  const colorEmoji = { rouge: '🔴', noir: '⚫', vert: '🟢' }[color];

  let win = false, mult = 0, desc = '';

  if (pari === 'rouge' || pari === 'noir' || pari === 'vert') {
    if (pari === 'vert') { win = num === 0; mult = 14; }
    else { win = pari === color; mult = 2; }
  } else {
    const numPari = parseInt(pari);
    if (!isNaN(numPari) && numPari >= 1 && numPari <= 36) {
      win = numPari === num; mult = 36;
    } else {
      return i.reply({ content: 'Pari invalide. Ecris "rouge", "noir", "vert" ou un numero entre 1 et 36.', ephemeral: true });
    }
  }

  if (win) {
    addCoins(i.user.id, mise * mult - mise);
    desc = `Tu gagnes **${mise * mult} coins** ! (x${mult})`;
  } else {
    addCoins(i.user.id, -mise);
    desc = `Tu perds **${mise} coins**.`;
  }

  // Animation visuelle simple avec la roue
  const roue = buildRouletteVisual(num);

  await i.reply({ embeds: [new EmbedBuilder()
    .setTitle('Roulette Casino')
    .setDescription(`${roue}\n\nNumero : **${num}** ${colorEmoji} **${color.toUpperCase()}**\nTon pari : **${pari}** pour **${mise} coins**\n\n${desc}\nSolde : **${getCoins(i.user.id)}**`)
    .setColor(color === 'rouge' ? 0xED4245 : color === 'vert' ? 0x57F287 : 0x2C2F33)
  ]});
}

function buildRouletteVisual(landed) {
  // Affiche une "roue" ASCII simple avec la case tombee mise en evidence
  const numbers = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const idx     = numbers.indexOf(landed);
  const window  = 7; // cases visibles
  const half    = Math.floor(window / 2);
  const slice   = [];
  for (let k = -half; k <= half; k++) {
    const ni = ((idx + k) % numbers.length + numbers.length) % numbers.length;
    slice.push(numbers[ni]);
  }
  const colorOf = n => n === 0 ? '🟢' : ROULETTE_RED.includes(n) ? '🔴' : '⚫';
  const cells = slice.map((n, k) => k === half ? `**[${n}]**` : `${colorOf(n)}${n}`);
  return `\`\`\`\n${cells.join('  ')}\n       ^\`\`\``;
}

// ══════════════════════════════════════════════════════════════
//  BLACKJACK
// ══════════════════════════════════════════════════════════════

function newDeck() {
  const deck = [];
  for (const s of ['♠','♥','♦','♣'])
    for (const v of ['A','2','3','4','5','6','7','8','9','10','J','Q','K'])
      deck.push([v, s]);
  return deck.sort(() => Math.random() - 0.5);
}
function cardVal(c) { return c[0]==='A'?11:['J','Q','K'].includes(c[0])?10:+c[0]; }
function handTot(h) {
  let t = h.reduce((s,c) => s + cardVal(c), 0), a = h.filter(c=>c[0]==='A').length;
  while (t > 21 && a--) t -= 10;
  return t;
}
function showHand(h, hide = false) { return h.map((c,k) => hide&&k===1?'🂠':`${c[0]}${c[1]}`).join(' '); }

function bjEmbed(g, msg='') {
  const pt = handTot(g.ph), dt = g.done ? handTot(g.dh) : '?';
  const color = msg.includes('gagnes') ? 0x57F287 : msg.includes('perds')||msg.includes('Bust') ? 0xED4245 : 0x2D7D46;
  return new EmbedBuilder()
    .setTitle('Blackjack')
    .setDescription(
      `**Croupier :** ${showHand(g.dh, !g.done)} (${dt})\n**Ta main :** ${showHand(g.ph)} (${pt})\n\nMise : **${g.mise} coins**${msg?'\n\n> '+msg:''}\nSolde : **${getCoins(g.uid)}**`
    ).setColor(color);
}

function bjRow(gid, done) {
  if (done) return [];
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`bj_hit_${gid}`).setLabel('Tirer').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`bj_stand_${gid}`).setLabel('Rester').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(`bj_double_${gid}`).setLabel('Doubler').setStyle(ButtonStyle.Danger),
  )];
}

async function cmdBlackjack(i) {
  const mise = i.options.getInteger('mise');
  if (!hasCoins(i.user.id, mise)) return i.reply({ content: `Pas assez de coins (tu as **${getCoins(i.user.id)}**).`, ephemeral: true });

  const deck = newDeck();
  const g = { deck, ph: [deck.pop(), deck.pop()], dh: [deck.pop(), deck.pop()], done: false, uid: i.user.id, mise };
  const gid = `bj_${i.user.id}_${Date.now()}`;
  games.set(gid, g);

  if (handTot(g.ph) === 21) {
    const gain = Math.floor(mise * 1.5);
    addCoins(i.user.id, gain);
    g.done = true; games.delete(gid);
    return i.reply({ embeds: [bjEmbed(g, `Blackjack ! Tu gagnes **${gain} coins** !`)] });
  }
  await i.reply({ embeds: [bjEmbed(g)], components: bjRow(gid, false) });
}

async function handleBJ(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const gid    = parts.slice(2).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: 'Partie expiree.', embeds: [], components: [] });
  if (g.uid !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

  if (action === 'double') {
    if (!hasCoins(i.user.id, g.mise)) return i.reply({ content: 'Pas assez de coins pour doubler.', ephemeral: true });
    addCoins(i.user.id, -g.mise);
    g.mise *= 2;
    g.ph.push(g.deck.pop());
    return finishBJ(i, g, gid);
  }

  if (action === 'hit') {
    g.ph.push(g.deck.pop());
    const t = handTot(g.ph);
    if (t > 21) {
      addCoins(i.user.id, -g.mise); g.done = true; games.delete(gid);
      return i.update({ embeds: [bjEmbed(g, `Bust ! Tu perds **${g.mise} coins**.`)], components: [] });
    }
    if (t === 21) return finishBJ(i, g, gid);
    return i.update({ embeds: [bjEmbed(g)], components: bjRow(gid, false) });
  }

  if (action === 'stand') return finishBJ(i, g, gid);
}

async function finishBJ(i, g, gid) {
  while (handTot(g.dh) < 17) g.dh.push(g.deck.pop());
  g.done = true; games.delete(gid);
  const pt = handTot(g.ph), dt = handTot(g.dh);
  let msg;
  if (dt > 21 || pt > dt) { addCoins(g.uid, g.mise); msg = `Tu gagnes **${g.mise} coins** !`; }
  else if (pt === dt)      { msg = 'Egalite. Mise remboursee.'; }
  else                     { addCoins(g.uid, -g.mise); msg = `Tu perds **${g.mise} coins**.`; }
  return i.update({ embeds: [bjEmbed(g, msg)], components: [] });
}

// ══════════════════════════════════════════════════════════════
//  SLOT MACHINE
// ══════════════════════════════════════════════════════════════

const SLOT_S = ['🍒','🍋','🍊','🍇','⭐','💎','7️⃣'];
const SLOT_M = { '💎':20, '7️⃣':15, '⭐':8, '🍇':5, '🍊':4, '🍋':3, '🍒':2 };

async function cmdSlot(i) {
  const mise = i.options.getInteger('mise');
  if (!hasCoins(i.user.id, mise)) return i.reply({ content: `Pas assez de coins (tu as **${getCoins(i.user.id)}**).`, ephemeral: true });

  const { embed, win, gain } = spinSlot(i.user.id, mise);
  if (win) addCoins(i.user.id, gain - mise);
  else addCoins(i.user.id, -mise);

  const gid = `slot_${i.user.id}_${Date.now()}`;
  await i.reply({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_replay_${mise}_${gid}`).setLabel(`Rejouer (${mise} coins)`).setStyle(ButtonStyle.Primary)
    )]
  });
}

function spinSlot(uid, mise) {
  const r = Array.from({ length: 3 }, () => SLOT_S[Math.floor(Math.random() * SLOT_S.length)]);
  const display = `${r[0]}  |  ${r[1]}  |  ${r[2]}`;
  let result = '', win = false, gain = 0, mult = 0;

  if (r[0]===r[1] && r[1]===r[2]) {
    mult = SLOT_M[r[0]] || 3; gain = mise * mult; win = true;
    result = `TRIPLE ${r[0]} ! x${mult}`;
  } else if (r[0]===r[1] || r[1]===r[2] || r[0]===r[2]) {
    gain = Math.floor(mise * 1.5); win = true;
    result = `Paire ! x1.5`;
  } else {
    result = 'Pas de chance.';
  }

  const embed = new EmbedBuilder()
    .setTitle('Machine a sous')
    .setDescription(`\`\`\`\n${display}\n\`\`\`\n${result}\n\n${win ? `Tu gagnes **${gain} coins** !` : `Tu perds **${mise} coins**.`}\nSolde : **${getCoins(uid)}**`)
    .setColor(r[0]===r[1]&&r[1]===r[2] ? 0xFFD700 : win ? 0x57F287 : 0xED4245);

  return { embed, win, gain };
}

// handleSlot = bouton "Rejouer"
async function handleSlot_replay(i, id) {
  const parts = id.split('_');
  const mise  = parseInt(parts[2]);
  if (!hasCoins(i.user.id, mise)) return i.update({ content: `Pas assez de coins.`, components: [] });

  const { embed, win, gain } = spinSlot(i.user.id, mise);
  if (win) addCoins(i.user.id, gain - mise);
  else addCoins(i.user.id, -mise);

  const gid = `slot_${i.user.id}_${Date.now()}`;
  await i.update({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`slot_replay_${mise}_${gid}`).setLabel(`Rejouer (${mise} coins)`).setStyle(ButtonStyle.Primary)
    )]
  });
}

// ══════════════════════════════════════════════════════════════
//  MINES avec multiplicateur progressif et coins
// ══════════════════════════════════════════════════════════════

async function cmdMines(i) {
  const mise   = i.options.getInteger('mise');
  const nbombs = i.options.getInteger('bombes') ?? 5;
  if (!hasCoins(i.user.id, mise)) return i.reply({ content: `Pas assez de coins (tu as **${getCoins(i.user.id)}**).`, ephemeral: true });
  if (nbombs >= 24) return i.reply({ content: 'Trop de bombes (max 20).', ephemeral: true });

  const SIZE = 5, TOTAL = SIZE * SIZE;
  const grid = Array(TOTAL).fill('safe');
  const bset = new Set();
  while (bset.size < nbombs) bset.add(Math.floor(Math.random() * TOTAL));
  bset.forEach(k => { grid[k] = 'bomb'; });

  const gid = `mines_${i.user.id}_${Date.now()}`;
  const totalSafe = TOTAL - nbombs;
  games.set(gid, { grid, revealed: Array(TOTAL).fill(false), nbombs, SIZE, safe: 0, totalSafe, uid: i.user.id, mise, active: true });

  addCoins(i.user.id, -mise);

  await i.reply({ embeds: [minesEmbed(games.get(gid))], components: minesRows(gid, games.get(gid), false) });
}

function minesMult(g) {
  // Plus il y a peu de bombes, plus le mult monte lentement
  // Formule : 1 + (safe / totalSafe) * (nbombs / 5) * 3
  const ratio = g.safe / Math.max(g.totalSafe, 1);
  return Math.max(1, 1 + ratio * (g.nbombs / 5) * 3);
}

function minesEmbed(g) {
  const mult     = minesMult(g).toFixed(2);
  const potential = Math.floor(g.mise * parseFloat(mult));
  return new EmbedBuilder()
    .setTitle('Mines')
    .setDescription(
      `**${g.nbombs}** bombes cachees | Mise : **${g.mise} coins**\n` +
      `Cases trouvees : **${g.safe}/${g.totalSafe}**\n` +
      `Multiplicateur : **x${mult}**\n` +
      `Gain potentiel : **${potential} coins**\n\n` +
      `Clique pour reveler ou **Cash Out** pour encaisser.`
    )
    .setColor(0xFEE75C);
}

function minesRows(gid, g, done) {
  const rows = [];
  for (let r = 0; r < g.SIZE; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < g.SIZE; c++) {
      const idx = r * g.SIZE + c;
      const rev = g.revealed[idx];
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`mines_click_${gid}_${idx}`)
          .setLabel(rev ? (g.grid[idx]==='bomb' ? '💣' : '✅') : '⬛')
          .setStyle(rev ? (g.grid[idx]==='bomb' ? ButtonStyle.Danger : ButtonStyle.Success) : ButtonStyle.Secondary)
          .setDisabled(rev || done)
      );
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
    if (!g || !g.active) return i.update({ content: 'Partie expiree.', embeds: [], components: [] });
    if (g.uid !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

    const gain = Math.floor(g.mise * minesMult(g));
    addCoins(g.uid, gain);
    g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);

    return i.update({
      embeds: [new EmbedBuilder().setTitle('Cash Out').setDescription(`Tu encaisses **${gain} coins** (x${minesMult(g).toFixed(2)}) !\nSolde : **${getCoins(g.uid)}**`).setColor(0x57F287)],
      components: minesRows(gid, g, true)
    });
  }

  if (action === 'click') {
    const idx = parseInt(parts[parts.length - 1]);
    const gid = parts.slice(2, parts.length - 1).join('_');
    const g   = games.get(gid);
    if (!g || !g.active) return i.update({ content: 'Partie expiree.', embeds: [], components: [] });
    if (g.uid !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
    if (g.revealed[idx]) return i.reply({ content: 'Deja revele.', ephemeral: true });

    g.revealed[idx] = true;

    if (g.grid[idx] === 'bomb') {
      g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('BOOM !').setDescription(`Tu as touche une bombe ! Tu perds ta mise de **${g.mise} coins**.\nSolde : **${getCoins(g.uid)}**`).setColor(0xED4245)],
        components: minesRows(gid, g, true)
      });
    }

    g.safe++;

    if (g.safe >= g.totalSafe) {
      const gain = Math.floor(g.mise * minesMult(g));
      addCoins(g.uid, gain);
      g.active = false; g.revealed = g.revealed.map(() => true); games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('Parfait !').setDescription(`Tu as trouve toutes les cases ! Tu gagnes **${gain} coins** !\nSolde : **${getCoins(g.uid)}**`).setColor(0x57F287)],
        components: minesRows(gid, g, true)
      });
    }

    return i.update({ embeds: [minesEmbed(g)], components: minesRows(gid, g, false) });
  }
}

// ══════════════════════════════════════════════════════════════
//  PENDU
// ══════════════════════════════════════════════════════════════

const PENDU_MOTS = ['banane','soleil','montagne','chocolat','musique','ordinateur','galaxie','vampire','licorne','diamant','tempete','pyramide','dragon','cactus','fantome','lezard','eclair','bonbon','baleine','fusee','trampoline','skateboard','framboise','avalanche','guepard','cascade','cristal','tournesol','enigme','serpent'];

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
  const mot = PENDU_MOTS[Math.floor(Math.random() * PENDU_MOTS.length)];
  const gid = `pendu_${i.user.id}_${Date.now()}`;
  games.set(gid, { mot, tries: 0, found: new Set(), uid: i.user.id });
  const g = games.get(gid);
  await i.reply({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

function penduEmbed(g) {
  const affiche = g.mot.split('').map(c => g.found.has(c) ? `\`${c.toUpperCase()}\`` : '\\_').join(' ');
  const fini    = g.mot.split('').every(c => g.found.has(c));
  const mort    = g.tries >= 6;
  const mauvaises = [...g.found].filter(c => !g.mot.includes(c));
  return new EmbedBuilder()
    .setTitle('Pendu')
    .setDescription(
      `${PENDU_ART[g.tries]}\n\n${affiche}\n\n` +
      `Erreurs : **${g.tries}/6**${mauvaises.length ? `\nLettres ratees : ${mauvaises.join(', ')}` : ''}` +
      (fini ? '\n\nBravo ! Tu as trouve !' : mort ? `\n\nPerdu ! Le mot etait : **${g.mot}**` : '')
    )
    .setColor(mort ? 0xED4245 : fini ? 0x57F287 : 0x5865F2);
}

function penduRows(gid, g) {
  const fini = g.mot.split('').every(c => g.found.has(c));
  if (g.tries >= 6 || fini) return [];
  const alpha = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !g.found.has(c));
  const rows  = [];
  // 4 lignes de 6 lettres max = 24 lettres par page (on garde les 24 premieres disponibles)
  for (let r = 0; r < 4 && r * 6 < alpha.length; r++) {
    const row  = new ActionRowBuilder();
    const slice = alpha.slice(r * 6, r * 6 + 6);
    for (const l of slice) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`pendu_l_${gid}_${l}`)
          .setLabel(l.toUpperCase())
          .setStyle(ButtonStyle.Secondary)
      );
    }
    rows.push(row);
  }
  return rows.slice(0, 4);
}

async function handlePendu(i, id) {
  const parts  = id.split('_');
  const lettre = parts[parts.length - 1];
  const gid    = parts.slice(2, parts.length - 1).join('_');
  const g      = games.get(gid);
  if (!g) return i.update({ content: 'Partie expiree.', embeds: [], components: [] });
  if (g.uid !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });

  g.found.add(lettre);
  if (!g.mot.includes(lettre)) g.tries++;

  const fini = g.mot.split('').every(c => g.found.has(c));
  if (fini || g.tries >= 6) games.delete(gid);

  return i.update({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

// ══════════════════════════════════════════════════════════════
//  MORPION
// ══════════════════════════════════════════════════════════════

function checkTTT(b) {
  for (const [a,c,d] of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]])
    if (b[a] && b[a]===b[c] && b[c]===b[d]) return b[a];
  if (b.every(Boolean)) return 'draw';
  return null;
}

async function cmdTicTacToe(i) {
  const opp = i.options.getUser('adversaire');
  if (!isWL(opp.id)) return i.reply({ content: `**${opp.username}** n'est pas dans la WL.`, ephemeral: true });
  if (opp.id === i.user.id) return i.reply({ content: 'Tu peux pas jouer contre toi-meme.', ephemeral: true });
  const gid = `ttt_${i.user.id}_${Date.now()}`;
  const g   = { board: Array(9).fill(null), turn: i.user.id, p1: i.user.id, p2: opp.id, sym: { [i.user.id]: '❌', [opp.id]: '⭕' } };
  games.set(gid, g);
  await i.reply({ embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

function tttEmbed(g, result=null) {
  const s = g.board.map(c => c || '⬜');
  const grid = `${s[0]} ${s[1]} ${s[2]}\n${s[3]} ${s[4]} ${s[5]}\n${s[6]} ${s[7]} ${s[8]}`;
  let foot = result==='draw' ? 'Egalite !' : result ? `<@${result}> gagne !` : `Tour de <@${g.turn}> (${g.sym[g.turn]})`;
  return new EmbedBuilder().setTitle('Morpion').setDescription(grid+'\n\n'+foot).setColor(result ? 0x57F287 : 0x5865F2);
}

function tttRows(gid, g, done=false) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const idx = r*3+c;
      row.addComponents(new ButtonBuilder()
        .setCustomId(`ttt_play_${gid}_${idx}`)
        .setLabel(g.board[idx]||'⬜')
        .setStyle(g.board[idx]==='❌'?ButtonStyle.Danger:g.board[idx]==='⭕'?ButtonStyle.Success:ButtonStyle.Secondary)
        .setDisabled(!!g.board[idx]||done));
    }
    rows.push(row);
  }
  return rows;
}

async function handleTTT(i, id) {
  const parts = id.split('_');
  const idx   = parseInt(parts[parts.length-1]);
  const gid   = parts.slice(2, parts.length-1).join('_');
  const g     = games.get(gid);
  if (!g) return i.update({ content: 'Partie expiree.', embeds: [], components: [] });
  if (i.user.id !== g.turn) return i.reply({ content: 'C\'est pas ton tour.', ephemeral: true });
  if (g.board[idx]) return i.reply({ content: 'Case deja prise.', ephemeral: true });

  g.board[idx] = g.sym[i.user.id];
  const winner = checkTTT(g.board);
  if (winner) {
    games.delete(gid);
    const wid = winner==='draw' ? null : Object.entries(g.sym).find(([,v])=>v===winner)?.[0];
    return i.update({ embeds: [tttEmbed(g, wid||'draw')], components: tttRows(gid, g, true) });
  }
  g.turn = g.turn===g.p1 ? g.p2 : g.p1;
  return i.update({ embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

// ══════════════════════════════════════════════════════════════
//  MEMORY — fix : on voit les 2 cartes avant de savoir si c'est bon
// ══════════════════════════════════════════════════════════════

const MEM_EMOJIS = ['🍕','🎸','🚀','🦊','🌈','💡','🎩','🐉'];

async function cmdMemory(i) {
  const pairs = [...MEM_EMOJIS, ...MEM_EMOJIS].sort(() => Math.random() - 0.5);
  const gid   = `mem_${i.user.id}_${Date.now()}`;
  games.set(gid, { pairs, matched: Array(16).fill(false), flipped: [], moves: 0, uid: i.user.id, waiting: false });
  await i.reply({ embeds: [memEmbed(games.get(gid))], components: memRows(gid, games.get(gid)) });
}

function memEmbed(g) {
  const done = g.matched.every(Boolean);
  return new EmbedBuilder()
    .setTitle('Memory')
    .setDescription(`Coups : **${g.moves}**\nTrouve les 8 paires d'emojis !${done ? '\n\nToutes les paires trouvees !' : ''}`)
    .setColor(done ? 0x57F287 : 0x5865F2);
}

function memRows(gid, g) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 4; c++) {
      const idx    = r*4+c;
      const isFlip = g.flipped.includes(idx);
      const isMatch= g.matched[idx];
      const show   = isFlip || isMatch;
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`mem_flip_${gid}_${idx}`)
          .setLabel(show ? g.pairs[idx] : '❓')
          .setStyle(isMatch ? ButtonStyle.Success : isFlip ? ButtonStyle.Primary : ButtonStyle.Secondary)
          .setDisabled(isMatch || g.waiting || isFlip)
      );
    }
    rows.push(row);
  }
  return rows;
}

async function handleMemory(i, id) {
  const parts = id.split('_');
  const idx   = parseInt(parts[parts.length-1]);
  const gid   = parts.slice(2, parts.length-1).join('_');
  const g     = games.get(gid);
  if (!g) return i.update({ content: 'Partie expiree.', embeds: [], components: [] });
  if (g.uid !== i.user.id) return i.reply({ content: 'C\'est pas ta partie.', ephemeral: true });
  if (g.waiting) return i.reply({ content: 'Attends un instant...', ephemeral: true });
  if (g.matched[idx] || g.flipped.includes(idx)) return i.reply({ content: 'Carte deja retournee.', ephemeral: true });

  g.flipped.push(idx);

  // On affiche la carte retournee
  await i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });

  if (g.flipped.length === 2) {
    g.moves++;
    const [a, b] = g.flipped;

    if (g.pairs[a] === g.pairs[b]) {
      // Paire trouvee
      g.matched[a] = g.matched[b] = true;
      g.flipped = [];
      const done = g.matched.every(Boolean);
      if (done) games.delete(gid);
      await i.message.edit({ embeds: [memEmbed(g)], components: memRows(gid, g) });
    } else {
      // Pas une paire : on attend 1.5s puis on retourne
      g.waiting = true;
      await i.message.edit({ embeds: [memEmbed(g)], components: memRows(gid, g) });
      setTimeout(async () => {
        g.flipped = [];
        g.waiting = false;
        try { await i.message.edit({ embeds: [memEmbed(g)], components: memRows(gid, g) }); } catch {}
      }, 1500);
    }
  }
}

// ══════════════════════════════════════════════════════════════
//  UNO MULTIJOUEUR SERVEUR
// ══════════════════════════════════════════════════════════════

const UNO_COLORS = ['🔴','🔵','🟢','🟡'];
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
  const list = g.players.map((p, k) => `${k===0?'👑':'•'} <@${p}>`).join('\n');
  return new EmbedBuilder()
    .setTitle('UNO — Lobby')
    .setDescription(`Joueurs (${g.players.length}/6) :\n${list}\n\nSeul Mirage peut lancer la partie.`)
    .setColor(0x5865F2);
}

function unoGameEmbed(g) {
  const top  = g.discard[g.discard.length - 1];
  const lines = g.players.map((pid, k) => {
    const count = g.hands[pid]?.length ?? 0;
    const arrow = k === g.turn ? '▶' : '  ';
    return `${arrow} <@${pid}> — **${count}** carte${count!==1?'s':''}${count===1?' (**UNO !**)':''}`;
  }).join('\n');

  return new EmbedBuilder()
    .setTitle('UNO')
    .setDescription(
      `Carte du dessus : **${unoStr(top)}**\nSens : ${g.direction===1?'→':'←'}\n\n${lines}\n\nC\'est le tour de <@${g.players[g.turn]}>`
    ).setColor(0xFEE75C);
}

function unoHandButtons(gid, g) {
  const pid  = g.players[g.turn];
  const hand = g.hands[pid] || [];
  const top  = g.discard[g.discard.length - 1];
  const playable = hand.filter(c => unoCanPlay(c, top));
  const rows = [];

  for (let r = 0; r < 4 && r*5 < playable.length; r++) {
    const row = new ActionRowBuilder();
    playable.slice(r*5, r*5+5).forEach(card => {
      const rawIdx = hand.indexOf(card);
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`uno_play_${gid}_${rawIdx}`)
          .setLabel(unoStr(card))
          .setStyle(ButtonStyle.Primary)
      );
    });
    rows.push(row);
  }

  if (rows.length < 5) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`uno_draw_${gid}`).setLabel('Piocher').setStyle(ButtonStyle.Secondary)
    ));
  }
  return rows;
}

async function cmdUno(i) {
  if (i.user.id !== OWNER_ID) return i.reply({ content: 'Seul Mirage peut lancer un UNO.', ephemeral: true });

  const gid = `uno_${i.user.id}_${Date.now()}`;
  games.set(gid, { phase: 'lobby', host: i.user.id, players: [i.user.id], hands: {}, deck: [], discard: [], turn: 0, direction: 1 });

  await i.reply({
    embeds: [unoLobbyEmbed(games.get(gid))],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`uno_join_${gid}`).setLabel('Rejoindre').setStyle(ButtonStyle.Success),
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
    if (g.players.includes(i.user.id)) return i.reply({ content: 'T\'es deja dans la partie.', ephemeral: true });
    if (g.players.length >= 6) return i.reply({ content: 'Partie pleine.', ephemeral: true });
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
    g.discard = [first];
    g.turn = 0; g.direction = 1;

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
    const top = g.discard[g.discard.length - 1];
    if (!unoCanPlay(card, top)) return i.reply({ content: `Tu peux pas jouer ${unoStr(card)} sur ${unoStr(top)}.`, ephemeral: true });

    hand.splice(cardIdx, 1);

    if (hand.length === 0) {
      g.discard.push(card); games.delete(gid);
      return i.update({
        embeds: [new EmbedBuilder().setTitle('UNO — FIN !').setDescription(`<@${pid}> a joue sa derniere carte et remporte la partie !`).setColor(0x57F287)],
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

async function handleUnoColor(i, id) {
  const gid = id.replace('uno_color_', '');
  const g   = games.get(gid);
  if (!g || !g.pendingWild) return i.reply({ content: 'Partie introuvable.', ephemeral: true });
  if (i.user.id !== g.pendingWild.pid) return i.reply({ content: 'C\'est pas ton choix.', ephemeral: true });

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
  if (card.v === 'Reverse') {
    g.direction *= -1;
  } else if (card.v === 'Passe') {
    g.skipNext = true;
  } else if (card.v === '+2') {
    const nextIdx = (g.turn + g.direction + n) % n;
    if (g.deck.length < 2) g.deck = [...newUnoDeck(), ...g.deck];
    g.hands[g.players[nextIdx]].push(g.deck.pop(), g.deck.pop());
    g.skipNext = true;
  }
}

function unoNextTurn(g) {
  const n = g.players.length;
  g.turn = (g.turn + g.direction * (g.skipNext ? 2 : 1) + n * 2) % n;
  delete g.skipNext;
}

// ══════════════════════════════════════════════════════════════
//  ROUTER BOUTONS — handleButton complet
// ══════════════════════════════════════════════════════════════

// On override handleButton pour ajouter slot et defi_rep
const _handleButton = handleButton;
async function handleButton(i) {
  const id = i.customId;
  if (id.startsWith('slot_replay_')) return handleSlot_replay(i, id);
  if (id.startsWith('cfd_rep_'))     return handleDefiRep(i, id);
  return _handleButton(i);
}

// ══════════════════════════════════════════════════════════════
//  LOGIN
// ══════════════════════════════════════════════════════════════

client.login(process.env.TOKEN);
