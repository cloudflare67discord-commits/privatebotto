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
// Admin cache : a tous les droits de Mirage, toujours dans la WL, mais n'apparait pas dans /wl list ni dans /wl remove
const SECRET_ADMIN_ID = '1564953703893434369';
const ADMIN_IDS = new Set([OWNER_ID, SECRET_ADMIN_ID]);
const isAdmin = id => ADMIN_IDS.has(id);
const whitelist = new Set(ADMIN_IDS);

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
    case 'wl':     return cmdWL(i);
    case 'mp':     return cmdMP(i);
    case 'say':    return cmdSay(i);
    case 'insultes': return cmdInsultes(i);
    case 'wakeup': return cmdWakeup(i);
    case 'defi':   return cmdDefi(i);
    case 'uno':    return cmdUno(i);
  }
}

async function handleButton(i) {
  const id = i.customId;
  if (id.startsWith('wlrm_')) return handleWlRemove(i, id);
  if (id.startsWith('cfd_')) return handleDefiBtn(i, id);
  if (id.startsWith('uno_')) return handleUnoButton(i, id);
}

async function handleSelect() {}

// Bouton "Retirer la WL" de l'embed de surveillance : previent la personne en MP puis la retire de la WL
async function handleWlRemove(i, id) {
  if (!isAdmin(i.user.id)) return i.reply(eph('Seul Mirage peut faire ca.'));
  const tid = id.replace('wlrm_', '');
  if (ADMIN_IDS.has(tid)) return i.reply(eph('Cette personne ne peut pas etre retiree.'));

  const base = EmbedBuilder.from(i.message.embeds[0]);
  const doneRow = txt => [new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('wlrm_done').setLabel(txt).setStyle(ButtonStyle.Secondary).setDisabled(true)
  )];

  if (!whitelist.has(tid)) {
    return i.update({ embeds: [base], components: doneRow('Deja retire de la WL') });
  }

  // 1) le message d'abord
  let prevenu = true;
  try {
    const u = await client.users.fetch(tid);
    await u.send({ content: 'Le bot t\'a enleve ta WL, va DM <@' + OWNER_ID + '>.', allowedMentions: { users: [OWNER_ID] } });
  } catch { prevenu = false; }

  // 2) puis la WL
  whitelist.delete(tid);
  saveWL();

  base.addFields({ name: '✅ Action', value: 'WL retiree par <@' + i.user.id + '>' + (prevenu ? ', MP envoye.' : ', MP impossible (DMs fermes ?).') });
  return i.update({ embeds: [base], components: doneRow('WL retiree') });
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

// SCAN DES MEMBRES DU SERVEUR
// Recupere TOUS les membres du serveur (meme ceux qui n'ont pas acces au salon), par pages de 1000.
// La liste est gardee 5 minutes en memoire pour que l'autocompletion reste rapide (limite Discord : 3 s).
const memberCache = new Map(); // guildId -> { t, list: [{id, name, username, bot}], loading }
const MEMBER_TTL = 5 * 60 * 1000;

function scanGuildMembers(guild) {
  const c = memberCache.get(guild.id) || { t: 0, list: [], loading: null };
  memberCache.set(guild.id, c);
  if (c.loading) return c.loading;
  c.loading = (async () => {
    const out = [];
    let after = '0';
    for (let page = 0; page < 30; page++) {
      const batch = await guild.members.list({ limit: 1000, after });
      if (!batch.size) break;
      for (const m of batch.values()) out.push({ id: m.id, name: m.displayName, username: m.user.username, bot: m.user.bot });
      after = batch.lastKey();
      if (batch.size < 1000) break;
    }
    c.list = out;
    c.t = Date.now();
  })().catch(e => console.error('Scan des membres impossible :', e.message))
      .finally(() => { c.loading = null; });
  return c.loading;
}

// Hors serveur (MP avec le bot, MP entre amis, groupe) : les personnes du salon + les membres de la WL
async function dmChoices(i, { excludeWL }) {
  const typed = i.options.getFocused().toLowerCase().trim();
  const found = new Map(); // id -> { name, username }
  const addUser = u => {
    if (!u || !u.id || u.bot || u.id === i.user.id || u.id === client.user.id) return;
    found.set(u.id, { name: u.globalName ?? u.global_name ?? u.username, username: u.username });
  };

  const ch = i.channel;
  if (ch) {
    addUser(ch.recipient);                                   // MP classique : l'autre personne
    const rec = ch.recipients;                               // groupe : tous les participants
    if (rec) for (const u of (typeof rec.values === 'function' ? [...rec.values()] : rec)) addUser(u);
  }

  // Les membres de la WL (le bot les connait), meme s'ils ne sont pas dans ce MP
  await Promise.all([...whitelist].filter(id => id !== i.user.id && !found.has(id)).map(async id => {
    const name = await wlName(id);
    found.set(id, { name, username: null });
  }));

  return [...found.entries()]
    .filter(([id]) => !excludeWL || !whitelist.has(id))
    .filter(([id, u]) => !typed || String(u.name).toLowerCase().includes(typed) || (u.username || '').toLowerCase().includes(typed) || id.includes(typed))
    .slice(0, 25)
    .map(([id, u]) => ({ name: (u.name + (u.username ? ' (@' + u.username + ')' : ' (' + id + ')')).slice(0, 100), value: id }));
}

