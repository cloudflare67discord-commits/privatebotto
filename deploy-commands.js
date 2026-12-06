require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  // Utilitaires
  new SlashCommandBuilder().setName('wl')
    .setDescription('Gérer la whitelist')
    .addSubcommand(s => s.setName('add').setDescription('Ajouter').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Retirer').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Voir la WL')),
  new SlashCommandBuilder().setName('mp')
    .setDescription('Envoyer un MP à un membre WL via le bot')
    .addUserOption(o => o.setName('user').setDescription('Destinataire').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

  // Coins & boutique
  new SlashCommandBuilder().setName('coin').setDescription('Voir ton solde de coins'),
  new SlashCommandBuilder().setName('boutique').setDescription('Ouvrir la boutique'),
  new SlashCommandBuilder().setName('add-coins')
    .setDescription('Ajouter des coins à quelqu\'un (Mirage seulement)')
    .addUserOption(o => o.setName('user').setDescription('Joueur').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName('del-coins')
    .setDescription('Retirer des coins à quelqu\'un (Mirage seulement)')
    .addUserOption(o => o.setName('user').setDescription('Joueur').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),

  // Jeux solo / versus
  new SlashCommandBuilder().setName('blackjack').setDescription('Jouer au Blackjack (mise coins)'),
  new SlashCommandBuilder().setName('mines')
    .setDescription('Mines : trouve les cases sûres (mise coins)')
    .addIntegerOption(o => o.setName('bombes').setDescription('Nombre de bombes (1-20, défaut 5)').setMinValue(1).setMaxValue(20)),
  new SlashCommandBuilder().setName('slot').setDescription('Machine à sous (mise coins)'),
  new SlashCommandBuilder().setName('roulette').setDescription('Roulette casino (mise coins)'),
  new SlashCommandBuilder().setName('chifoumi')
    .setDescription('Pierre Feuille Ciseaux')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire (vide = contre le bot)')),
  new SlashCommandBuilder().setName('defi')
    .setDescription('Action ou Vérité')
    .addUserOption(o => o.setName('user').setDescription('Qui tu défies').setRequired(true)),
  new SlashCommandBuilder().setName('pile-ou-face').setDescription('Pile ou Face'),
  new SlashCommandBuilder().setName('des')
    .setDescription('Lancer des dés')
    .addIntegerOption(o => o.setName('nombre').setDescription('Nombre de dés').setMinValue(1).setMaxValue(10))
    .addIntegerOption(o => o.setName('faces').setDescription('Faces par dé (défaut 6)').setMinValue(2).setMaxValue(100)),
  new SlashCommandBuilder().setName('8ball')
    .setDescription('Boule magique')
    .addStringOption(o => o.setName('question').setDescription('Ta question').setRequired(true)),
  new SlashCommandBuilder().setName('pendu').setDescription('Jeu du pendu (solo)'),
  new SlashCommandBuilder().setName('tictactoe')
    .setDescription('Morpion')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire').setRequired(true)),
  new SlashCommandBuilder().setName('memory').setDescription('Jeu de mémoire : retrouve les paires'),

  // UNO multijoueur
  new SlashCommandBuilder().setName('uno').setDescription('Lancer une partie de UNO (jusqu\'à 6 joueurs)'),
].map(c => c.toJSON());

const rest = new REST().setToken(process.env.TOKEN);
(async () => {
  try {
    console.log('Déploiement des commandes...');
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
    console.log('OK !');
  } catch (e) { console.error(e); }
})();
