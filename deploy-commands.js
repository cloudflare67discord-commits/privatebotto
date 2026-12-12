require('dotenv').config();
const { REST, Routes, SlashCommandBuilder, ApplicationIntegrationType, InteractionContextType } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('wl')
    .setDescription('Gérer la whitelist (Owner seulement)')
    .addSubcommand(s => s.setName('add').setDescription('Ajouter un membre à la WL').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Retirer un membre de la WL').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Voir la liste WL')),

  new SlashCommandBuilder()
    .setName('mp')
    .setDescription('Envoyer un MP à un membre WL via le bot')
    .addStringOption(o => o.setName('user').setDescription('Destinataire (liste des membres WL)').setRequired(true).setAutocomplete(true))
    .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

  new SlashCommandBuilder()
    .setName('say')
    .setDescription('Faire dire quelque chose au bot')
    .addStringOption(o => o.setName('message').setDescription('Ce que le bot doit dire').setRequired(true).setMaxLength(2000)),

  new SlashCommandBuilder()
    .setName('wakeup')
    .setDescription('Réveiller quelqu\'un : MP pendant 30 secondes')
    .addStringOption(o => o.setName('user').setDescription('Le membre à wakeup (liste des membres WL)').setRequired(true).setAutocomplete(true))
    .addStringOption(o => o.setName('message').setDescription('Message personnalisé (optionnel)').setRequired(false).setMaxLength(2000)),

  new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('Boule magique')
    .addStringOption(o => o.setName('question').setDescription('Ta question').setRequired(true)),

  new SlashCommandBuilder()
    .setName('defi')
    .setDescription('Action ou Vérité')
    .addUserOption(o => o.setName('user').setDescription('Qui tu défies').setRequired(true)),

  new SlashCommandBuilder()
    .setName('chifoumi')
    .setDescription('Pierre Feuille Ciseaux')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire (vide = contre le bot)').setRequired(false)),

  new SlashCommandBuilder().setName('blackjack').setDescription('Blackjack'),
  new SlashCommandBuilder().setName('slot').setDescription('Machine à sous'),

  new SlashCommandBuilder()
    .setName('mines')
    .setDescription('Mines : trouve les cases sûres')
    .addIntegerOption(o => o.setName('bombes').setDescription('Nombre de bombes (défaut 4)').setMinValue(1).setMaxValue(15).setRequired(false)),

  new SlashCommandBuilder()
    .setName('roulette')
    .setDescription('Roulette')
    .addStringOption(o => o.setName('pari').setDescription('rouge / noir / vert / numéro de 1 à 36').setRequired(true)),

  new SlashCommandBuilder()
    .setName('coin')
    .setDescription('Pari sur Pile ou Face')
    .addStringOption(o => o.setName('choix').setDescription('pile ou face').setRequired(true)
      .addChoices({ name: 'Pile', value: 'pile' }, { name: 'Face', value: 'face' })),

  new SlashCommandBuilder().setName('crash').setDescription('Crash : encaisse avant que ça crash'),

  new SlashCommandBuilder()
    .setName('diceduel')
    .setDescription('Duel de dés contre un ami')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire').setRequired(true)),

  new SlashCommandBuilder().setName('uno').setDescription('Lancer une partie de UNO (Owner seulement)'),

  new SlashCommandBuilder()
    .setName('tictactoe')
    .setDescription('Morpion 3x3')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire').setRequired(true)),

  new SlashCommandBuilder().setName('pendu').setDescription('Jeu du pendu solo'),
  new SlashCommandBuilder().setName('memory').setDescription('Jeu de mémoire, trouve les 8 paires'),
]
  // Utilisables partout : serveurs, MP avec le bot, MP / groupes entre amis (installation sur le compte, comme Koya)
  .map(c => c
    .setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall)
    .setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel)
    .toJSON());

const rest = new REST().setToken(process.env.TOKEN);

(async () => {
  try {
    // 1. Supprime les anciennes commandes de serveur (guilde) qui trainent, sur tous les serveurs du bot
    const guilds = await rest.get(Routes.userGuilds());
    for (const gd of guilds) {
      await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, gd.id), { body: [] });
      console.log('Anciennes commandes supprimées sur le serveur : ' + gd.name);
    }

    // 2. Enregistre les nouvelles commandes en global
    console.log('Déploiement des commandes...');
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });

    // 3. Affiche ce que Discord a réellement enregistré
    const registered = await rest.get(Routes.applicationCommands(process.env.CLIENT_ID));
    console.log('OK ! Commandes enregistrées :');
    for (const c of registered) {
      const opts = (c.options || []).map(o => o.name).join(', ');
      console.log(' /' + c.name + (opts ? '  (options : ' + opts + ')' : ''));
    }
  } catch (e) { console.error(e); }
})();
