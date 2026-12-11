# Bot Discord Mirage v2

Bot perso pour Mirage et ses amis whitelist. Seuls les membres WL peuvent utiliser les commandes.

## Commandes

### Utilitaires
| Commande | Description |
|----------|-------------|
| `/wl add/remove/list` | Gérer la WL (Mirage seulement) |
| `/mp @user message` | Envoyer un MP en embed via le bot |
| `/8ball question` | Boule magique |

### Jeux
| Commande | Description |
|----------|-------------|
| `/blackjack` | Blackjack, boutons Tirer / Rester |
| `/mines [bombes]` | Grille 5x4, trouve les cases sûres, bouton Arrêter |
| `/slot` | Machine à sous |
| `/roulette pari` | Rouge, noir, vert ou un numéro de 1 à 36 |
| `/coin choix` | Pile ou Face |
| `/crash` | Encaisse avant que ça crash |
| `/chifoumi [@user]` | Contre le bot ou contre un ami WL |
| `/diceduel @user` | Duel de dés |
| `/tictactoe @user` | Morpion |
| `/defi @user` | Action ou Vérité (réponse par MP) |
| `/pendu` | Pendu solo, lettres A à M et N à Z en menus |
| `/memory` | Trouve les 8 paires |
| `/uno` | UNO multijoueur (Mirage lance, jusqu'à 6 joueurs, non WL acceptés si Mirage les ajoute) |

## UNO

1. Mirage fait `/uno`, un lobby apparaît.
2. Les amis WL cliquent **Rejoindre**. Mirage peut aussi ajouter n'importe qui (même non WL) avec **Ajouter un joueur**. Puis Mirage clique **Lancer**.
3. Le message public montre la carte du dessus, le nombre de cartes de chacun et à qui c'est le tour.
4. Seul le joueur dont c'est le tour peut cliquer sur **Cartes**. Il reçoit un message bleu visible que par lui avec sa main et un bouton par carte jouable, plus **Piocher**.
5. Les Jokers demandent de choisir la couleur dans ce même message privé.
6. Effets gérés : Passe, Reverse, +2, Joker, Joker+4.

## Mise en place
1. Crée le bot sur https://discord.com/developers/applications, copie le token.
2. Aucun intent privilégié n'est nécessaire.
3. OAuth2 > URL Generator : `bot` + `applications.commands`, permissions `Send Messages`, `Embed Links`, `Read Message History`.
4. Variables : `TOKEN` et `CLIENT_ID`.
5. `npm install`, puis `node deploy-commands.js` (à refaire quand les commandes changent), puis `node index.js`.

## Utilisation en MP (comme Koya)
Les commandes marchent sur les serveurs, en MP avec le bot et dans les MP / groupes entre amis.
Sur le portail développeur : onglet **Installation**, coche **User Install** et **Guild Install**, avec le scope `applications.commands` en User Install (et `bot` + `applications.commands` en Guild Install). Installe ensuite l'app sur ton compte avec le lien d'installation (Add to My Apps).

## Notes
- Les données (WL, parties) sont en mémoire et repartent à zéro au redémarrage.
