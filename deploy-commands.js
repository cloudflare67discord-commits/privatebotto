require('dotenv').config();
const { REST, Routes, SlashCommandBuilder } = require('discord.js');

const commands = [
  new SlashCommandBuilder()
    .setName('wl')
    .setDescription('Gérer la whitelist (Propriétaire seulement)')
    .addSubcommand(s => s.setName('add').setDescription('Ajouter un membre à la whitelist').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('remove').setDescription('Retirer un membre de la whitelist').addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true)))
    .addSubcommand(s => s.setName('list').setDescription('Voir la liste whitelist')),

  new SlashCommandBuilder()
    .setName('mp')
    .setDescription('Envoyer un MP à un membre whitelist via le bot')
    .addUserOption(o => o.setName('user').setDescription('Destinataire').setRequired(true))
    .addStringOption(o => o.setName('message').setDescription('Message').setRequired(true)),

  new SlashCommandBuilder()
    .setName('addcoins')
    .setDescription('Ajouter des euros à quelqu\'un (Propriétaire seulement)')
    .addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('delcoins')
    .setDescription('Retirer des euros à quelqu\'un (Propriétaire seulement)')
    .addUserOption(o => o.setName('user').setDescription('Utilisateur').setRequired(true))
    .addIntegerOption(o => o.setName('montant').setDescription('Montant').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder().setName('solde').setDescription('Voir ton solde en euros'),
  new SlashCommandBuilder().setName('daily').setDescription('Récupérer tes euros quotidiens (3 à 5 €)'),
  new SlashCommandBuilder().setName('classement').setDescription('Classement des euros'),

  new SlashCommandBuilder().setName('boutique').setDescription('Boutique des objets'),
  new SlashCommandBuilder().setName('inventaire').setDescription('Voir ton inventaire'),
  new SlashCommandBuilder()
    .setName('offrir')
    .setDescription('Offrir un objet à quelqu\'un')
    .addStringOption(o => o.setName('objet').setDescription('Nom de l\'objet').setRequired(true))
    .addUserOption(o => o.setName('user').setDescription('Destinataire').setRequired(true)),

  new SlashCommandBuilder().setName('pile-ou-face').setDescription('Pile ou Face (sans mise)'),

  new SlashCommandBuilder()
    .setName('defi')
    .setDescription('Action ou Vérité')
    .addUserOption(o => o.setName('user').setDescription('Qui tu défies').setRequired(true)),

  new SlashCommandBuilder()
    .setName('chifoumi')
    .setDescription('Pierre Feuille Ciseaux (solo vs bot ou vs un ami)')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire (vide = contre le bot)').setRequired(false))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setMinValue(1).setRequired(false)),

  new SlashCommandBuilder()
    .setName('blackjack')
    .setDescription('Blackjack — Approche de 21 sans dépasser !')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('slot')
    .setDescription('Machine à sous — Aligne les symboles !')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('mines')
    .setDescription('Mines — Évite les bombes et encaisse quand tu veux !')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setRequired(false).setMinValue(1))
    .addIntegerOption(o => o.setName('bombes').setDescription('Nombre de bombes (défaut 5, max 20)').setMinValue(1).setMaxValue(20).setRequired(false)),

  new SlashCommandBuilder()
    .setName('roulette')
    .setDescription('Roulette casino — Parie sur une couleur ou un numéro !')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setRequired(false).setMinValue(1))
    .addStringOption(o => o.setName('pari').setDescription('rouge / noir / vert / numéro 0 à 36').setRequired(false)),

  new SlashCommandBuilder()
    .setName('coin')
    .setDescription('Pari sur Pile ou Face avec mise optionnelle')
    .addStringOption(o => o.setName('choix').setDescription('pile ou face').setRequired(true))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('crash')
    .setDescription('Crash — Encaisse avant que le multiplicateur s\'écrase !')
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder().setName('uno').setDescription('Lancer une partie de UNO multijoueur (Propriétaire seulement)'),

  new SlashCommandBuilder()
    .setName('tictactoe')
    .setDescription('Morpion 3×3 — Aligne 3 symboles pour gagner !')
    .addUserOption(o => o.setName('adversaire').setDescription('Adversaire').setRequired(true))
    .addIntegerOption(o => o.setName('mise').setDescription('Mise en euros').setRequired(false).setMinValue(1)),

  new SlashCommandBuilder().setName('pendu').setDescription('Pendu — Devine le mot lettre par lettre !'),
  new SlashCommandBuilder().setName('memory').setDescription('Memory — Trouve les 8 paires de cartes !'),

].map(c => c.toJSON());

const rest = new REST().setToken(process.env.TOKEN);
(async () => {
  try {
    console.log('Déploiement des commandes slash...');
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
    console.log('✅ Commandes déployées avec succès !');
  } catch (e) { console.error('Erreur :', e); }
})();