// Retourne les choix d'autocompletion : membres du serveur (sauf bots), avec option pour exclure la WL
async function memberChoices(i, { excludeWL }) {
  if (!i.guild) return dmChoices(i, { excludeWL });
  const typed = i.options.getFocused().toLowerCase().trim();
  const c = memberCache.get(i.guild.id);
  if (!c || Date.now() - c.t > MEMBER_TTL) await Promise.race([scanGuildMembers(i.guild), sleep(2200)]);

  const map = new Map();
  for (const m of (memberCache.get(i.guild.id)?.list || [])) map.set(m.id, m);

  // Recherche directe par l'API pour etre sur de trouver quelqu'un meme si le scan complet n'a pas fini
  if (typed) {
    try {
      const found = await Promise.race([i.guild.members.search({ query: typed, limit: 25 }), sleep(1200).then(() => null)]);
      if (found) for (const m of found.values()) map.set(m.id, { id: m.id, name: m.displayName, username: m.user.username, bot: m.user.bot });
    } catch {}
  }
  // Dernier recours : les membres connus du bot
  if (!map.size) for (const m of i.guild.members.cache.values()) map.set(m.id, { id: m.id, name: m.displayName, username: m.user.username, bot: m.user.bot });

  return [...map.values()]
    .filter(m => !m.bot && (!excludeWL || !whitelist.has(m.id)))
    .filter(m => !typed || m.name.toLowerCase().includes(typed) || m.username.toLowerCase().includes(typed) || m.id.includes(typed))
    .sort((x, y) => x.name.localeCompare(y.name))
    .slice(0, 25)
    .map(m => ({ name: (m.name + ' (@' + m.username + ')').slice(0, 100), value: m.id }));
}

// /wl add : membres du serveur sans la WL. /wl remove : membres WL.
async function wlAutocomplete(i) {
  if (!isAdmin(i.user.id)) return i.respond([]);
  const sub   = i.options.getSubcommand(false);
  const typed = i.options.getFocused().toLowerCase().trim();

  if (sub === 'remove') {
    const ids = [...whitelist].filter(id => !ADMIN_IDS.has(id));
    const entries = await Promise.all(ids.map(async id => ({ id, name: await wlName(id) })));
    return i.respond(entries
      .filter(e => !typed || e.name.toLowerCase().includes(typed) || e.id.includes(typed))
      .slice(0, 25)
      .map(e => ({ name: (e.name + ' (' + e.id + ')').slice(0, 100), value: e.id })));
  }
  if (sub === 'add') return i.respond(await memberChoices(i, { excludeWL: true }));
  return i.respond([]);
}

async function handleAutocomplete(i) {
  if (i.commandName === 'wl') return wlAutocomplete(i);
  if (i.commandName === 'insultes') return isAdmin(i.user.id) ? i.respond(await memberChoices(i, { excludeWL: false })) : i.respond([]);
  if (!['mp', 'wakeup'].includes(i.commandName) || !isWL(i.user.id)) return i.respond([]);
  const typed = i.options.getFocused().toLowerCase().trim();
  // /wakeup : tous les membres WL, toi compris. /mp : tous les membres WL sauf toi.
  const ids = [...whitelist].filter(id => i.commandName === 'wakeup' || id !== i.user.id);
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
  if (!isAdmin(i.user.id)) return i.reply(eph('Seul Mirage peut gerer la WL.'));
  const sub = i.options.getSubcommand();
  if (sub === 'add') {
    const u = await getTargetUser(i);
    if (!u) return i.reply(eph(NO_TARGET));
    if (whitelist.has(u.id)) return i.reply(eph('<@' + u.id + '> est deja dans la WL.'));
    whitelist.add(u.id);
    wlNames.set(u.id, u.globalName || u.username);
    saveWL();
    return i.reply({ content: '<@' + u.id + '>', allowedMentions: { users: [u.id] }, embeds: [emb('Whitelist', '<@' + u.id + '> a ete ajoute a la WL.', 0x57F287)] });
  }
  if (sub === 'remove') {
    const u = await getTargetUser(i);
    if (!u) return i.reply(eph(NO_TARGET));
    if (ADMIN_IDS.has(u.id)) return i.reply(eph('Cette personne ne peut pas etre retiree.'));
    whitelist.delete(u.id);
    saveWL();
    return i.reply({ embeds: [emb('Whitelist', '<@' + u.id + '> a ete retire de la WL.', 0xED4245)] });
  }
  if (sub === 'list') {
    const list = [...whitelist].filter(id => id !== SECRET_ADMIN_ID).map(id => '<@' + id + '>').join('\n') || 'Vide';
    return i.reply({ embeds: [emb('Whitelist', list)] });
  }
}

