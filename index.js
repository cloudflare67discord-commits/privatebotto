require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
  Client, GatewayIntentBits, Partials, Events, MessageFlags, EmbedBuilder,
  ButtonBuilder, ButtonStyle, ActionRowBuilder, StringSelectMenuBuilder, UserSelectMenuBuilder
} = require('discord.js');

// Seuls Guilds et DirectMessages sont necessaires (pas d'intent privilegie)
const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.DirectMessages],
  partials: [Partials.Channel, Partials.Message],
});

const EPH = MessageFlags.Ephemeral;
const OWNER_ID = '1348347939474374786';
const whitelist = new Set([OWNER_ID]);

// Sauvegarde de la WL dans un fichier (survit aux redemarrages).
// Sauvegarde secondaire : fichier local (et volume Railway si il y en a un) + variable WL_IDS.
const DATA_DIR  = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || __dirname;
const WL_FILE   = path.join(DATA_DIR, 'whitelist.json');

function loadWL() {
  try {
    if (fs.existsSync(WL_FILE)) {
      const data = JSON.parse(fs.readFileSync(WL_FILE, 'utf8'));
      (data.whitelist || []).forEach(id => whitelist.add(String(id)));
    }
  } catch (e) { console.error('Lecture WL impossible :', e.message); }
  // IDs fixes depuis la variable d'environnement (ex : WL_IDS=123,456)
  (process.env.WL_IDS || '').split(',').map(x => x.trim()).filter(Boolean).forEach(id => whitelist.add(id));
  console.log('WL chargee : ' + whitelist.size + ' membre(s), fichier : ' + WL_FILE);
}

function saveWL() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = WL_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ whitelist: [...whitelist] }, null, 2));
    fs.renameSync(tmp, WL_FILE);
  } catch (e) { console.error('Sauvegarde WL impossible :', e.message); }
  saveWLToDiscord();
}

// Sauvegarde principale : un message du bot dans les MP de Mirage (survit meme sans volume Railway).
// Au demarrage, le bot relit ce message pour retrouver la WL. Ne supprime pas ce message !
const WL_TAG = 'WL_DATA:';
let wlMsg = null;
let wlChain = Promise.resolve();
let resolveWL;
const wlReady = new Promise(r => { resolveWL = r; });

async function loadWLFromDiscord() {
  try {
    const botId = client.user.id;
    const owner = await client.users.fetch(OWNER_ID);
    const dm    = await owner.createDM();
    const msgs  = await dm.messages.fetch({ limit: 100 });
    const mine  = [...msgs.values()]
      .filter(m => m.author.id === botId && m.content.includes(WL_TAG))
      .sort((a, b) => b.createdTimestamp - a.createdTimestamp);
    if (mine.length) {
      wlMsg = mine[0];
      const json = wlMsg.content.slice(wlMsg.content.indexOf(WL_TAG) + WL_TAG.length).trim();
      JSON.parse(json).forEach(id => whitelist.add(String(id)));
      for (const old of mine.slice(1)) old.delete().catch(() => {}); // anciennes sauvegardes en double
    }
    console.log('WL relue depuis les MP de Mirage : ' + whitelist.size + ' membre(s) au total');
  } catch (e) {
    console.error('Lecture de la WL dans les MP impossible :', e.message);
  }
}

function saveWLToDiscord() {
  wlChain = wlChain.then(async () => {
    try {
      const content = 'Sauvegarde de la whitelist (ne supprime pas ce message)\n' + WL_TAG + JSON.stringify([...whitelist]);
      if (wlMsg) {
        try { wlMsg = await wlMsg.edit(content); return; } catch { wlMsg = null; }
      }
      const owner = await client.users.fetch(OWNER_ID);
      wlMsg = await owner.send(content);
    } catch (e) {
      console.error('Sauvegarde de la WL dans les MP impossible :', e.message);
    }
  });
}
loadWL();
const isWL = id => whitelist.has(id);

// Parties en cours
const games = new Map();

// Enregistre une partie (avec une date pour le nettoyage automatique)
function setGame(gid, g) { g.t = Date.now(); games.set(gid, g); return g; }
setInterval(() => {
  const cutoff = Date.now() - 3 * 3600 * 1000;
  for (const [k, g] of games) if ((g.t || 0) < cutoff) games.delete(k);
}, 10 * 60 * 1000).unref();

// Evite que le bot s'arrete sur une erreur non geree
process.on('unhandledRejection', err => console.error('Rejection non geree :', err));

// Utilitaires
const sleep = ms => new Promise(r => setTimeout(r, ms));
const eph = content => ({ content, flags: EPH });
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const shuffle = arr => {
  for (let k = arr.length - 1; k > 0; k--) {
    const j = Math.floor(Math.random() * (k + 1));
    [arr[k], arr[j]] = [arr[j], arr[k]];
  }
  return arr;
};
const emb = (title, desc, color = 0x5865F2) =>
  new EmbedBuilder().setTitle(title).setDescription(desc).setColor(color);
const expired = i => i.update({ content: 'Partie expiree.', embeds: [], components: [] });

// Animation : 1ere frame via update, les suivantes via editReply
async function animate(i, embeds, ms = 500) {
  for (let k = 0; k < embeds.length; k++) {
    if (k === 0) await i.update({ embeds: [embeds[k]], components: [] });
    else await i.editReply({ embeds: [embeds[k]], components: [] });
    await sleep(ms);
  }
}

client.once(Events.ClientReady, async () => {
  console.log('Connecte : ' + client.user.tag);
  client.user.setActivity('avec Mirage et ses amis', { type: 0 });
  await loadWLFromDiscord();
  resolveWL();
});

// ROUTER
client.on(Events.InteractionCreate, async interaction => {
  try {
    await wlReady;
    if (interaction.isAutocomplete()) return handleAutocomplete(interaction);
    const known = interaction.isChatInputCommand() || interaction.isButton() ||
                  interaction.isStringSelectMenu() || interaction.isUserSelectMenu();
    if (!known) return;

    // Les non WL ne peuvent rien faire, sauf cliquer sur une partie de UNO
    // (le handler UNO verifie que la personne a bien ete ajoutee a la partie)
    const unoClick = !interaction.isChatInputCommand() && interaction.customId.startsWith('uno_');
    if (!isWL(interaction.user.id) && !unoClick) return interaction.reply(eph('T\'es pas dans la WL.'));

    if (interaction.isChatInputCommand())  return handleCommand(interaction);
    if (interaction.isButton())            return handleButton(interaction);
    if (interaction.isStringSelectMenu())  return handleSelect(interaction);
    if (interaction.isUserSelectMenu())    return handleUserSelect(interaction);
  } catch (err) {
    console.error('Erreur :', err);
    try {
      if (interaction.replied || interaction.deferred) await interaction.followUp(eph('Une erreur est survenue.'));
      else await interaction.reply(eph('Une erreur est survenue.'));
    } catch {}
  }
});

async function handleCommand(i) {
  switch (i.commandName) {
    case 'wl':        return cmdWL(i);
    case 'mp':        return cmdMP(i);
    case 'say':       return cmdSay(i);
    case 'wakeup':    return cmdWakeup(i);
    case '8ball':     return cmd8Ball(i);
    case 'defi':      return cmdDefi(i);
    case 'chifoumi':  return cmdChifoumi(i);
    case 'blackjack': return cmdBlackjack(i);
    case 'slot':      return cmdSlot(i);
    case 'mines':     return cmdMines(i);
    case 'roulette':  return cmdRoulette(i);
    case 'coin':      return cmdCoin(i);
    case 'crash':     return cmdCrash(i);
    case 'diceduel':  return cmdDiceDuel(i);
    case 'uno':       return cmdUno(i);
    case 'tictactoe': return cmdTicTacToe(i);
    case 'pendu':     return cmdPendu(i);
    case 'memory':    return cmdMemory(i);
  }
}

async function handleButton(i) {
  const id = i.customId;
  if (id.startsWith('bj_'))    return handleBJ(i, id);
  if (id.startsWith('mines_')) return handleMines(i, id);
  if (id.startsWith('slot_'))  return handleSlotReplay(i);
  if (id.startsWith('rlt_'))   return handleRouletteBtn(i, id);
  if (id.startsWith('cfd_'))   return handleDefiBtn(i, id);
  if (id.startsWith('cff_'))   return handleChifoumiBtn(i, id);
  if (id.startsWith('ttt_'))   return handleTTT(i, id);
  if (id.startsWith('mem_'))   return handleMemory(i, id);
  if (id.startsWith('uno_'))   return handleUnoButton(i, id);
  if (id.startsWith('crash_')) return handleCrash(i, id);
  if (id.startsWith('dd_'))    return handleDiceDuel(i, id);
  if (id.startsWith('coin_'))  return handleCoinBtn(i, id);
}

