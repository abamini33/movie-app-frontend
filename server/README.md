# Movie App : back-end

API Node.js (Express, TypeScript) du projet Movie App. Elle sert d'intermédiaire entre le site et [TMDB](https://www.themoviedb.org) : elle garde le token TMDB secret, traduit les films au format du site et enregistre la file d'attente de chaque navigateur dans une base SQLite.

Le front-end est dans un autre dépôt : [movie-app-frontend](https://github.com/abamini33/movie-app-frontend).

## Lancer le projet en local

Il faut Node.js 24 ou plus récent : il lance les fichiers TypeScript directement, sans compilation.

```bash
npm install
cp .env.example .env   # puis remplir TMDB_TOKEN
npm run dev            # http://localhost:3000, redémarre à chaque sauvegarde
```

| Variable | Rôle |
| --- | --- |
| `TMDB_TOKEN` | Le « API Read Access Token » de TMDB. Jamais commité |
| `PORT` | Le port du serveur (3000 par défaut) |
| `ALLOWED_ORIGIN` | Les sites autorisés à appeler l'API (CORS), séparés par des virgules |
| `DB_PATH` | Le fichier SQLite de la file d'attente (`data/queue.db` par défaut) |

## Les routes

| Méthode | Route | Rôle |
| --- | --- | --- |
| GET | `/api/health` | Le serveur tourne-t-il ? Le token est-il présent ? |
| GET | `/api/genres` | Les genres de films |
| GET | `/api/movies?genre=878&page=2` | Les films populaires, filtrés par genre, 20 par page |
| GET | `/api/movies/top-rated?limit=5` | Les films les mieux notés (au moins 5 000 votes) |
| GET | `/api/movies/search?q=dune&page=1` | La recherche dans tout le catalogue TMDB |
| GET | `/api/queue` | Lire la file d'attente |
| POST | `/api/queue` | Ajouter un film : `{ "movie": {...}, "place": "last" }` (`"first"` = lire ensuite) |
| PUT | `/api/queue` | Remplacer toute la file (nouvel ordre) : `{ "movies": [...] }` |
| DELETE | `/api/queue/:movieId` | Retirer un film |
| DELETE | `/api/queue` | Vider la file |

Les routes `/api/queue` demandent l'en-tête `X-Client-Id` : l'identifiant anonyme du navigateur (un UUID).

Un film a la forme décrite dans [`src/models/movie.ts`](src/models/movie.ts). Le front en a une copie : si ce format change, il faut mettre les deux dépôts à jour.

## Mise en ligne

Le serveur est hébergé sur Render. Le token et les autres variables se saisissent dans le tableau de bord de Render, jamais dans le code. Chaque push sur `main` redéploie le serveur.
