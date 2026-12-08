require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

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
    .addUserOption(o => o.setName('user').setDescription('Destinataire').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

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
].map(c => c.toJSON());

const rest = new REST().setToken(process.env.TOKEN);
(async () => {
  try {
    console.log('Déploiement des commandes...');
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
    console.log('OK !');
  } catch (e) { console.error(e); }
})();
