require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('wl')
    .setDescription('Gérer la whitelist (Owner Bot Seulement.)')
    .addSubcommand(s => s.setName('add').setDescription('Ajouter un membre à la WL (Owner Bot Seulement.)').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Retirer un membre de la WL (Owner Bot Seulement.)').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Voir la liste WL')),

  new SlashCommandBuilder()
    .setName('mp')
    .setDescription('Envoyer un MP à un membre WL via le bot')
    .addUserOption(o => o.setName('user').setDescription('Destinataire').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

  new SlashCommandBuilder()
    .setName('addcoins')
    .setDescription('Ajouter des coins à quelqu\'un (Owner Bot Seulement.)')
    .addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('delcoins')
    .setDescription('Retirer des coins à quelqu\'un (Owner Bot Seulement.)')
    .addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder().setName('solde').setDescription('Voir ton solde de coins'),
  new SlashCommandBuilder().setName('daily').setDescription('Récupérer tes coins quotidiens'),
  new SlashCommandBuilder().setName('classement').setDescription('Classement des coins'),

  new SlashCommandBuilder().setName('boutique').setDescription('Boutique des objets'),
  new SlashCommandBuilder().setName('inventaire').setDescription('Voir ton inventaire'),
  new SlashCommandBuilder()
    .setName('offrir')
    .setDescription('Offrir un objet à quelqu\'un')
    .addStringOption(o => o.setName('objet').setDescription('Nom de l\'objet').setRequired(true))
    .addUserOption(o => o.setName('user').setDescription('Destinataire').setRequired(true)),

  new SlashCommandBuilder().setName('pile-ou-face').setDescription('Pile ou Face'),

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
    .setDescription('Pierre Feuille Ciseaux 1v1')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire (vide = contre le bot)').setRequired(false))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setMinValue(1).setRequired(false)),

  new SlashCommandBuilder()
    .setName('blackjack')
    .setDescription('Blackjack')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('slot')
    .setDescription('Machine à sous')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('mines')
    .setDescription('Mines : trouve les cases sûres')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1))
    .addIntegerOption(o => o.setName('bombes').setDescription('Bombes (défaut 5)').setMinValue(1).setMaxValue(20).setRequired(false)),

  new SlashCommandBuilder()
    .setName('roulette')
    .setDescription('Roulette casino')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1))
    .addStringOption(o => o.setName('pari').setDescription('rouge / noir / vert / numéro 1 à 36').setRequired(false)),

  new SlashCommandBuilder()
    .setName('coin')
    .setDescription('Pari sur Pile ou Face')
    .addStringOption(o => o.setName('choix').setDescription('pile ou face').setRequired(true))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('crash')
    .setDescription('Crash : encaisse avant que ça crash')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('diceduel')
    .setDescription('Duel de dés contre un ami')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire').setRequired(true))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder().setName('uno').setDescription('Lancer une partie de UNO (Owner Bot Seulement.)'),

  new SlashCommandBuilder()
    .setName('tictactoe')
    .setDescription('Morpion 3x3')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire').setRequired(true))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en coins').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder().setName('pendu').setDescription('Jeu du pendu solo'),
  new SlashCommandBuilder().setName('memory').setDescription('Jeu de mémoire, trouve les 8 paires'),

].map(c => c.toJSON());

const rest = new REST().setToken(process.env.TOKEN);
(async () => {
  try {
    console.log('Deploiement commandes...');
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
    console.log('OK !');
  } catch (e) { console.error(e); }
})();
