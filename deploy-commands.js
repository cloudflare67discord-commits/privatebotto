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
    .setName('clear-message')
    .setDescription('Supprimer les derniers messages du bot dans ce salon (Owner seulement)')
    .addIntegerOption(o => o.setName('nombre').setDescription('Combien de messages (défaut 20, max 100)').setMinValue(1).setMaxValue(100).setRequired(false)),

  new SlashCommandBuilder()
    .setName('defi')
    .setDescription('Action ou Vérité, ou un défi de ton choix')
    .addUserOption(o => o.setName('user').setDescription('Qui tu défies').setRequired(true))
    .addStringOption(o => o.setName('defi').setDescription('Ton défi (vide = Action ou Vérité au hasard)').setRequired(false).setMaxLength(500)),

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