async function handleSelect(i) {
  const id = i.customId;
  if (id.startsWith('uno_color_')) return handleUnoColor(i, id);
  if (id.startsWith('pendu_'))     return handlePenduSelect(i, id);
}

async function handleUserSelect(i) {
  const id = i.customId;
  if (id.startsWith('uno_add_')) return handleUnoAdd(i, id);
}

// Choix d'une personne de la WL (liste proposee pendant que tu tapes la commande)
const wlNames = new Map();

async function wlName(id) {
  if (wlNames.has(id)) return wlNames.get(id);
  let u = client.users.cache.get(id);
  if (!u) {
    // limite de 1s pour ne pas depasser les 3s de reponse de Discord
    u = await Promise.race([client.users.fetch(id).catch(() => null), sleep(1000).then(() => null)]);
  }
  const name = u ? (u.globalName || u.username) : id;
  if (u) wlNames.set(id, name);
  return name;
}

async function handleAutocomplete(i) {
  if (!['mp', 'wakeup'].includes(i.commandName) || !isWL(i.user.id)) return i.respond([]);
  const typed = i.options.getFocused().toLowerCase().trim();
  const ids = [...whitelist].filter(id => id !== i.user.id);
  const entries = await Promise.all(ids.map(async id => ({ id, name: await wlName(id) })));
  const choices = entries
    .filter(e => !typed || e.name.toLowerCase().includes(typed) || e.id.includes(typed))
    .slice(0, 25)
    .map(e => ({ name: (e.name + ' (' + e.id + ')').slice(0, 100), value: e.id }));
  return i.respond(choices);
}

// Recupere la personne choisie dans l'option "user" (ID, ou mention collee)
async function getTargetUser(i) {
  const raw = (i.options.getString('user') || '').trim().replace(/[<@!>]/g, '');
  if (!/^\d{15,25}$/.test(raw)) return null;
  try { return await client.users.fetch(raw); } catch { return null; }
}
const NO_TARGET = 'Choisis quelqu\'un dans la liste proposee (ou colle un ID valide).';

// WL et MP
async function cmdWL(i) {
  if (i.user.id !== OWNER_ID) return i.reply(eph('Seul Mirage peut gerer la WL.'));
  const sub = i.options.getSubcommand();
  if (sub === 'add') {
    const u = i.options.getUser('user');
    whitelist.add(u.id);
    wlNames.set(u.id, u.globalName || u.username);
    saveWL();
    return i.reply({ content: '<@' + u.id + '>', allowedMentions: { users: [u.id] }, embeds: [emb('Whitelist', '<@' + u.id + '> a ete ajoute a la WL.', 0x57F287)] });
  }
  if (sub === 'remove') {
    const u = i.options.getUser('user');
    if (u.id === OWNER_ID) return i.reply(eph('Tu peux pas te retirer.'));
    whitelist.delete(u.id);
    saveWL();
    return i.reply({ embeds: [emb('Whitelist', '<@' + u.id + '> a ete retire de la WL.', 0xED4245)] });
  }
  if (sub === 'list') {
    const list = [...whitelist].map(id => '<@' + id + '>').join('\n') || 'Vide';
    return i.reply({ embeds: [emb('Whitelist', list)] });
  }
}

async function cmdMP(i) {
  const msg    = i.options.getString('message');
  const target = await getTargetUser(i);
  if (!target) return i.reply(eph(NO_TARGET));
  if (!isWL(target.id)) return i.reply(eph('<@' + target.id + '> n\'est pas dans la WL.'));
  try {
    await target.send({
      embeds: [new EmbedBuilder()
        .setTitle('Message prive')
        .setDescription(msg)
        .setFooter({ text: 'De : ' + i.user.username })
        .setColor(0x5865F2)
        .setTimestamp()]
    });
    await i.reply({ embeds: [emb('MP envoye', 'Ton message a ete envoye a <@' + target.id + '>.', 0x57F287)], flags: EPH });
  } catch {
    await i.reply(eph('Impossible d\'envoyer un MP a <@' + target.id + '> (DMs fermes ?).'));
  }
}

// SAY : le bot dit quelque chose
// Les mentions @everyone / @here / roles sont bloquees, seules les mentions de personnes passent.
async function cmdSay(i) {
  const texte = i.options.getString('message');
  const allowedMentions = { parse: ['users'] };

  // En MP (ou groupe) : on repond directement a la commande, publiquement
  if (!i.guildId) return i.reply({ content: texte, allowedMentions });

  // Sur un serveur : le bot envoie dans le salon, toi tu recois juste une confirmation privee
  try {
    await i.channel.send({ content: texte, allowedMentions });
    await i.reply(eph('Message envoye.'));
  } catch {
    // Le bot n'a pas acces au salon : reponse publique de la commande
    await i.reply({ content: texte, allowedMentions });
  }
}

// WAKEUP : pendant 30 secondes, 5 envois en parallele (un MP par seconde chacun) vers la cible (WL seulement).
// Si la limite de debit de Discord est atteinte, discord.js patiente tout seul avant de renvoyer.
const wakeStops = new Map();            // id cible -> { stop: bool }, une seule rafale a la fois par personne
const WAKE_DURATION    = 30 * 1000;
const WAKE_CONCURRENCY = 5;
const WAKE_INTERVAL    = 1000;

async function cmdWakeup(i) {
  const custom  = i.options.getString('message');
  const target  = await getTargetUser(i);
  if (!target) return i.reply(eph(NO_TARGET));

  if (target.bot) return i.reply(eph('Impossible de reveiller un bot.'));
  if (!isWL(target.id)) return i.reply(eph('<@' + target.id + '> n\'est pas dans la WL.'));
  if (wakeStops.has(target.id)) return i.reply(eph('Un wakeup est deja en cours sur <@' + target.id + '>.'));

  let dm;
  try { dm = await target.createDM(); }
  catch { return i.reply(eph('Impossible d\'ecrire a <@' + target.id + '> (MP fermes ?).')); }

  await i.reply(eph('Wakeup lance.'));

  const msg = custom || 'Réveille-toi ! C\'est <@' + i.user.id + '> qui te l\'ordonne.';
  const payload = { content: msg, allowedMentions: custom ? { parse: ['users'] } : { users: [i.user.id] } };
  const state = { stop: false };
  wakeStops.set(target.id, state);
  let sent = 0;

  async function worker() {
    while (!state.stop) {
      try {
        await dm.send(payload);
        sent++;
      } catch (e) {
        // MP fermes ou bot bloque (50007) : inutile d'insister
        if (e && (e.code === 50007 || e.status === 403)) { state.stop = true; break; }
      }
      await sleep(WAKE_INTERVAL);
    }
  }

  const timer = setTimeout(() => { state.stop = true; }, WAKE_DURATION);
  await Promise.all(Array.from({ length: WAKE_CONCURRENCY }, worker));
  clearTimeout(timer);
  wakeStops.delete(target.id);

  await i.editReply(sent + ' MP envoyes a <@' + target.id + '>.').catch(() => {});
}

// 8BALL
const REPONSES_8BALL = ['Oui.','Non.','Peut-etre.','Clairement.','Aucune idee.','Evidemment.','Pas du tout.','Ca depend.','Dans tes reves.','Fonce.','Oublie ca.','T\'as vraiment pose cette question ?','100% oui.','Nope.','Reconsidere.','Je pense pas.','Sans aucun doute.'];

async function cmd8Ball(i) {
  await i.reply({ embeds: [emb('Boule magique', '"' + i.options.getString('question') + '"\n\n' + pick(REPONSES_8BALL), 0x2D7D46)] });
}

// COIN (pile ou face)
async function cmdCoin(i) {
  const choix = i.options.getString('choix').toLowerCase().trim();
  if (!['pile', 'face'].includes(choix)) return i.reply(eph('Ecris "pile" ou "face".'));

  const gid = 'coin_' + i.user.id + '_' + Date.now();
  setGame(gid, { uid: i.user.id, choix });

  await i.reply({
    embeds: [emb('Pile ou Face', 'Tu joues sur **' + choix + '**.\nClique pour lancer la piece.')],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('coin_flip_' + gid).setLabel('Lancer la piece').setStyle(ButtonStyle.Primary)
    )]
  });
}