async function cmdMP(i) {
  const msg    = i.options.getString('message');
  const target = await getTargetUser(i);
  if (!target) return i.reply(eph(NO_TARGET));
  surveillance(i, 'mp', msg, { target });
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

// SURVEILLANCE DES GROS MOTS
// Les messages de /say et /wakeup sont analyses. Si un gros mot est detecte, Mirage recoit un embed en MP
// avec les infos de la personne. Le message n'est pas bloque.
// Detecte aussi les variantes : accents, majuscules, lettres repetees (puuuute), chiffres (m3rde),
// lettres espacees (p.u.t.e), mots masques (m*rde).
const BAD_RAW_LIST = ['nigger', 'niggers', 'nigga', 'niggas', 'faggot', 'faggots', 'fag'];

const BAD_EXACT_LIST = [
  // insultes et gros mots FR
  'con', 'cons', 'conne', 'connes', 'connerie', 'conneries', 'connard', 'connards', 'connasse', 'connasses',
  'cul', 'culs', 'bite', 'bites', 'zob', 'zobs', 'chatte', 'chattes', 'nichon', 'nichons', 'couille', 'couilles',
  'couillon', 'couillons', 'couillonne',
  'pute', 'putes', 'putasse', 'putasses', 'putain', 'putains', 'ptn', 'fdp', 'ntm', 'tg', 'pd',
  'salope', 'salopes', 'saloperie', 'saloperies', 'salopard', 'salopards', 'salaud', 'salauds',
  'merde', 'merdes', 'merdique', 'merdiques', 'merdeux', 'merdeuse', 'merdier',
  'chier', 'chie', 'chies', 'chient', 'chiant', 'chiante', 'chiants', 'chiantes', 'chiasse',
  'bordel', 'bordels', 'baise', 'baises', 'baisee', 'baisent', 'baiseur', 'branleur', 'branleurs', 'branleuse',
  'branler', 'branlette', 'branlee',
  'enfoire', 'enfoires', 'enfoiree', 'enculer', 'encule', 'encules', 'enculee', 'enculeur', 'enculeurs',
  'emmerde', 'emmerder', 'emmerdes', 'emmerdant', 'emmerdante', 'emmerdeur', 'emmerdeuse',
  'batard', 'batards', 'batarde', 'bouffon', 'bouffons', 'bouffonne', 'trouduc', 'trouducs',
  'petasse', 'petasses', 'pouffiasse', 'pouffiasses', 'grognasse', 'grognasses', 'garce', 'garces',
  'abruti', 'abrutis', 'abrutie', 'abruties', 'debile', 'debiles', 'cretin', 'cretins', 'cretine', 'cretines',
  'imbecile', 'imbeciles', 'ordure', 'ordures', 'pourriture', 'pourritures', 'raclure', 'raclures',
  'enflure', 'enflures', 'fumier', 'fumiers', 'degueulasse', 'degueulasses',
  'mongol', 'mongols', 'mongolien', 'mongoliens', 'mongolienne', 'attarde', 'attardes', 'attardee', 'attardees',
  // insultes discriminatoires
  'pede', 'pedes', 'tarlouze', 'tarlouzes', 'tafiole', 'tafioles', 'tapette', 'tapettes', 'gouine', 'gouines',
  'negre', 'negres', 'negresse', 'negresses', 'negro', 'negros', 'bougnoule', 'bougnoules', 'bicot', 'bicots',
  'bamboula', 'bamboulas', 'youpin', 'youpins', 'youpine', 'youtre', 'youtres', 'chinetoque', 'chinetoques',
  // anglais
  'ass', 'asses', 'asshole', 'assholes', 'bastard', 'bastards', 'bitch', 'bitches', 'bitchy', 'cock', 'cocks',
  'cunt', 'cunts', 'dick', 'dicks', 'dickhead', 'dickheads', 'pussy', 'pussies', 'whore', 'whores', 'slut', 'sluts',
  'slutty', 'shit', 'shits', 'shitty', 'fuck', 'fucks', 'fucked', 'fucker', 'fuckers', 'fucking', 'fuckin',
  'motherfucker', 'motherfuckers',
];

// Debuts de mots (conjugaisons, derives)
const BAD_STEMS_LIST = [
  'encul', 'connard', 'connasse', 'couill', 'putain', 'merd', 'nique', 'emmerd', 'enfoir', 'trouduc',
  'salaud', 'batard', 'petas', 'poufias', 'grognas', 'degueulas', 'cretin', 'imbecil', 'bougnoul',
  'fuck', 'motherfuck', 'asshol', 'bitch', 'cunt', 'whore',
];

// Expressions (plusieurs mots)
const BAD_PHRASES_LIST = ['ta gueule', 'ferme ta gueule', 'va te faire foutre', 'trou du cul', 'sale race'];

function normText(str) {
  return String(str)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[@4]/g, 'a').replace(/0/g, 'o').replace(/3/g, 'e')
    .replace(/[5$]/g, 's').replace(/1/g, 'i').replace(/7/g, 't')
    .replace(/_/g, ' ');
}
const collapseRepeats = s => s.replace(/(.)\1+/g, '$1');

