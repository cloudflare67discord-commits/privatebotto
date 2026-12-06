# Bot Discord Mirage v2

Bot perso pour Mirage et ses amis whitelist. Fonctionne partout, mais seuls les membres WL peuvent utiliser les commandes.

---

## Commandes

### Utilitaires
| Commande | Description |
|----------|-------------|
| `/ping` | Latence du bot |
| `/wl add/remove/list` | Gérer la WL (Mirage seulement) |
| `/mp @user message` | Envoyer un MP via le bot |

### Jeux
| Commande | Description |
|----------|-------------|
| `/blackjack` | Blackjack avec boutons Tirer/Rester |
| `/mines` | Grille 5×5 avec bombes cachées, Cash Out quand tu veux |
| `/slot` | Machine à sous |
| `/rps` | Pierre Feuille Ciseaux (solo vs bot ou vs ami WL) |
| `/defi @user` | Action ou Vérité |
| `/pendu` | Jeu du pendu solo avec alphabet cliquable |
| `/tictactoe @adversaire` | Morpion 3×3 |
| `/memory` | Jeu de mémoire, trouve les 8 paires |
| `/shifumi_tournament` | Tournoi PFC en bracket jusqu'à 4 joueurs |
| `/uno` | UNO multijoueur sur serveur (jusqu'à 6 joueurs) |
| `/pile` | Pile ou Face |
| `/des` | Dés configurables |
| `/8ball question` | Boule magique |

---

## UNO — Comment ça marche

1. Mirage fait `/uno` → un embed de lobby apparaît sur le serveur
2. Les amis WL cliquent **Rejoindre** pour s'inscrire (jusqu'à 6)
3. Mirage clique **Lancer** pour démarrer
4. L'embed se met à jour à chaque tour avec la carte du dessus et les cartes de chaque joueur
5. Le joueur dont c'est le tour voit ses boutons de cartes jouables + un bouton Piocher
6. Les cartes Joker demandent de choisir la couleur via un menu
7. Effets gérés : Passe, Reverse, +2, Joker, Joker+4

---

## Mise en place

### 1. Créer le bot Discord
1. Va sur https://discord.com/developers/applications
2. **New Application** → donne un nom
3. Va dans **Bot** → clique **Reset Token** → copie-le
4. Active les 3 intents : **Presence**, **Server Members**, **Message Content**
5. Va dans **OAuth2 > URL Generator** → coche `bot` + `applications.commands`
6. Permissions : `Send Messages`, `Embed Links`, `Use Slash Commands`, `Read Message History`
7. Copie le lien généré et invite le bot sur ton serveur

### 2. GitHub
- Crée un repo (public ou privé)
- Upload tous les fichiers
- Ne mets JAMAIS `.env` sur GitHub (il est dans `.gitignore`)

### 3. Railway
1. Va sur https://railway.app → connecte GitHub
2. **New Project** → **Deploy from GitHub repo**
3. Dans **Variables**, ajoute :
   - `TOKEN` = ton token Discord
   - `CLIENT_ID` = ton Client ID (onglet OAuth2 sur le portail Discord)
4. **Settings** → Start Command : `node index.js`
5. Railway redéploie automatiquement à chaque push GitHub

### 4. Enregistrer les commandes slash (une seule fois)
```bash
npm install
node deploy-commands.js
```
Les commandes apparaissent dans Discord dans les minutes qui suivent.

---

## Notes
- Les données sont en mémoire (reset au redémarrage). Ajoute SQLite si tu veux de la persistance.
- Plusieurs parties peuvent tourner en parallèle sans conflit.
- Les timeouts de parties ne sont pas gérés (tu peux ajouter un nettoyage si besoin).