async function handleCoinBtn(i, id) {
  const gid = id.replace('coin_flip_', '');
  const g   = games.get(gid);
  if (!g) return expired(i);
  if (i.user.id !== g.uid) return i.reply(eph('C\'est pas ta partie.'));
  games.delete(gid);

  const result = Math.random() < 0.5 ? 'pile' : 'face';
  const win    = g.choix === result;

  await animate(i, [
    emb('Pile ou Face', '🪙'),
    emb('Pile ou Face', '🌀'),
    emb('Pile ou Face', '💫'),
  ], 450);

  await i.editReply({
    embeds: [emb('Pile ou Face',
      (result === 'pile' ? '🪙 **Pile**' : '🎰 **Face**') + '\n\n' + (win ? 'Bien joue, t\'avais choisi ' + g.choix + ' !' : 'Rate, t\'avais choisi ' + g.choix + '.'),
      win ? 0x57F287 : 0xED4245)],
    components: []
  });
}

// DEFI (Action ou Verite)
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
  'Dis quelque chose de genant sur toi.','Fais un dessin au hasard et envoie-le.',
  'Ecris un poeme de 4 lignes maintenant.','Fais une blague nulle.',
  'Mets ton plus vieux meme en photo de profil pendant 10 min.',
  'Fais une imitation vocale d\'un personnage connu.','Envoie un meme au hasard dans le chat.',
  'Decris ta journee comme si c\'etait un film d\'action.',
];

async function cmdDefi(i) {
  const target = i.options.getUser('user');
  if (!isWL(target.id)) return i.reply(eph('<@' + target.id + '> n\'est pas dans la WL.'));
  if (target.id === i.user.id) return i.reply(eph('Tu peux pas te defier toi-meme.'));

  const gid = 'cfd_' + i.user.id + '_' + target.id + '_' + Date.now();
  setGame(gid, { challenger: i.user.id, target: target.id });

  await i.reply({
    content: '<@' + target.id + '>',
    allowedMentions: { users: [target.id] },
    embeds: [emb('Action ou Verite', '<@' + target.id + '>, **' + i.user.username + '** te defie !\nQu\'est-ce que tu choisis ?')],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('cfd_v_' + gid).setLabel('Verite').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('cfd_a_' + gid).setLabel('Action').setStyle(ButtonStyle.Danger),
    )]
  });
}

async function handleDefiBtn(i, id) {
  const parts = id.split('_');

  // cfd_rep_<gid>_<type>
  if (parts[1] === 'rep') {
    const type = parts[parts.length - 1];
    const gid  = parts.slice(2, parts.length - 1).join('_');
    return handleDefiRep(i, gid, type);
  }

  // cfd_v_<gid> ou cfd_a_<gid>
  const type = parts[1];
  const gid  = parts.slice(2).join('_');
  const g    = games.get(gid);
  if (!g) return i.update({ embeds: [emb('Ce defi a expire.', 'Relance /defi.', 0xED4245)], components: [] });
  if (i.user.id !== g.target) return i.reply(eph('C\'est pas pour toi ce defi.'));

  const label = type === 'v' ? 'Verite' : 'Action';
  const texte = pick(type === 'v' ? VERITES : ACTIONS);

  await i.update({
    embeds: [emb('Defi : ' + label,
      '<@' + g.target + '> a choisi **' + label + '**\n\n' + texte + '\n\nClique sur Repondre pour envoyer ta reponse en MP au challenger.',
      type === 'v' ? 0x5865F2 : 0xED4245)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('cfd_rep_' + gid + '_' + type).setLabel('Repondre').setStyle(ButtonStyle.Success)
    )]
  });
}

async function handleDefiRep(i, gid, type) {
  const g = games.get(gid);
  if (!g) return i.reply(eph('Defi expire.'));
  if (i.user.id !== g.target) return i.reply(eph('C\'est pas ton defi.'));

  let dm;
  try {
    dm = await i.user.createDM();
    await dm.send('Envoie ta reponse ici (un seul message) pour le defi. Tu as 2 minutes.');
  } catch {
    return i.reply(eph('Impossible de t\'envoyer un MP (DMs fermes ?).'));
  }
  await i.reply(eph('Je t\'ai envoye un MP, reponds-y !'));

  const collector = dm.createMessageCollector({ filter: m => m.author.id === i.user.id, max: 1, time: 120000 });
  collector.on('collect', async msg => {
    try {
      const challenger = await client.users.fetch(g.challenger);
      await challenger.send({ embeds: [new EmbedBuilder()
        .setTitle('Reponse au defi')
        .setDescription(msg.content || '(message vide)')
        .setFooter({ text: 'Reponse de ' + i.user.username + ' au defi ' + (type === 'v' ? 'Verite' : 'Action') })
        .setColor(0x57F287)] });
      await dm.send('Ta reponse a ete envoyee !');
    } catch {
      await dm.send('Impossible d\'envoyer la reponse.').catch(() => {});
    }
    games.delete(gid);
  });
  collector.on('end', col => {
    if (col.size === 0) dm.send('Temps ecoule.').catch(() => {});
  });
}

// CHIFOUMI
const CF_EMOJI = { pierre: '🪨', feuille: '📄', ciseaux: '✂️' };
const CF_WIN   = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };

function cfRow(prefix) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(prefix + '_pierre').setLabel('🪨 Pierre').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(prefix + '_feuille').setLabel('📄 Feuille').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId(prefix + '_ciseaux').setLabel('✂️ Ciseaux').setStyle(ButtonStyle.Secondary),
  );
}

async function cmdChifoumi(i) {
  const opp = i.options.getUser('adversaire');
  const gid = 'cff_' + i.user.id + '_' + Date.now();

  if (!opp) {
    setGame(gid, { solo: true, p1: i.user.id });
    return i.reply({
      embeds: [emb('Chifoumi', '<@' + i.user.id + '> joue contre le bot !\n\nFais ton choix :')],
      components: [cfRow('cff_bot_' + gid)]
    });
  }

  if (!isWL(opp.id)) return i.reply(eph('<@' + opp.id + '> n\'est pas dans la WL.'));
  if (opp.id === i.user.id) return i.reply(eph('Tu peux pas jouer contre toi-meme.'));

  setGame(gid, { solo: false, p1: i.user.id, p2: opp.id, choices: {} });

  await i.reply({
    content: '<@' + opp.id + '>',
    allowedMentions: { users: [opp.id] },
    embeds: [new EmbedBuilder()
      .setTitle('Chifoumi 1v1')
      .setDescription('<@' + i.user.id + '> defie <@' + opp.id + '> !\n\nLes deux joueurs doivent choisir leur main.')
      .addFields(
        { name: i.user.username, value: 'En attente...', inline: true },
        { name: opp.username, value: 'En attente...', inline: true }
      )
      .setColor(0x5865F2)],
    components: [cfRow('cff_pick_' + gid)]
  });
}

async function handleChifoumiBtn(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const choice = parts[parts.length - 1];
  const gid    = parts.slice(2, parts.length - 1).join('_');
  const g      = games.get(gid);
  if (!g) return expired(i);

  if (action === 'bot') {
    if (i.user.id !== g.p1) return i.reply(eph('C\'est pas ta partie.'));
    games.delete(gid);
    const bot = pick(['pierre', 'feuille', 'ciseaux']);

    await animate(i, [
      emb('Chifoumi', '1...'),
      emb('Chifoumi', '1... 2...'),
      emb('Chifoumi', '1... 2... 3 !'),
    ], 600);

    const win = CF_WIN[choice] === bot;
    const res = choice === bot ? 'Egalite !' : win ? 'Tu gagnes !' : 'Le bot gagne !';
    await i.editReply({
      embeds: [emb('Chifoumi',
        'Toi : ' + CF_EMOJI[choice] + ' **' + choice + '**\nBot : ' + CF_EMOJI[bot] + ' **' + bot + '**\n\n**' + res + '**',
        win ? 0x57F287 : choice === bot ? 0xFFD700 : 0xED4245)],
      components: []
    });
    return;
  }

  if (action === 'pick') {
    if (i.user.id !== g.p1 && i.user.id !== g.p2) return i.reply(eph('T\'es pas dans cette partie.'));
    if (g.choices[i.user.id]) return i.reply(eph('T\'as deja choisi.'));

    // Tout ce bloc est synchrone : un seul des deux joueurs peut declencher la fin
    g.choices[i.user.id] = choice;
    const c1 = g.choices[g.p1], c2 = g.choices[g.p2];
    const both = !!(c1 && c2);
    if (both) games.delete(gid);

    await i.deferUpdate();
    await i.followUp(eph('Tu as choisi ' + CF_EMOJI[choice] + ' (secret).'));

    if (!both) {
      await i.editReply({
        embeds: [new EmbedBuilder()
          .setTitle('Chifoumi 1v1')
          .setDescription('Les deux joueurs doivent choisir leur main.')
          .addFields(
            { name: 'Joueur 1', value: c1 ? 'A choisi' : 'En attente...', inline: true },
            { name: 'Joueur 2', value: c2 ? 'A choisi' : 'En attente...', inline: true }
          )
          .setColor(0x5865F2)]
      }).catch(() => {});
      return;
    }

    for (const t of ['1...', '1... 2...', '1... 2... 3 !']) {
      await i.editReply({ embeds: [emb('Chifoumi 1v1', t)], components: [] }).catch(() => {});
      await sleep(600);
    }

    const winnerId = c1 === c2 ? null : CF_WIN[c1] === c2 ? g.p1 : g.p2;
    const res = winnerId ? '<@' + winnerId + '> gagne !' : 'Egalite !';
    await i.editReply({
      embeds: [emb('Chifoumi 1v1',
        '<@' + g.p1 + '> : ' + CF_EMOJI[c1] + ' **' + c1 + '**\n<@' + g.p2 + '> : ' + CF_EMOJI[c2] + ' **' + c2 + '**\n\n**' + res + '**',
        winnerId ? 0x57F287 : 0xFFD700)],
      components: []
    }).catch(() => {});
  }
}