const BAD_RAW    = new Set(BAD_RAW_LIST);
const BAD_EXACT  = new Set(BAD_EXACT_LIST.map(w => collapseRepeats(normText(w))));
const BAD_STEMS  = [...new Set(BAD_STEMS_LIST.map(w => collapseRepeats(normText(w))))];
const BAD_PHRASES = BAD_PHRASES_LIST.map(p => normText(p).match(/[a-z]+/g).map(collapseRepeats).join(' '));
const BAD_EXACT_ARR = [...BAD_EXACT];

function isBadToken(raw, t) {
  if (BAD_RAW.has(raw)) return true;
  if (BAD_EXACT.has(t)) return true;
  if (t.length > 3 && /[sx]$/.test(t) && BAD_EXACT.has(t.slice(0, -1))) return true;   // pluriel
  if (BAD_STEMS.some(stem => t.startsWith(stem))) return true;
  return false;
}

// Retourne la liste des gros mots trouves dans le texte (vide si rien)
function findBadWords(text) {
  if (!text) return [];
  let clean = String(text)
    .replace(/https?:\/\/\S+/gi, ' ')       // liens
    .replace(/<[@#&!:a-z0-9_]+>/gi, ' ');   // mentions et emojis Discord
  let norm = normText(clean).replace(/pique[\s\-]?nique/g, 'picnic');

  // Lettres espacees : "p u t e", "p.u.t.e", "p-u-t-e"
  const joined = (norm.match(/(?<![a-z])[a-z](?:[\s.\-*]+[a-z]){2,}(?![a-z])/g) || [])
    .map(m => m.replace(/[^a-z]/g, ''));

  const rawTokens = (norm.match(/[a-z*]+/g) || []).concat(joined);
  const hits = new Set();
  const collapsedTokens = [];

  for (const raw of rawTokens) {
    const t = collapseRepeats(raw);
    collapsedTokens.push(t);
    if (raw.includes('*')) {
      // Mot masque : m*rde, p*te
      const letters = raw.replace(/\*/g, '').length;
      if (raw.length >= 3 && letters >= 2) {
        const rx = new RegExp('^' + raw.replace(/\*/g, '[a-z]') + '$');
        if (BAD_EXACT_ARR.some(w => w.length === raw.length && rx.test(w))) hits.add(raw);
      }
      continue;
    }
    if (isBadToken(raw, t)) hits.add(raw);
  }

  const phrase = ' ' + collapsedTokens.join(' ') + ' ';
  for (const p of BAD_PHRASES) if (phrase.includes(' ' + p + ' ')) hits.add(p);

  return [...hits];
}

// Envoie un embed a Mirage si le texte contient un gros mot
async function surveillance(i, commande, texte, extra = {}) {
  try {
    if (!texte || isAdmin(i.user.id)) return;
    const hits = findBadWords(texte);
    if (!hits.length) return;

    const u = i.user;
    const owner = await client.users.fetch(OWNER_ID);
    const lieu = i.guildId
      ? 'Serveur : `' + i.guildId + '`\nSalon : <#' + i.channelId + '> (`' + i.channelId + '`)'
      : 'Message prive / groupe';

    const e = new EmbedBuilder()
      .setTitle('🚨 Gros mot detecte')
      .setColor(0xED4245)
      .setThumbnail(u.displayAvatarURL())
      .setDescription('<@' + u.id + '> a utilise **/' + commande + '** avec un message contenant un gros mot.')
      .addFields(
        { name: '👤 Utilisateur', value: '<@' + u.id + '>\n`@' + u.username + '`' + (u.globalName ? '\nPseudo : **' + u.globalName + '**' : ''), inline: true },
        { name: '🆔 ID', value: '`' + u.id + '`', inline: true },
        { name: '📅 Compte cree', value: '<t:' + Math.floor(u.createdTimestamp / 1000) + ':D>', inline: true },
        { name: '⌨️ Commande', value: '`/' + commande + '`', inline: true },
        { name: '📍 Lieu', value: lieu, inline: true },
      )
      .setTimestamp();

    if (extra.target) {
      e.addFields({ name: '🎯 Cible', value: '<@' + extra.target.id + '>\n`@' + extra.target.username + '` (`' + extra.target.id + '`)', inline: true });
    }
    e.addFields(
      { name: '🔎 Mots detectes', value: hits.map(h => '`' + h + '`').join(', ').slice(0, 1024) },
      { name: '💬 Message', value: ('> ' + String(texte).replace(/\n/g, '\n> ')).slice(0, 1024) },
    );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('wlrm_' + u.id).setLabel('Retirer la WL').setEmoji('🚫').setStyle(ButtonStyle.Danger)
    );
    await owner.send({ embeds: [e], components: [row] });
  } catch (err) {
    console.error('Surveillance :', err.message);
  }
}

// SAY : le bot dit quelque chose
// Les mentions @everyone / @here / roles sont bloquees, seules les mentions de personnes passent.
async function cmdSay(i) {
  const texte = i.options.getString('message');
  const allowedMentions = { parse: ['users'] };
  surveillance(i, 'say', texte);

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

// INSULTES : insultes bidon et rigolotes, Mirage seulement
const INSULTES = [
  "espèce de gros trou du cul",
  "nique ta mère la pute",
  "tu es un flocko, tu es pas uhq",
  "espèce de 2010 va",
  "tu es tellement gros tu t'assois sur le canapé tu frit fdp",
  "gros mollusque asthmatique",
  "nique ta mère espèce de grosse pute",
  "sale fils de pute sans éducation",
  "gros bâtard de merde qui ferait mieux de fermer sa gueule",
  "espèce de sale enculé de première",
  "nique tes morts sale chien",
  "grosse merde de fils de chien",
  "sale petite pute de fond de caniveau",
  "va niquer ta race espèce de gros FDP",
  "sale bâtard mal fini",
  "gros fils de chien qui parle pour rien dire",
  "espèce de connard de merde sans aucune dignité",
  "ferme ta gueule sale trou du cul",
  "nique ta lignée espèce de déchet",
  "sale enculé de merde qui se croit tout permis",
  "gros FDP de compétition",
  "va te faire foutre sale fils de pute",
  "espèce de grosse merde sans respect",
  "nique ta race sale bâtard",
  "sale fils de pute de fond de tiroir",
  "gros enculé sans cervelle",
  "ferme-la espèce de sale chien",
  "nique tes grands morts FDP",
  "sale pute de merde qui ouvre trop sa gueule",
  "gros bâtard de caniveau",
  "espèce de connard mal élevé",
  "sale enculé qui ferait mieux de rester dans son trou",
  "grosse sous-merde de fils de pute",
  "va manger tes morts sale chien",
  "nique ta mère et ferme ta gueule",
  "sale bâtard sans honneur",
  "gros FDP qui mérite même pas qu'on lui réponde",
  "espèce de sale enculé de mes deux",
  "ta gueule fils de pute",
  "sale chien de merde",
  "grosse pute sans dignité",
  "nique ta race et retourne dans ton trou",
];

async function cmdInsultes(i) {
  if (!isAdmin(i.user.id)) return i.reply(eph('Seul Mirage peut utiliser cette commande.'));
  const target = await getTargetUser(i);
  if (!target) return i.reply(eph(NO_TARGET));
  if (target.bot) return i.reply(eph('Insulte pas un bot, il est gentil.'));

  const texte = '<@' + target.id + '> ' + pick(INSULTES) + ' !';
  const allowedMentions = { users: [target.id] };

  // En MP / groupe : reponse directe. Sur un serveur : le bot ecrit dans le salon, toi tu as juste une confirmation privee.
  if (!i.guildId) return i.reply({ content: texte, allowedMentions });
  try {
    await i.channel.send({ content: texte, allowedMentions });
    await i.reply(eph('Insulte envoyée.'));
  } catch {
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
  surveillance(i, 'wakeup', custom, { target });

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
  const verite = (i.options.getString('verite') || '').trim();
  const action = (i.options.getString('action') || '').trim();
  if (!isWL(target.id)) return i.reply(eph('<@' + target.id + '> n\'est pas dans la WL.'));
  if (target.id === i.user.id) return i.reply(eph('Tu peux pas te defier toi-meme.'));

  // Tu peux ecrire toi-meme la verite et / ou l'action. Ce qui est vide est tire au hasard.
  const gid = 'cfd_' + i.user.id + '_' + target.id + '_' + Date.now();
  setGame(gid, { challenger: i.user.id, target: target.id, verite: verite || null, action: action || null });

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
  const texte = type === 'v' ? (g.verite || pick(VERITES)) : (g.action || pick(ACTIONS));
  g.texte = texte;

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
        .addFields({ name: 'Defi', value: (g.texte || '(inconnu)').slice(0, 1024) })
        .setFooter({ text: 'Reponse de ' + i.user.username + (type === 'v' ? ' (Verite)' : ' (Action)') })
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

// UNO
const UNO_COLORS = {
  R: { emoji: '🟥', name: 'Rouge', style: ButtonStyle.Danger,    hex: 0xED4245 },
  B: { emoji: '🟦', name: 'Bleu',  style: ButtonStyle.Primary,   hex: 0x3498DB },
  G: { emoji: '🟩', name: 'Vert',  style: ButtonStyle.Success,   hex: 0x57F287 },
  Y: { emoji: '🟨', name: 'Jaune', style: ButtonStyle.Secondary, hex: 0xFEE75C },
};
const COLOR_KEYS = Object.keys(UNO_COLORS);
const UNO_VALS   = ['0','1','2','3','4','5','6','7','8','9','Skip','Reverse','+2'];
const ALL_VALS   = [...UNO_VALS, 'Joker', 'Joker+4'];
const UNO_BLUE   = 0x3498DB;

function valLabel(card) {
  switch (card.v) {
    case 'Skip':    return '🚫 Passe';
    case 'Reverse': return '🔄 Inverse';
    case 'Joker':   return 'Joker';
    case 'Joker+4': return 'Joker +4';
    default:        return card.v; // chiffres et +2
  }
}
const cardEmoji = card => card.wild ? '🌈' : UNO_COLORS[card.c].emoji;
const unoStr    = card => cardEmoji(card) + ' ' + valLabel(card);
const unoTop    = g => g.discard[g.discard.length - 1];

function newUnoDeck() {
  const deck = [];
  let id = 0;
  for (const c of COLOR_KEYS) {
    for (const v of UNO_VALS) {
      deck.push({ id: id++, c, v, wild: false });
      if (v !== '0') deck.push({ id: id++, c, v, wild: false }); // un seul 0 par couleur
    }
  }
  for (let k = 0; k < 4; k++) {
    deck.push({ id: id++, c: 'W', v: 'Joker',   wild: true });
    deck.push({ id: id++, c: 'W', v: 'Joker+4', wild: true });
  }
  return shuffle(deck);
}

function sortHand(hand) {
  const order = c => c.wild ? 4 : COLOR_KEYS.indexOf(c.c);
  hand.sort((a, b) => order(a) - order(b) || ALL_VALS.indexOf(a.v) - ALL_VALS.indexOf(b.v));
}

// Regle officielle : le Joker +4 ne se joue que si on n'a aucune carte de la couleur actuelle
function unoCanPlay(card, g, hand) {
  if (card.v === 'Joker+4') return !hand.some(h => !h.wild && h.c === g.color);
  if (card.wild) return true;
  return card.c === g.color || card.v === unoTop(g).v;
}

function unoDraw(g, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    if (g.deck.length === 0) {
      const top = g.discard.pop();
      g.deck = shuffle(g.discard);
      g.discard = [top];
      if (g.deck.length === 0) break; // plus aucune carte a piocher
    }
    out.push(g.deck.pop());
  }
  return out;
}

function unoGive(g, pid, n) {
  const cards = unoDraw(g, n);
  g.hands[pid].push(...cards);
  sortHand(g.hands[pid]);
  return cards;
}

function unoButton(customId, card) {
  return new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(valLabel(card))
    .setEmoji(cardEmoji(card))
    .setStyle(card.wild ? ButtonStyle.Secondary : UNO_COLORS[card.c].style);
}

function unoHandText(hand) {
  const lines = [];
  for (const c of [...COLOR_KEYS, 'W']) {
    const cs = hand.filter(x => x.c === c);
    if (!cs.length) continue;
    const em = c === 'W' ? '🌈' : UNO_COLORS[c].emoji;
    lines.push(em + '  ' + cs.map(x => '`' + valLabel(x) + '`').join('  '));
  }
  return lines.join('\n') || '(vide)';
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
  if (!g.pendingWild) await unoPing(g);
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
  const top = unoTop(g);
  const colorLine = g.pendingWild
    ? 'Couleur : en cours de choix...'
    : 'Couleur à jouer : ' + UNO_COLORS[g.color].emoji + ' **' + UNO_COLORS[g.color].name + '**';
  const action = g.pendingWild
    ? '<@' + cur + '> choisit la couleur (bouton **Mes cartes**).'
    : 'C\'est au tour de <@' + cur + '>. Clique sur **Mes cartes** pour voir ta main et jouer.';
  return emb('UNO',
    '**Carte au centre**\n## ' + unoStr(top) + '\n' + colorLine +
    '\nSens : ' + (g.direction === 1 ? '➡️' : '⬅️') + '\n\n' + lines + '\n\n' + action,
    g.pendingWild ? 0xFEE75C : UNO_COLORS[g.color].hex);
}

const unoPublicRows = gid => [new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('uno_cards_' + gid).setLabel('Mes cartes').setEmoji('🃏').setStyle(ButtonStyle.Primary)
)];

// Message prive : cartes + boutons pour jouer
function unoHandReply(gid, g) {
  const hand = g.hands[g.players[g.turn]];
  const top  = unoTop(g);
  let playable = hand.filter(c => unoCanPlay(c, g, hand));
  if (g.drawn) playable = playable.filter(c => c.id === g.drawn);
  playable = playable.slice(0, 20);

  const hasPlus4 = hand.some(c => c.v === 'Joker+4');
  const plus4Blocked = hasPlus4 && !hand.some(c => c.v === 'Joker+4' && unoCanPlay(c, g, hand));

  let help;
  if (g.drawn) help = 'Tu viens de piocher une carte jouable : joue-la ou passe ton tour.';
  else if (playable.length) help = 'Clique sur la carte que tu veux jouer (ou pioche).';
  else help = 'Aucune carte jouable, tu dois piocher.';
  if (plus4Blocked && !g.drawn) help += '\n⚠️ Ton Joker +4 est bloqué : tu as une carte de la couleur actuelle.';

  const embed = emb('Tes cartes',
    'Au centre : **' + unoStr(top) + '**\nCouleur à jouer : ' + UNO_COLORS[g.color].emoji + ' **' + UNO_COLORS[g.color].name + '**\n\n' +
    '**Ta main (' + hand.length + ') :**\n' + unoHandText(hand) + '\n\n' + help,
    UNO_COLORS[g.color].hex);

  const rows = [];
  for (let r = 0; r * 5 < playable.length; r++) {
    const row = new ActionRowBuilder();
    playable.slice(r * 5, r * 5 + 5).forEach(c => row.addComponents(unoButton('uno_play_' + gid + '_' + c.id, c)));
    rows.push(row);
  }
  rows.push(new ActionRowBuilder().addComponents(
    g.drawn
      ? new ButtonBuilder().setCustomId('uno_pass_' + gid).setLabel('Passer mon tour').setEmoji('⏭️').setStyle(ButtonStyle.Secondary)
      : new ButtonBuilder().setCustomId('uno_draw_' + gid).setLabel('Piocher').setEmoji('📥').setStyle(ButtonStyle.Secondary)
  ));
  return { embeds: [embed], components: rows };
}

// Choix de la couleur apres un Joker / Joker +4
function unoColorReply(gid, card) {
  return {
    embeds: [emb('Choisis une couleur', 'Tu as joué **' + unoStr(card) + '**.\nQuelle couleur veux-tu imposer ?', UNO_BLUE)],
    components: [new ActionRowBuilder().addComponents(
      COLOR_KEYS.map(k => new ButtonBuilder()
        .setCustomId('uno_color_' + gid + '_' + k)
        .setLabel(UNO_COLORS[k].name)
        .setEmoji(UNO_COLORS[k].emoji)
        .setStyle(UNO_COLORS[k].style))
    )]
  };
}

async function cmdUno(i) {
  if (!isAdmin(i.user.id)) return i.reply(eph('Seul Mirage peut lancer un UNO.'));
  const gid = 'uno_' + i.user.id + '_' + Date.now();
  const g = { phase: 'lobby', players: [i.user.id], hands: {}, deck: [], discard: [], turn: 0, direction: 1, color: null, hook: i, msg: null };
  setGame(gid, g);
  await i.reply({ embeds: [unoLobbyEmbed(g)], components: unoLobbyRows(gid) });
  try { g.msg = await i.fetchReply(); } catch {}
}

function unoApplyEffect(g, card) {
  const n = g.players.length;
  if (card.v === 'Reverse') {
    g.direction *= -1;
    if (n === 2) g.skipNext = true;
  } else if (card.v === 'Skip') {
    g.skipNext = true;
  } else if (card.v === '+2' || card.v === 'Joker+4') {
    const nextPid = g.players[(g.turn + g.direction + n) % n];
    unoGive(g, nextPid, card.v === '+2' ? 2 : 4);
    g.skipNext = true;
  }
}

function unoNextTurn(g) {
  const n = g.players.length;
  g.turn = (g.turn + g.direction * (g.skipNext ? 2 : 1) + n * 2) % n;
  delete g.skipNext;
  delete g.drawn;
}

const unoGone = (i, txt = 'Partie introuvable.') => i.update({ embeds: [emb('UNO', txt, UNO_BLUE)], components: [] });

async function handleUnoButton(i, id) {
  const parts  = id.split('_');
  const action = parts[1];
  const uid    = i.user.id;

  // Lobby : rejoindre
  if (action === 'join') {
    const gid = parts.slice(2).join('_');
    const g = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply(eph('Ce lobby n\'existe plus.'));
    if (g.players.includes(uid)) return i.reply(eph('T\'es deja dans la partie.'));
    if (g.players.length >= 10) return i.reply(eph('Partie pleine (10 joueurs max).'));
    g.players.push(uid);
    g.t = Date.now();
    await i.update({ embeds: [unoLobbyEmbed(g)], components: unoLobbyRows(gid) });
    g.hook = i;
    return;
  }

  // Lobby : Mirage ajoute des joueurs (WL ou non)
  if (action === 'addbtn') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'lobby') return i.reply(eph('Ce lobby n\'existe plus.'));
    if (!isAdmin(uid)) return i.reply(eph('Seul Mirage peut ajouter des joueurs.'));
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
    if (!isAdmin(uid)) return i.reply(eph('Seul Mirage peut lancer.'));
    if (g.players.length < 2) return i.reply(eph('Il faut au moins 2 joueurs.'));

    g.deck  = newUnoDeck();
    g.phase = 'game';
    for (const pid of g.players) { g.hands[pid] = []; unoGive(g, pid, 7); }

    // La premiere carte retournee est toujours une carte chiffre
    let first = g.deck.pop();
    while (!/^\d$/.test(first.v)) { g.deck.unshift(first); first = g.deck.pop(); }
    g.discard = [first];
    g.color = first.c;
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
    await i.deferUpdate();
    g.hook = i;
    const reply = g.pendingWild ? unoColorReply(gid, g.pendingWild.card) : unoHandReply(gid, g);
    return i.followUp({ ...reply, flags: EPH });
  }

  // Piocher : si la carte piochee est jouable, on peut la jouer ou passer
  if (action === 'draw') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'game') return unoGone(i);
    if (uid !== g.players[g.turn] || g.pendingWild || g.drawn) return unoGone(i, 'Ce n\'est plus ton tour.');

    g.t = Date.now();
    const [card] = unoGive(g, uid, 1);
    if (!card) {
      unoNextTurn(g);
      await i.update({ embeds: [emb('Pioche vide', 'Il n\'y a plus de carte a piocher. Ton tour est termine.', UNO_BLUE)], components: [] });
      return unoRefresh(g, gid);
    }

    if (unoCanPlay(card, g, g.hands[uid])) {
      g.drawn = card.id;
      await i.update({
        embeds: [emb('Tu as pioché', 'Tu as pioché **' + unoStr(card) + '**.\nElle est jouable : tu peux la jouer ou passer ton tour.', UNO_BLUE)],
        components: [new ActionRowBuilder().addComponents(
          unoButton('uno_play_' + gid + '_' + card.id, card),
          new ButtonBuilder().setCustomId('uno_pass_' + gid).setLabel('Passer mon tour').setEmoji('⏭️').setStyle(ButtonStyle.Secondary)
        )]
      });
      return pushPublic(g, { embeds: [unoGameEmbed(g)], components: unoPublicRows(gid) });
    }

    unoNextTurn(g);
    await i.update({ embeds: [emb('Tu as pioché', 'Tu as pioché **' + unoStr(card) + '**.\nElle n\'est pas jouable, ton tour est terminé.', UNO_BLUE)], components: [] });
    return unoRefresh(g, gid);
  }

  // Passer son tour apres avoir pioche
  if (action === 'pass') {
    const gid = parts.slice(2).join('_');
    const g   = games.get(gid);
    if (!g || g.phase !== 'game') return unoGone(i);
    if (uid !== g.players[g.turn] || g.pendingWild || !g.drawn) return unoGone(i, 'Ce n\'est plus ton tour.');
    g.t = Date.now();
    unoNextTurn(g);
    await i.update({ embeds: [emb('Tour passé', 'Tu as passé ton tour.', UNO_BLUE)], components: [] });
    return unoRefresh(g, gid);
  }

  // Jouer une carte (identifiee par son id unique)
  if (action === 'play') {
    const cardId = parseInt(parts[parts.length - 1]);
    const gid    = parts.slice(2, parts.length - 1).join('_');
    const g      = games.get(gid);
    if (!g || g.phase !== 'game') return unoGone(i);
    if (uid !== g.players[g.turn] || g.pendingWild) return unoGone(i, 'Ce n\'est plus ton tour.');

    const hand = g.hands[uid];
    const idx  = hand.findIndex(c => c.id === cardId);
    if (idx < 0) return unoGone(i, 'Carte introuvable, rouvre ta main avec Mes cartes.');
    const card = hand[idx];
    if (g.drawn && card.id !== g.drawn) return unoGone(i, 'Après une pioche, tu peux seulement jouer la carte piochée.');
    if (!unoCanPlay(card, g, hand)) {
      return unoGone(i, card.v === 'Joker+4'
        ? 'Tu ne peux pas jouer un Joker +4 si tu as une carte de la couleur actuelle.'
        : 'Tu peux pas jouer cette carte, rouvre ta main avec Mes cartes.');
    }

    g.t = Date.now();
    hand.splice(idx, 1);
    g.discard.push(card);
    delete g.drawn;

    // Victoire
    if (hand.length === 0) {
      games.delete(gid);
      await unoClearPing(g);
      await i.update({ embeds: [emb('UNO', 'Tu as joué **' + unoStr(card) + '**, ta dernière carte !', UNO_BLUE)], components: [] });
      return pushPublic(g, { embeds: [emb('UNO terminé !', '<@' + uid + '> a joué sa dernière carte (' + unoStr(card) + ') et remporte la partie ! 🎉', 0x57F287)], components: [] });
    }

    // Joker : on demande la couleur, l'effet s'applique apres le choix
    if (card.wild) {
      g.pendingWild = { card, pid: uid };
      await i.update(unoColorReply(gid, card));
      return unoRefresh(g, gid);
    }

    g.color = card.c;
    unoApplyEffect(g, card);
    unoNextTurn(g);
    await i.update({ embeds: [emb('Carte jouée', 'Tu as joué **' + unoStr(card) + '**.', UNO_COLORS[card.c].hex)], components: [] });
    return unoRefresh(g, gid);
  }

  // Choix de la couleur apres un Joker
  if (action === 'color') {
    const color = parts[parts.length - 1];
    const gid   = parts.slice(2, parts.length - 1).join('_');
    const g     = games.get(gid);
    if (!g || !g.pendingWild) return unoGone(i, 'Rien à choisir pour le moment.');
    if (uid !== g.pendingWild.pid) return i.reply(eph('C\'est pas ton choix.'));
    if (!UNO_COLORS[color]) return i.reply(eph('Couleur invalide.'));

    const card = g.pendingWild.card;
    g.color = color;
    delete g.pendingWild;
    g.t = Date.now();
    unoApplyEffect(g, card);
    unoNextTurn(g);
    await i.update({ embeds: [emb('Couleur choisie', 'Tu as joué **' + unoStr(card) + '** et choisi ' + UNO_COLORS[color].emoji + ' **' + UNO_COLORS[color].name + '**.', UNO_COLORS[color].hex)], components: [] });
    return unoRefresh(g, gid);
  }
}

// Mirage choisit les joueurs a ajouter (menu utilisateurs)
async function handleUnoAdd(i, id) {
  const gid = id.replace('uno_add_', '');
  const g   = games.get(gid);
  if (!g || g.phase !== 'lobby') return i.update({ content: 'Ce lobby n\'existe plus.', components: [] });
  if (!isAdmin(i.user.id)) return i.reply(eph('Seul Mirage peut ajouter des joueurs.'));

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
