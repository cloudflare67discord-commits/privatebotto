# Bot Discord Mirage v2

Bot perso pour Mirage et ses amis whitelist. Seuls les membres WL peuvent utiliser les commandes.

## Commandes

### Utilitaires
| Commande | Description |
|----------|-------------|
| `/wl add/remove/list` | Gerer la WL (Mirage seulement) |
| `/mp @user message` | Envoyer un MP en embed via le bot |
| `/8ball question` | Boule magique |

### Economie
| Commande | Description |
|----------|-------------|
| `/solde` | Voir ton solde |
| `/daily` | Coins quotidiens |
| `/classement` | Top 10 |
| `/boutique` | Acheter des objets |
| `/inventaire` | Voir tes objets |
| `/offrir` | Offrir un objet |
| `/addcoins` `/delcoins` | Mirage seulement |

### Jeux
`/blackjack`, `/mines`, `/slot`, `/roulette`, `/coin`, `/crash`, `/chifoumi`, `/diceduel`, `/tictactoe`, `/defi`, `/pendu`, `/memory`, `/uno`

## Mise en place
1. Cree le bot sur https://discord.com/developers/applications et copie le token.
2. Variables : `TOKEN` et `CLIENT_ID`.
3. `npm install` puis `node deploy-commands.js` (une fois, et a chaque modification des commandes).
4. `node index.js` pour lancer.

## Notes
- Les donnees sont en memoire (reset au redemarrage).