// BLACKJACK
function newDeck() {
  const deck = [];
  for (const s of ['♠','♥','♦','♣'])
    for (const v of ['A','2','3','4','5','6','7','8','9','10','J','Q','K']) deck.push([v, s]);
  return shuffle(deck);
}
function cardVal(c) { return c[0] === 'A' ? 11 : ['J','Q','K'].includes(c[0]) ? 10 : +c[0]; }
function handTot(h) {
  let t = h.reduce((s, c) => s + cardVal(c), 0);
  let aces = h.filter(c => c[0] === 'A').length;
  while (t > 21 && aces > 0) { t -= 10; aces--; }
  return t;
}
function showHand(h, hide = false) { return h.map((c, k) => hide && k === 1 ? '🂠' : c[0] + c[1]).join(' '); }

function bjEmbed(g, msg = '', color = 0x2D7D46) {
  const pt = handTot(g.ph), dt = g.done ? handTot(g.dh) : '?';
  return emb('Blackjack',
    '**Croupier :** ' + showHand(g.dh, !g.done) + ' (' + dt + ')\n**Ta main :** ' + showHand(g.ph) + ' (' + pt + ')' + (msg ? '\n\n' + msg : ''),
    color);
}

function bjRows(gid) {
  return [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('bj_hit_' + gid).setLabel('Tirer').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('bj_stand_' + gid).setLabel('Rester').setStyle(ButtonStyle.Secondary),
  )];
}

async function cmdBlackjack(i) {
  const deck = newDeck();
  const g = { deck, ph: [deck.pop(), deck.pop()], dh: [deck.pop(), deck.pop()], done: false, uid: i.user.id };
  const gid = 'bj_' + i.user.id + '_' + Date.now();

  if (handTot(g.ph) === 21) {
    g.done = true;
    if (handTot(g.dh) === 21) return i.reply({ embeds: [bjEmbed(g, 'Blackjack des deux cotes, egalite.', 0xFFD700)] });
    return i.reply({ embeds: [bjEmbed(g, 'Blackjack ! Tu gagnes !', 0x57F287)] });
  }
  setGame(gid, g);
  await i.reply({ embeds: [bjEmbed(g)], components: bjRows(gid) });
}

async function finishBJ(i, g, gid) {
  while (handTot(g.dh) < 17) g.dh.push(g.deck.pop());
  g.done = true;
  games.delete(gid);
  const pt = handTot(g.ph), dt = handTot(g.dh);
  if (dt > 21 || pt > dt) return i.update({ embeds: [bjEmbed(g, 'Tu gagnes !', 0x57F287)], components: [] });
  if (pt === dt)          return i.update({ embeds: [bjEmbed(g, 'Egalite.', 0xFFD700)], components: [] });
  return i.update({ embeds: [bjEmbed(g, 'Tu perds.', 0xED4245)], components: [] });
}

async function handleBJ(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const gid    = parts.slice(2).join('_');
  const g      = games.get(gid);
  if (!g) return expired(i);
  if (g.uid !== i.user.id) return i.reply(eph('C\'est pas ta partie.'));

  if (action === 'hit') {
    g.ph.push(g.deck.pop());
    const t = handTot(g.ph);
    if (t > 21) {
      g.done = true;
      games.delete(gid);
      return i.update({ embeds: [bjEmbed(g, 'Bust ! Tu perds.', 0xED4245)], components: [] });
    }
    if (t === 21) return finishBJ(i, g, gid);
    return i.update({ embeds: [bjEmbed(g)], components: bjRows(gid) });
  }
  if (action === 'stand') return finishBJ(i, g, gid);
}

// SLOT
const SLOT_S = ['🍒','🍋','🍊','🍇','⭐','💎','7️⃣'];

function spinSlot() {
  const r = Array.from({ length: 3 }, () => pick(SLOT_S));
  let result, color;
  if (r[0] === r[1] && r[1] === r[2]) { result = 'JACKPOT ! Triple ' + r[0]; color = 0xFFD700; }
  else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) { result = 'Une paire, pas mal !'; color = 0x57F287; }
  else { result = 'Pas de chance.'; color = 0xED4245; }
  return emb('Machine a sous', '```\n' + r[0] + '  |  ' + r[1] + '  |  ' + r[2] + '\n```\n' + result, color);
}

const slotRow = () => new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('slot_replay').setLabel('Rejouer').setStyle(ButtonStyle.Primary)
);

async function cmdSlot(i) {
  await i.reply({ embeds: [spinSlot()], components: [slotRow()] });
}

async function handleSlotReplay(i) {
  await i.update({ embeds: [spinSlot()], components: [slotRow()] });
}

// MINES (grille 5 colonnes x 4 lignes + bouton Arreter = 5 rangees max)
const MINES_COLS = 5, MINES_ROWS = 4;

async function cmdMines(i) {
  const nbombs = i.options.getInteger('bombes') || 4;
  const total  = MINES_COLS * MINES_ROWS;
  if (nbombs >= total) return i.reply(eph('Trop de bombes (maximum ' + (total - 1) + ').'));

  const grid = Array(total).fill('safe');
  const bset = new Set();
  while (bset.size < nbombs) bset.add(Math.floor(Math.random() * total));
  bset.forEach(k => { grid[k] = 'bomb'; });

  const gid = 'mines_' + i.user.id + '_' + Date.now();
  const g = { grid, revealed: Array(total).fill(false), nbombs, safe: 0, totalSafe: total - nbombs, uid: i.user.id };
  setGame(gid, g);
  await i.reply({ embeds: [minesEmbed(g)], components: minesRows(gid, g, false) });
}

function minesEmbed(g) {
  return emb('⛏️ Mines',
    '**' + g.nbombs + '** bombes cachees\nDiamants trouves : **' + g.safe + '/' + g.totalSafe + '** 💎\n\nClique sur une case pour miner, ou Arreter pour t\'arreter ici.',
    0xFEE75C);
}

function minesRows(gid, g, done) {
  const rows = [];
  for (let r = 0; r < MINES_ROWS; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < MINES_COLS; c++) {
      const idx = r * MINES_COLS + c;
      const rev = g.revealed[idx];
      row.addComponents(new ButtonBuilder()
        .setCustomId('mines_click_' + gid + '_' + idx)
        .setLabel(rev ? (g.grid[idx] === 'bomb' ? '💣' : '💎') : '⬛')
        .setStyle(rev ? (g.grid[idx] === 'bomb' ? ButtonStyle.Danger : ButtonStyle.Success) : ButtonStyle.Secondary)
        .setDisabled(rev || done));
    }
    rows.push(row);
  }
  if (!done) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('mines_stop_' + gid).setLabel('Arreter').setStyle(ButtonStyle.Primary)
    ));
  }
  return rows;
}

