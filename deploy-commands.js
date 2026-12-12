require('dotenv').config();
const { REST, Routes, SlashCommandBuilder, ApplicationIntegrationType, InteractionContextType } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('wl')
    .setDescription('Gérer la whitelist (Owner seulement)')
    .addSubcommand(s => s.setName('add').setDescription('Ajouter un membre à la WL').addStringOption(o => o.setName('user').setDescription('Membre du serveur (sans la WL)').setRequired(true).setAutocomplete(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Retirer un membre de la WL').addStringOption(o => o.setName('user').setDescription('Membre de la WL').setRequired(true).setAutocomplete(true)))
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
    .setName('defi')
    .setDescription('Action ou Vérité, avec tes propres défis si tu veux')
    .addUserOption(o => o.setName('user').setDescription('Qui tu défies').setRequired(true))
    .addStringOption(o => o.setName('verite').setDescription('Ta question Vérité (vide = au hasard)').setRequired(false).setMaxLength(500))
    .addStringOption(o => o.setName('action').setDescription('Ton défi Action (vide = au hasard)').setRequired(false).setMaxLength(500)),

  new SlashCommandBuilder()
    .setName('insultes')
    .setDescription('Envoyer une insulte bidon à quelqu\'un (Owner seulement)')
    .addStringOption(o => o.setName('user').setDescription('Membre du serveur à insulter').setRequired(true).setAutocomplete(true)),

  new SlashCommandBuilder().setName('uno').setDescription('Lancer une partie de UNO (Owner seulement)'),
]
  // Utilisables partout : serveurs, MP avec le bot, MP / groupes entre amis (installation sur le compte)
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

    // 2. Enregistre les nouvelles commandes en global (remplace toute l'ancienne liste)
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
