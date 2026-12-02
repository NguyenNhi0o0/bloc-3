# Librairie XYZ — Emprunts et retours

Application React, Express et MySQL 8. Le module couvre le point 2.3 du cahier des charges.

## Démarrage local sous Windows

Depuis ce dossier, avec Node et Docker Desktop démarré :

```powershell
Copy-Item .env.example .env
```

Dans `.env`, renseigner deux valeurs différentes pour `DB_PASSWORD` et `JWT_SECRET`, par exemple en exécutant deux fois `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Si une configuration locale a déjà été fournie, elle peut être réutilisée.

```powershell
docker compose -p bloc3-examen up -d --wait
npm.cmd ci
npm.cmd --prefix client ci
npm.cmd --prefix client run build
node app.js
```

Ouvrir http://localhost:3000. Créer un compte, ouvrir un livre disponible et choisir une échéance. Consulter **Mes emprunts**, déclarer le retour, puis vérifier que le livre est disponible. L’API utilise les cookies sur la même origine. En développement, démarrer également `npm.cmd --prefix client run dev` et ouvrir http://localhost:5174.

Docker exécute les trois scripts SQL au premier démarrage sur un volume neuf. Pour une base existante, faire appliquer `config/002-emprunts.sql` une fois par un administrateur après vérification des doublons d’email et des états historiques des livres. L’application utilise un compte MySQL limité aux opérations DML, le port de la base est publié sur la boucle locale. Le secret JWT et le mot de passe MySQL restent dans le fichier local ignoré. Une publication réelle nécessite HTTPS et `COOKIE_SECURE=true`.

## API du module

| Route | Fonction | Succès |
|---|---|---|
| GET /api/loans | Historique du compte courant et indicateurs de retard | 200 |
| POST /api/loans | Emprunt avec `bookId` et `dueDate` au format YYYY-MM-DD | 201 |
| POST /api/loans/:id/return | Déclaration de retour par le propriétaire | 204 |

Les dates civiles utilisent Europe/Paris. La date prévue doit appartenir à l’intervalle aujourd’hui–J+30 inclus. Une échéance choisie dépassée est affichée séparément. Le rappel automatique apparaît dans **Mes emprunts** à partir de J+31 pour un emprunt ouvert. Le serveur calcule ces indicateurs lors de la lecture du compte.

Le verrou sur la ligne livre sérialise les écritures concurrentes. L’index unique du livre actif fournit une seconde garantie. Les clés étrangères préservent les références de l’historique.

# Mon git hub
https://github.com/NguyenNhi0o0/bloc-3