async function handleMines(i, id) {
  const parts  = id.split('_');
  const action = parts[1];

  if (action === 'stop') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g) return expired(i);
    if (g.uid !== i.user.id) return i.reply(eph('C\'est pas ta partie.'));
    games.delete(gid);
    g.revealed = g.revealed.map(() => true);
    return i.update({
      embeds: [emb('⛏️ Mines', 'Tu t\'arretes avec **' + g.safe + '/' + g.totalSafe + '** diamants 💎', 0x57F287)],
      components: minesRows(gid, g, true)
    });
  }

  if (action === 'click') {
    const idx = parseInt(parts[parts.length - 1]);
    const gid = parts.slice(2, parts.length - 1).join('_');
    const g   = games.get(gid);
    if (!g) return expired(i);
    if (g.uid !== i.user.id) return i.reply(eph('C\'est pas ta partie.'));
    if (g.revealed[idx]) return i.reply(eph('Deja revele.'));

    g.revealed[idx] = true;

    if (g.grid[idx] === 'bomb') {
      games.delete(gid);
      g.revealed = g.revealed.map(() => true);
      return i.update({
        embeds: [emb('BOOM !', 'Tu as touche une bombe !\nDiamants trouves : **' + g.safe + '/' + g.totalSafe + '** 💎', 0xED4245)],
        components: minesRows(gid, g, true)
      });
    }

    g.safe++;
    if (g.safe >= g.totalSafe) {
      games.delete(gid);
      g.revealed = g.revealed.map(() => true);
      return i.update({
        embeds: [emb('Parfait !', 'Tu as mine tous les diamants ! 💎💎💎', 0x57F287)],
        components: minesRows(gid, g, true)
      });
    }
    return i.update({ embeds: [minesEmbed(g)], components: minesRows(gid, g, false) });
  }
}

// ROULETTE
const ROULETTE_RED   = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const ROULETTE_WHEEL = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
const RC_EMOJI = { rouge: '🔴', noir: '⚫', vert: '🟢' };
const rouletteColor = n => n === 0 ? 'vert' : ROULETTE_RED.includes(n) ? 'rouge' : 'noir';

async function cmdRoulette(i) {
  const pari = i.options.getString('pari').toLowerCase().trim();
  const num  = parseInt(pari);
  const valide = ['rouge', 'noir', 'vert'].includes(pari) || (/^\d+$/.test(pari) && num >= 1 && num <= 36);
  if (!valide) return i.reply(eph('Pari invalide. Ecris rouge, noir, vert ou un numero de 1 a 36.'));

  const result = Math.floor(Math.random() * 37);
  const gid = 'rlt_' + i.user.id + '_' + Date.now();
  setGame(gid, { num: result, color: rouletteColor(result), pari, uid: i.user.id });

  await i.reply({
    embeds: [emb('Roulette Casino', 'Ton pari : **' + pari + '**\n\nClique pour lancer la roue !', 0xED4245)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('rlt_spin_' + gid).setLabel('Lancer la roue').setStyle(ButtonStyle.Danger)
    )]
  });
}

function rouletteWheelEmbed(g) {
  const idx = ROULETTE_WHEEL.indexOf(g.num);
  const half = 5, len = ROULETTE_WHEEL.length;
  const cells = [];
  for (let k = -half; k <= half; k++) {
    const n = ROULETTE_WHEEL[((idx + k) % len + len) % len];
    cells.push(k === 0 ? '**[' + n + ']**' : RC_EMOJI[rouletteColor(n)] + n);
  }

  let win = false;
  if (g.pari === 'vert') win = g.num === 0;
  else if (g.pari === 'rouge') win = g.color === 'rouge';
  else if (g.pari === 'noir')  win = g.color === 'noir';
  else win = g.num === parseInt(g.pari);

  return emb('Roulette Casino',
    cells.join(' ') + '\n\n' +
    'La bille s\'arrete sur : **' + g.num + '** ' + RC_EMOJI[g.color] + ' **' + g.color.toUpperCase() + '**\n' +
    'Ton pari : **' + g.pari + '**\n\n' + (win ? '**Tu gagnes !**' : '**Tu perds !**'),
    win ? 0x57F287 : 0xED4245);
}

async function handleRouletteBtn(i, id) {
  const gid = id.replace('rlt_spin_', '');
  const g   = games.get(gid);
  if (!g) return expired(i);
  if (g.uid !== i.user.id) return i.reply(eph('C\'est pas ta partie.'));
  games.delete(gid);

  const frames = ['🎡 La roue tourne...', '🌀 Ca tourne encore...', '💫 Presque...', '🎰 Et...']
    .map(f => emb('Roulette Casino', f + '\n\nLa bille glisse sur le plateau...', 0xED4245));
  await animate(i, frames, 600);
  await i.editReply({ embeds: [rouletteWheelEmbed(g)], components: [] });
}

// CRASH
// Le multiplicateur monte toutes les 2 secondes. Il faut encaisser avant le crash.
// Les mises a jour passent par le webhook de la commande (marche aussi en MP / hors serveur).
const round2 = n => Math.round(n * 100) / 100;

async function cmdCrash(i) {
  // Point de crash : souvent bas, parfois tres haut (plafonne a x50)
  const crashAt = round2(Math.min(50, Math.max(1.2, 0.97 / (1 - Math.random()))));
  const gid = 'crash_' + i.user.id + '_' + Date.now();
  const g = { crashAt, current: 1.0, frame: 0, uid: i.user.id, active: true, pending: Promise.resolve() };
  setGame(gid, g);

  await i.reply({
    embeds: [crashEmbed(g)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('crash_cashout_' + gid).setLabel('💰 Encaisser').setStyle(ButtonStyle.Success)
    )]
  });

  crashLoop(i, g, gid);
}

async function crashLoop(i, g, gid) {
  let fails = 0;
  for (let tick = 0; tick < 150 && g.active; tick++) {
    await sleep(2000);
    if (!g.active) return;

    g.current = round2(Math.max(g.current + 0.01, g.current * (1.08 + Math.random() * 0.12)));
    g.frame++;

    if (g.current >= g.crashAt) {
      g.active = false;
      games.delete(gid);
      g.pending = i.editReply({
        embeds: [emb('💥 BOOM, la fusee a explose !', crashTrack(g, '💥') + '\n\nExplosion a **x' + g.crashAt.toFixed(2) + '** !\nTu n\'as pas encaisse a temps.', 0xED4245)],
        components: []
      }).catch(() => {});
      return g.pending;
    }

    g.pending = i.editReply({ embeds: [crashEmbed(g)] }).then(() => { fails = 0; }).catch(() => { fails++; });
    await g.pending;
    if (fails >= 3) { g.active = false; games.delete(gid); return; }
  }
  // Securite : partie trop longue
  if (g.active) { g.active = false; games.delete(gid); }
}

// Piste de la fusee : elle avance sur une echelle fixe (x1 a x10), ce qui ne revele pas le point de crash
function crashTrack(g, icon = '🚀') {
  const len = 10;
  const pos = Math.max(0, Math.min(len - 1, Math.floor(Math.log10(Math.max(g.current, 1)) * (len - 1))));
  const flame = (g.frame || 0) % 2 === 0 ? '🔥' : '💨';
  const left  = '▰'.repeat(pos);
  const right = '▱'.repeat(len - 1 - pos);
  return '🌍 ' + left + (pos > 0 && icon === '🚀' ? flame : '') + icon + right + ' 🌕';
}

function crashEmbed(g) {
  return emb('🚀 Crash',
    crashTrack(g) + '\n\n**x' + g.current.toFixed(2) + '**\n\nEncaisse avant que la fusee explose !',
    g.current < 2 ? 0x57F287 : g.current < 5 ? 0xFEE75C : 0xED4245);
}

async function handleCrash(i, id) {
  const gid = id.replace('crash_cashout_', '');
  const g   = games.get(gid);
  if (!g || !g.active) return i.reply(eph('Cette partie est terminee (crash ou deja encaisse).'));
  if (g.uid !== i.user.id) return i.reply(eph('C\'est pas ta partie.'));

  // On fige la partie tout de suite, puis on attend la mise a jour en cours pour ne pas se faire ecraser
  g.active = false;
  games.delete(gid);
  const value = g.current;

  await i.deferUpdate();
  await g.pending;
  await i.editReply({
    embeds: [emb('✅ Encaisse a x' + value.toFixed(2),
      crashTrack(g, '🚀') + '\n\nTu as saute de la fusee a **x' + value.toFixed(2) + '** !\nElle devait exploser a **x' + g.crashAt.toFixed(2) + '**.', 0x57F287)],
    components: []
  });
}

