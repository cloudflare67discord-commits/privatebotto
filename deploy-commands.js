require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [

  // Utilitaires
  new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Latence du bot'),

  new SlashCommandBuilder()
    .setName('wl')
    .setDescription('Gérer la whitelist (Owner Bot Seulement.)')
    .addSubcommand(s => s.setName('add').setDescription('Ajouter un membre')
      .addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Retirer un membre')
      .addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Voir la liste')),

  new SlashCommandBuilder()
    .setName('mp')
    .setDescription('Envoyer un MP à un membre WL via le bot')
    .addUserOption(o => o.setName('user').setDescription('Destinataire').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

  // Coins
  new SlashCommandBuilder()
    .setName('coin')
    .setDescription('Voir ton solde de coins'),

  new SlashCommandBuilder()
    .setName('addcoins')
    .setDescription('Ajouter des coins à un membre (Owner Bot Seulement.)')
    .addUserOption(o => o.setName('user').setDescription('Membre').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('delcoins')
    .setDescription('Retirer des coins à un membre (Owner Bot Seulement.)')
    .addUserOption(o => o.setName('user').setDescription('Membre').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),

  // Boutique
  new SlashCommandBuilder()
    .setName('boutique')
    .setDescription('Voir la boutique et dépenser tes coins'),

  // Jeux
  new SlashCommandBuilder()
    .setName('blackjack')
    .setDescription('Jouer au Blackjack')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins (optionnel)').setMinValue(1)),

  new SlashCommandBuilder()
    .setName('mines')
    .setDescription('Mines : trouve les cases sûres')
    .addIntegerOption(o => o.setName('bombes').setDescription('Nombre de bombes (1-20, défaut 5)').setMinValue(1).setMaxValue(20))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins (optionnel)').setMinValue(1)),

  new SlashCommandBuilder()
    .setName('slot')
    .setDescription('Machine à sous')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins (optionnel)').setMinValue(1)),

  new SlashCommandBuilder()
    .setName('rps')
    .setDescription('Pierre Feuille Ciseaux')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire (vide = contre le bot)'))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins (vs bot seulement)').setMinValue(1)),

  new SlashCommandBuilder()
    .setName('defi')
    .setDescription('Action ou Vérité')
    .addUserOption(o => o.setName('user').setDescription('Qui tu défies').setRequired(true)),

  new SlashCommandBuilder()
    .setName('pile')
    .setDescription('Pile ou Face'),

  new SlashCommandBuilder()
    .setName('8ball')
    .setDescription('Boule magique')
    .addStringOption(o => o.setName('question').setDescription('Ta question').setRequired(true)),

  new SlashCommandBuilder()
    .setName('pendu')
    .setDescription('Jeu du pendu (solo)'),

  new SlashCommandBuilder()
    .setName('tictactoe')
    .setDescription('Morpion')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire').setRequired(true)),

  new SlashCommandBuilder()
    .setName('memory')
    .setDescription('Jeu de mémoire : retrouve les paires'),

  new SlashCommandBuilder()
    .setName('shifumi_tournament')
    .setDescription('Tournoi Pierre Feuille Ciseaux en bracket')
    .addUserOption(o => o.setName('j2').setDescription('Joueur 2').setRequired(true))
    .addUserOption(o => o.setName('j3').setDescription('Joueur 3').setRequired(false))
    .addUserOption(o => o.setName('j4').setDescription('Joueur 4').setRequired(false)),

  // Casino
  new SlashCommandBuilder()
    .setName('roulette')
    .setDescription('Roulette casino animée')
    .addStringOption(o => o.setName('type')
      .setDescription('Type de pari')
      .setRequired(true)
      .addChoices(
        { name: '🔴 Rouge', value: 'rouge' },
        { name: '⚫ Noir', value: 'noir' },
        { name: '2️⃣ Pair', value: 'pair' },
        { name: '1️⃣ Impair', value: 'impair' },
        { name: '🎯 Numéro exact (0-36)', value: 'numero' },
      ))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setMinValue(1))
    .addIntegerOption(o => o.setName('numero').setDescription('Numéro exact (si type = numero)').setMinValue(0).setMaxValue(36)),

  new SlashCommandBuilder()
    .setName('crash')
    .setDescription('Crash : encaisse avant que la fusée explose !')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins (optionnel)').setMinValue(1)),

  new SlashCommandBuilder()
    .setName('baccarat')
    .setDescription('Baccarat : Player, Banker ou Tie')
    .addStringOption(o => o.setName('pari')
      .setDescription('Sur quoi tu mises')
      .setRequired(true)
      .addChoices(
        { name: '👤 Player', value: 'player' },
        { name: '🏦 Banker', value: 'banker' },
        { name: '🤝 Tie', value: 'tie' },
      ))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins (optionnel)').setMinValue(1)),

  // UNO
  new SlashCommandBuilder()
    .setName('uno')
    .setDescription('Lancer une partie de UNO jusqu\'à 6 joueurs (Owner Bot Seulement.)'),

].map(c => c.toJSON());

const rest = new REST().setToken(process.env.TOKEN);
(async () => {
  try {
    console.log('Déploiement des commandes...');
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
    console.log('OK !');
  } catch (e) { console.error(e); }
})();