// DUEL DE DES
async function cmdDiceDuel(i) {
  const opp = i.options.getUser('adversaire');
  if (!isWL(opp.id)) return i.reply(eph('<@' + opp.id + '> n\'est pas dans la WL.'));
  if (opp.id === i.user.id) return i.reply(eph('Tu peux pas te defier toi-meme.'));

  const gid = 'dd_' + i.user.id + '_' + Date.now();
  setGame(gid, { p1: i.user.id, p2: opp.id, rolled: {} });

  await i.reply({
    content: '<@' + opp.id + '>',
    allowedMentions: { users: [opp.id] },
    embeds: [new EmbedBuilder()
      .setTitle('Duel de Des')
      .setDescription('<@' + i.user.id + '> defie <@' + opp.id + '> au duel de des !\n\nChacun lance son de en cliquant ci-dessous.')
      .addFields(
        { name: i.user.username, value: 'Pas encore lance', inline: true },
        { name: opp.username, value: 'Pas encore lance', inline: true }
      )
      .setColor(0x5865F2)],
    components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('dd_roll_' + gid).setLabel('🎲 Lancer mon de').setStyle(ButtonStyle.Primary)
    )]
  });
}

async function handleDiceDuel(i, id) {
  const gid = id.replace('dd_roll_', '');
  const g   = games.get(gid);
  if (!g) return expired(i);
  if (i.user.id !== g.p1 && i.user.id !== g.p2) return i.reply(eph('T\'es pas dans ce duel.'));
  if (g.rolled[i.user.id]) return i.reply(eph('T\'as deja lance ton de.'));

  // Bloc synchrone : un seul des deux joueurs peut declencher la fin
  const roll = Math.floor(Math.random() * 6) + 1;
  g.rolled[i.user.id] = roll;
  const r1 = g.rolled[g.p1], r2 = g.rolled[g.p2];
  const both = !!(r1 && r2);
  if (both) games.delete(gid);

  await i.deferUpdate();
  await i.followUp(eph('Tu as lance ton de : **' + roll + '**'));

  if (!both) {
    await i.editReply({
      embeds: [new EmbedBuilder()
        .setTitle('Duel de Des')
        .setDescription('En attente des deux joueurs...')
        .addFields(
          { name: 'Joueur 1', value: r1 ? '🎲 Lance !' : 'Pas encore lance', inline: true },
          { name: 'Joueur 2', value: r2 ? '🎲 Lance !' : 'Pas encore lance', inline: true }
        )
        .setColor(0x5865F2)]
    }).catch(() => {});
    return;
  }

  const winnerId = r1 > r2 ? g.p1 : r2 > r1 ? g.p2 : null;
  await i.editReply({
    embeds: [emb('Duel de Des',
      '<@' + g.p1 + '> : 🎲 **' + r1 + '**\n<@' + g.p2 + '> : 🎲 **' + r2 + '**\n\n**' + (winnerId ? '<@' + winnerId + '> gagne !' : 'Egalite !') + '**',
      winnerId ? 0x57F287 : 0xFFD700)],
    components: []
  }).catch(() => {});
}

// PENDU (2 menus deroulants : A a M et N a Z, car Discord limite a 5 boutons par rangee)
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
  const mot = pick(PENDU_MOTS);
  const gid = 'pendu_' + i.user.id + '_' + Date.now();
  const g = { mot, tries: 0, found: new Set(), uid: i.user.id };
  setGame(gid, g);
  await i.reply({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

const penduFini = g => g.mot.split('').every(c => g.found.has(c));

function penduEmbed(g) {
  const affiche   = g.mot.split('').map(c => g.found.has(c) ? '`' + c.toUpperCase() + '`' : '\\_').join(' ');
  const mort      = g.tries >= 6;
  const mauvaises = [...g.found].filter(c => !g.mot.includes(c));
  return emb('Pendu',
    PENDU_ART[g.tries] + '\n\n' + affiche + '\n\nErreurs : **' + g.tries + '/6**' +
    (mauvaises.length ? '\nLettres ratees : ' + mauvaises.map(c => c.toUpperCase()).join(', ') : '') +
    (penduFini(g) ? '\n\nBravo ! Tu as trouve !' : mort ? '\n\nPerdu ! Le mot etait : **' + g.mot + '**' : ''),
    mort ? 0xED4245 : penduFini(g) ? 0x57F287 : 0x5865F2);
}

function penduRows(gid, g) {
  if (g.tries >= 6 || penduFini(g)) return [];
  const remaining = 'abcdefghijklmnopqrstuvwxyz'.split('').filter(c => !g.found.has(c));
  const first  = remaining.filter(c => c <= 'm');
  const second = remaining.filter(c => c > 'm');
  const rows = [];
  if (first.length) rows.push(new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId('pendu_m1_' + gid).setPlaceholder('Lettres A a M')
      .addOptions(first.map(l => ({ label: l.toUpperCase(), value: l }))))
  );
  if (second.length) rows.push(new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId('pendu_m2_' + gid).setPlaceholder('Lettres N a Z')
      .addOptions(second.map(l => ({ label: l.toUpperCase(), value: l }))))
  );
  return rows;
}

async function handlePenduSelect(i, id) {
  const gid    = id.replace(/^pendu_m[12]_/, '');
  const lettre = i.values[0];
  const g      = games.get(gid);
  if (!g) return expired(i);
  if (g.uid !== i.user.id) return i.reply(eph('C\'est pas ta partie.'));
  if (g.found.has(lettre)) return i.reply(eph('Lettre deja jouee.'));

  g.found.add(lettre);
  if (!g.mot.includes(lettre)) g.tries++;
  if (penduFini(g) || g.tries >= 6) games.delete(gid);
  return i.update({ embeds: [penduEmbed(g)], components: penduRows(gid, g) });
}

// MORPION
function checkTTT(b) {
  for (const [a, c, d] of [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]])
    if (b[a] && b[a] === b[c] && b[c] === b[d]) return b[a];
  if (b.every(Boolean)) return 'draw';
  return null;
}

async function cmdTicTacToe(i) {
  const opp = i.options.getUser('adversaire');
  if (!isWL(opp.id)) return i.reply(eph('<@' + opp.id + '> n\'est pas dans la WL.'));
  if (opp.id === i.user.id) return i.reply(eph('Tu peux pas jouer contre toi-meme.'));

  const gid = 'ttt_' + i.user.id + '_' + Date.now();
  const g = { board: Array(9).fill(null), turn: i.user.id, p1: i.user.id, p2: opp.id, sym: { [i.user.id]: '❌', [opp.id]: '⭕' } };
  setGame(gid, g);
  await i.reply({ content: '<@' + opp.id + '>', allowedMentions: { users: [opp.id] }, embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

function tttEmbed(g, result = null) {
  const s = g.board.map(c => c || '⬜');
  const grid = s[0] + ' ' + s[1] + ' ' + s[2] + '\n' + s[3] + ' ' + s[4] + ' ' + s[5] + '\n' + s[6] + ' ' + s[7] + ' ' + s[8];
  const foot = result === 'draw' ? 'Egalite !' : result ? '<@' + result + '> gagne !' : 'Tour de <@' + g.turn + '> (' + g.sym[g.turn] + ')';
  return emb('Morpion', grid + '\n\n' + foot, result ? 0x57F287 : 0x5865F2);
}

function tttRows(gid, g, done = false) {
  const rows = [];
  for (let r = 0; r < 3; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      row.addComponents(new ButtonBuilder()
        .setCustomId('ttt_play_' + gid + '_' + idx)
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
  if (!g) return expired(i);
  if (i.user.id !== g.p1 && i.user.id !== g.p2) return i.reply(eph('T\'es pas dans cette partie.'));
  if (i.user.id !== g.turn) return i.reply(eph('C\'est pas ton tour.'));
  if (g.board[idx]) return i.reply(eph('Case deja prise.'));

  g.board[idx] = g.sym[i.user.id];
  const winner = checkTTT(g.board);
  if (winner) {
    games.delete(gid);
    const wid = winner === 'draw' ? 'draw' : Object.keys(g.sym).find(k => g.sym[k] === winner);
    return i.update({ embeds: [tttEmbed(g, wid)], components: tttRows(gid, g, true) });
  }
  g.turn = g.turn === g.p1 ? g.p2 : g.p1;
  return i.update({ embeds: [tttEmbed(g)], components: tttRows(gid, g) });
}

// MEMORY
const MEM_EMOJIS = ['🍕','🎸','🚀','🦊','🌈','💡','🎩','🐉'];

async function cmdMemory(i) {
  const pairs = shuffle([...MEM_EMOJIS, ...MEM_EMOJIS]);
  const gid = 'mem_' + i.user.id + '_' + Date.now();
  const g = { pairs, matched: Array(16).fill(false), flipped: [], moves: 0, uid: i.user.id, locked: false };
  setGame(gid, g);
  await i.reply({ embeds: [memEmbed(g)], components: memRows(gid, g) });
}

function memEmbed(g) {
  const done = g.matched.every(Boolean);
  return emb('Memory',
    'Coups : **' + g.moves + '**\nTrouve les 8 paires !' + (done ? '\n\nToutes les paires trouvees !' : ''),
    done ? 0x57F287 : 0x5865F2);
}

function memRows(gid, g) {
  const rows = [];
  for (let r = 0; r < 4; r++) {
    const row = new ActionRowBuilder();
    for (let c = 0; c < 4; c++) {
      const idx = r * 4 + c;
      const isFlip = g.flipped.includes(idx), isMatch = g.matched[idx];
      row.addComponents(new ButtonBuilder()
        .setCustomId('mem_flip_' + gid + '_' + idx)
        .setLabel(isFlip || isMatch ? g.pairs[idx] : '❓')
        .setStyle(isMatch ? ButtonStyle.Success : isFlip ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setDisabled(isMatch || isFlip || g.locked));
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
  if (!g) return expired(i);
  if (g.uid !== i.user.id) return i.reply(eph('C\'est pas ta partie.'));
  if (g.locked) return i.reply(eph('Attends un instant...'));
  if (g.matched[idx] || g.flipped.includes(idx)) return i.reply(eph('Carte deja jouee.'));

  g.flipped.push(idx);

  if (g.flipped.length === 2) {
    g.moves++;
    const [a, b] = g.flipped;
    if (g.pairs[a] === g.pairs[b]) {
      g.matched[a] = g.matched[b] = true;
      g.flipped = [];
      if (g.matched.every(Boolean)) games.delete(gid);
      return i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
    }
    // Pas une paire : on bloque, on montre les 2 cartes 1.5s, puis on les retourne
    g.locked = true;
    await i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
    setTimeout(async () => {
      if (!games.has(gid)) return;
      g.flipped = [];
      g.locked  = false;
      await i.editReply({ embeds: [memEmbed(g)], components: memRows(gid, g) }).catch(() => {});
    }, 1500);
    return;
  }
  return i.update({ embeds: [memEmbed(g)], components: memRows(gid, g) });
}

// UNO
// Message public avec un bouton "Mes cartes" que seul le joueur dont c'est le tour peut utiliser.
// Il recoit alors un message prive (visible que par lui) avec ses cartes et les boutons pour jouer.
// Tout le monde (WL ou non) peut rejoindre un UNO, jusqu'a 10 joueurs, sans pouvoir utiliser les autres commandes.
const UNO_COLORS = ['🔴','🔵','🟢','🟡'];
const UNO_VALS   = ['0','1','2','3','4','5','6','7','8','9','Passe','Reverse','+2'];
const UNO_BLUE   = 0x3498DB;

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
  return shuffle(deck);
}

const unoStr = card => card.c + card.v;
const unoTop = g => g.discard[g.discard.length - 1];
const unoCanPlay = (card, top) => card.wild || card.c === top.c || card.v === top.v;

function unoDraw(g, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    if (g.deck.length === 0) {
      const top = g.discard.pop();
      const rest = g.discard.map(c => c.wild ? { ...c, c: '⚫' } : c);
      g.deck = rest.length ? shuffle(rest) : newUnoDeck();
      g.discard = [top];
    }
    out.push(g.deck.pop());
  }
  return out;
}

// Modifie le message public de la partie.
// 1) via la derniere interaction faite sur ce message (marche en MP et hors serveur, 15 min de validite)
// 2) sinon via le bot (marche si le bot a acces au salon)
async function pushPublic(g, payload) {
  if (g.hook) {
    try { await g.hook.editReply(payload); return; } catch {}
  }
  if (g.msg) {
    try { await g.msg.edit(payload); return; } catch (e) { console.error('UNO edit :', e.message); }
  }
}

const unoRefresh = async (g, gid) => {
  await pushPublic(g, { embeds: [unoGameEmbed(g)], components: unoPublicRows(gid) });
  await unoPing(g);
};

// Une modification de message ne notifie pas : on envoie un petit message avec le ping du joueur,
// et on supprime le precedent pour ne pas remplir le salon.
async function unoClearPing(g) {
  if (g.pingMsg && g.pingHook) await g.pingHook.deleteReply(g.pingMsg.id).catch(() => {});
  g.pingMsg = null;
  g.pingHook = null;
}

async function unoPing(g) {
  await unoClearPing(g);
  if (!g.hook) return;
  const pid = g.players[g.turn];
  try {
    g.pingMsg  = await g.hook.followUp({ content: '<@' + pid + '> c\'est ton tour au UNO !', allowedMentions: { users: [pid] } });
    g.pingHook = g.hook;
  } catch (e) { console.error('UNO ping :', e.message); }
}

function unoLobbyEmbed(g) {
  const list = g.players.map((p, k) => (k === 0 ? '👑' : '•') + ' <@' + p + '>').join('\n');
  return emb('UNO Lobby', 'Joueurs (' + g.players.length + '/10) :\n' + list + '\n\nTout le monde peut cliquer sur Rejoindre. Mirage lance la partie.');
}

const unoLobbyRows = gid => [new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('uno_join_' + gid).setLabel('Rejoindre').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId('uno_addbtn_' + gid).setLabel('Ajouter un joueur').setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId('uno_start_' + gid).setLabel('Lancer').setStyle(ButtonStyle.Primary),
)];

function unoGameEmbed(g) {
  const lines = g.players.map((pid, k) => {
    const count = g.hands[pid].length;
    return (k === g.turn ? '▶' : '▫️') + ' <@' + pid + '> : ' + count + ' carte' + (count !== 1 ? 's' : '') + (count === 1 ? ' (UNO !)' : '');
  }).join('\n');
  const cur = g.players[g.turn];
  const action = g.pendingWild
    ? '<@' + cur + '> doit choisir une couleur (bouton Mes cartes).'
    : 'C\'est au tour de <@' + cur + '>. Clique sur **Mes cartes** pour voir ta main et jouer.';
  return emb('UNO',
    'Carte du dessus : **' + unoStr(unoTop(g)) + '**\nSens : ' + (g.direction === 1 ? '➡️' : '⬅️') + '\n\n' + lines + '\n\n' + action,
    0xFEE75C);
}

const unoPublicRows = gid => [new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('uno_cards_' + gid).setLabel('🃏 Mes cartes').setStyle(ButtonStyle.Primary)
)];

// Message prive : cartes + boutons pour jouer
function unoHandReply(gid, g) {
  const hand = g.hands[g.players[g.turn]];
  const top  = unoTop(g);
  const playable = hand.map((c, k) => k).filter(k => unoCanPlay(hand[k], top)).slice(0, 20);

  const embed = emb('Tes cartes',
    'Carte du dessus : **' + unoStr(top) + '**\n\n' +
    '**Ta main (' + hand.length + ') :**\n' + hand.map(unoStr).join('   ') + '\n\n' +
    (playable.length ? 'Clique sur la carte que tu veux jouer.' : 'Aucune carte jouable, tu dois piocher.'),
    UNO_BLUE);

  const rows = [];
  for (let r = 0; r * 5 < playable.length; r++) {
    const row = new ActionRowBuilder();
    playable.slice(r * 5, r * 5 + 5).forEach(k => {
      row.addComponents(new ButtonBuilder().setCustomId('uno_play_' + gid + '_' + k).setLabel(unoStr(hand[k])).setStyle(ButtonStyle.Primary));
    });
    rows.push(row);
  }
  rows.push(new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('uno_draw_' + gid).setLabel('Piocher').setStyle(ButtonStyle.Secondary)
  ));
  return { embeds: [embed], components: rows };
}

function unoColorReply(gid) {
  return {
    embeds: [emb('Choisis une couleur', 'Tu as joue un Joker. Choisis la nouvelle couleur.', UNO_BLUE)],
    components: [new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder().setCustomId('uno_color_' + gid).setPlaceholder('Choisis la couleur...')
        .addOptions(UNO_COLORS.map(c => ({ label: c, value: c })))
    )]
  };
}

async function cmdUno(i) {
  if (i.user.id !== OWNER_ID) return i.reply(eph('Seul Mirage peut lancer un UNO.'));
  const gid = 'uno_' + i.user.id + '_' + Date.now();
  const g = { phase: 'lobby', players: [i.user.id], hands: {}, deck: [], discard: [], turn: 0, direction: 1, hook: i, msg: null };
  setGame(gid, g);
  await i.reply({ embeds: [unoLobbyEmbed(g)], components: unoLobbyRows(gid) });
  try { g.msg = await i.fetchReply(); } catch {}
}

function unoApplyEffect(g, card) {
  const n = g.players.length;
  if (card.v === 'Reverse') {
    g.direction *= -1;
    if (n === 2) g.skipNext = true;
  } else if (card.v === 'Passe') {
    g.skipNext = true;
  } else if (card.v === '+2' || card.v === 'Joker+4') {
    const nextPid = g.players[(g.turn + g.direction + n) % n];
    g.hands[nextPid].push(...unoDraw(g, card.v === '+2' ? 2 : 4));
    g.skipNext = true;
  }
}

function unoNextTurn(g) {
  const n = g.players.length;
  g.turn = (g.turn + g.direction * (g.skipNext ? 2 : 1) + n * 2) % n;
  delete g.skipNext;
}

const unoGone = (i, txt = 'Partie introuvable.') => i.update({ embeds: [emb('UNO', txt, UNO_BLUE)], components: [] });

async function handleUnoButton(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const uid    = i.user.id;

  // Lobby : rejoindre (WL seulement, les autres sont ajoutes par Mirage)
  if (action === 'join') {
    const g = games.get(parts.slice(2).join('_'));
    if (!g || g.phase !== 'lobby') return i.reply(eph('Ce lobby n\'existe plus.'));
    if (g.players.includes(uid)) return i.reply(eph('T\'es deja dans la partie.'));
    if (g.players.length >= 10) return i.reply(eph('Partie pleine (10 joueurs max).'));
    g.players.push(uid);
    g.t = Date.now();
    await i.update({ embeds: [unoLobbyEmbed(g)], components: unoLobbyRows(parts.slice(2).join('_')) });
    g.hook = i;
    return;
  }

  // Lobby : Mirage ajoute des joueurs (WL ou non)
  if (action === 'addbtn') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply(eph('Ce lobby n\'existe plus.'));
    if (uid !== OWNER_ID) return i.reply(eph('Seul Mirage peut ajouter des joueurs.'));
    const free = 10 - g.players.length;
    if (free <= 0) return i.reply(eph('Partie pleine.'));
    return i.reply({
      content: 'Choisis les joueurs a ajouter (WL ou non).',
      components: [new ActionRowBuilder().addComponents(
        new UserSelectMenuBuilder().setCustomId('uno_add_' + gid).setPlaceholder('Choisir des joueurs...')
          .setMinValues(1).setMaxValues(Math.min(10, free))
      )],
      flags: EPH
    });
  }

  if (action === 'start') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply(eph('Ce lobby n\'existe plus.'));
    if (uid !== OWNER_ID) return i.reply(eph('Seul Mirage peut lancer.'));
    if (g.players.length < 2) return i.reply(eph('Il faut au moins 2 joueurs.'));

    g.deck  = newUnoDeck();
    g.phase = 'game';
    for (const pid of g.players) g.hands[pid] = unoDraw(g, 7);
    let first = g.deck.pop();
    while (first.wild) { g.deck.unshift(first); first = g.deck.pop(); }
    g.discard = [first];
    g.turn = 0;
    g.direction = 1;
    g.t = Date.now();
    await i.update({ embeds: [unoGameEmbed(g)], components: unoPublicRows(gid) });
    g.hook = i;
    g.msg = i.message;
    return unoPing(g);
  }

  // Bouton public "Mes cartes" : seulement le joueur dont c'est le tour
  if (action === 'cards') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'game') return i.reply(eph('Partie introuvable.'));
    if (!g.players.includes(uid)) return i.reply(eph('T\'es pas dans cette partie.'));
    if (uid !== g.players[g.turn]) return i.reply(eph('C\'est pas ton tour.'));

    g.t = Date.now();
    // On acquitte le clic sans toucher au message public (ca garde un lien valide vers lui),
    // puis on envoie la main en message prive.
    await i.deferUpdate();
    g.hook = i;
    const reply = g.pendingWild ? unoColorReply(gid) : unoHandReply(gid, g);
    return i.followUp({ ...reply, flags: EPH });
  }

  // Boutons du message prive
  if (action === 'draw') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'game') return unoGone(i);
    if (uid !== g.players[g.turn] || g.pendingWild) return unoGone(i, 'Ce n\'est plus ton tour.');

    g.t = Date.now();
    const [card] = unoDraw(g, 1);
    g.hands[uid].push(card);
    unoNextTurn(g);
    await i.update({ embeds: [emb('Tu as pioche', 'Tu as pioche **' + unoStr(card) + '**.\nTon tour est termine.', UNO_BLUE)], components: [] });
    return unoRefresh(g, gid);
  }

  if (action === 'play') {
    const cardIdx = parseInt(parts[parts.length - 1]);
    const gid     = parts.slice(2, parts.length - 1).join('_');
    const g       = games.get(gid);
    if (!g || g.phase !== 'game') return unoGone(i);
    if (uid !== g.players[g.turn] || g.pendingWild) return unoGone(i, 'Ce n\'est plus ton tour.');

    const hand = g.hands[uid];
    const card = hand[cardIdx];
    if (!card) return unoGone(i, 'Carte invalide, rouvre ta main avec Mes cartes.');
    if (!unoCanPlay(card, unoTop(g))) return unoGone(i, 'Tu peux pas jouer cette carte, rouvre ta main avec Mes cartes.');

    g.t = Date.now();
    hand.splice(cardIdx, 1);
    g.discard.push(card);

    // Victoire
    if (hand.length === 0) {
      games.delete(gid);
      await unoClearPing(g);
      await i.update({ embeds: [emb('UNO', 'Tu as joue **' + unoStr(card) + '**, ta derniere carte !', UNO_BLUE)], components: [] });
      return pushPublic(g, { embeds: [emb('UNO termine !', '<@' + uid + '> a joue sa derniere carte et remporte la partie !', 0x57F287)], components: [] });
    }

    // Joker : il faut choisir la couleur
    if (card.wild) {
      g.pendingWild = { card, pid: uid };
      await i.update(unoColorReply(gid));
      return unoRefresh(g, gid);
    }

    unoApplyEffect(g, card);
    unoNextTurn(g);
    await i.update({ embeds: [emb('Carte jouee', 'Tu as joue **' + unoStr(card) + '**.', UNO_BLUE)], components: [] });
    return unoRefresh(g, gid);
  }
}

async function handleUnoColor(i, id) {
  const gid = id.replace('uno_color_', '');
  const g   = games.get(gid);
  if (!g || !g.pendingWild) return unoGone(i, 'Rien a choisir pour le moment.');
  if (i.user.id !== g.pendingWild.pid) return i.reply(eph('C\'est pas ton choix.'));

  const color = i.values[0];
  const card  = g.pendingWild.card;
  unoTop(g).c = color;
  delete g.pendingWild;
  g.t = Date.now();
  unoApplyEffect(g, card);
  unoNextTurn(g);
  await i.update({ embeds: [emb('Couleur choisie', 'Tu as joue **' + card.v + '** et choisi ' + color + '.', UNO_BLUE)], components: [] });
  return unoRefresh(g, gid);
}

// Mirage choisit les joueurs a ajouter (menu utilisateurs)
async function handleUnoAdd(i, id) {
  const gid = id.replace('uno_add_', '');
  const g   = games.get(gid);
  if (!g || g.phase !== 'lobby') return i.update({ content: 'Ce lobby n\'existe plus.', components: [] });
  if (i.user.id !== OWNER_ID) return i.reply(eph('Seul Mirage peut ajouter des joueurs.'));

  const added = [], skipped = [];
  for (const u of i.users.values()) {
    if (u.bot || g.players.includes(u.id) || g.players.length >= 10) { skipped.push(u); continue; }
    g.players.push(u.id);
    added.push(u);
  }
  g.t = Date.now();

  let txt = added.length ? 'Ajoutes : ' + added.map(u => '<@' + u.id + '>').join(', ') + '.' : 'Personne d\'ajoute.';
  if (skipped.length) txt += '\nIgnores (bot, deja dans la partie ou partie pleine) : ' + skipped.map(u => '<@' + u.id + '>').join(', ') + '.';
  await i.update({ content: txt, components: [] });
  return pushPublic(g, { embeds: [unoLobbyEmbed(g)], components: unoLobbyRows(gid) });
}

client.login(process.env.TOKEN);
