import express from "express";
import {
  getCatalogMovies,
  getGenres,
  getTopRatedMovies,
  searchMovies,
} from "./tmdb.ts";
import {
  clearQueue,
  MAX_QUEUE,
  putInQueue,
  readQueue,
  removeFromQueue,
  replaceQueue,
} from "./queue.ts";
import type { Movie } from "../../src/models/movie.ts";

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

const allowedOrigins = (process.env.ALLOWED_ORIGIN ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter((origin) => origin !== "");

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Client-Id");
  }
  // Avant un POST, un PUT ou un DELETE, le navigateur demande d'abord la permission (OPTIONS)
  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

// Lit le JSON envoyé par le navigateur (500 ko maximum : une file de 100 films)
app.use(express.json({ limit: "500kb" }));

// La page d'accueil de l'API : la liste des routes disponibles
const ROUTES = {
  message:
    "API MovieApp : ce serveur renvoie du JSON, le site est sur GitHub Pages",
  routes: [
    "GET /api/health",
    "GET /api/genres",
    "GET /api/movies?genre=878&page=2",
    "GET /api/movies/top-rated?limit=5",
    "GET /api/movies/search?q=inception&page=1",
    "GET /api/queue              (en-tête X-Client-Id)",
    'POST /api/queue             { movie, place: "first" | "last" }',
    "PUT /api/queue              { movies: [...] }",
    "DELETE /api/queue/:movieId",
    "DELETE /api/queue",
  ],
};
app.get(["/", "/api"], (_req, res) => {
  res.json(ROUTES);
});

// Lit ?page=… : un entier entre 1 et 500 (la limite de TMDB), 1 par défaut
function readPage(value: unknown): number | null {
  if (value === undefined) return 1;
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 500 ? page : null;
}

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    tmdbToken: process.env.TMDB_TOKEN ? "présent" : "absent",
  });
});

// GET /api/movies/top-rated?limit=3
app.get("/api/movies/top-rated", async (req, res) => {
  const limit = Math.min(Number(req.query.limit ?? 10) || 10, 20);

  try {
    const movies = await getTopRatedMovies(limit);
    res.json(movies);
  } catch (error) {
    console.error(error);
    res
      .status(502)
      .json({ error: "Impossible de récupérer les films chez TMDB" });
  }
});

// GET /api/genres
app.get("/api/genres", async (_req, res) => {
  try {
    res.json(await getGenres());
  } catch (error) {
    console.error(error);
    res
      .status(502)
      .json({ error: "Impossible de récupérer les genres chez TMDB" });
  }
});

// GET /api/movies            → les films populaires
// GET /api/movies?genre=878  → les films populaires d'un genre (878 = Science-Fiction)
app.get("/api/movies", async (req, res) => {
  const genre = req.query.genre === undefined ? null : Number(req.query.genre);

  if (genre !== null && (!Number.isInteger(genre) || genre <= 0)) {
    res
      .status(400)
      .json({ error: "Le paramètre genre doit être un identifiant de genre" });
    return;
  }

  const page = readPage(req.query.page);
  if (page === null) {
    res
      .status(400)
      .json({ error: "Le paramètre page doit être entre 1 et 500" });
    return;
  }

  try {
    res.json(await getCatalogMovies(genre, page));
  } catch (error) {
    console.error(error);
    res
      .status(502)
      .json({ error: "Impossible de récupérer les films chez TMDB" });
  }
});

// GET /api/movies/search?q=inception  → cherche dans TOUT le catalogue TMDB
app.get("/api/movies/search", async (req, res) => {
  const query = typeof req.query.q === "string" ? req.query.q.trim() : "";

  if (query.length < 2 || query.length > 100) {
    res
      .status(400)
      .json({ error: "La recherche doit contenir entre 2 et 100 caractères" });
    return;
  }

  const page = readPage(req.query.page);
  if (page === null) {
    res
      .status(400)
      .json({ error: "Le paramètre page doit être entre 1 et 500" });
    return;
  }

  try {
    res.json(await searchMovies(query, page));
  } catch (error) {
    console.error(error);
    res
      .status(502)
      .json({ error: "Impossible de rechercher les films chez TMDB" });
  }
});

// ==================== LA FILE D'ATTENTE (CRUD) ====================

// L'identifiant anonyme du navigateur, envoyé dans l'en-tête X-Client-Id
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function readClientId(req: express.Request): string | null {
  const id = req.get("X-Client-Id") ?? "";
  return UUID.test(id) ? id : null;
}

// Vérifie que le film reçu a bien la forme attendue (jamais de confiance aveugle)
function isMovie(value: unknown): value is Movie {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    Number.isInteger(m.id) &&
    typeof m.title === "string" &&
    typeof m.youtubeID === "string" &&
    /^[\w-]{6,20}$/.test(m.youtubeID)
  );
}

app.use("/api/queue", (req, res, next) => {
  if (readClientId(req) === null) {
    res.status(400).json({ error: "En-tête X-Client-Id manquant ou invalide" });
    return;
  }
  next();
});

// READ
app.get("/api/queue", (req, res) => {
  res.json(readQueue(readClientId(req)!));
});

// CREATE (place: "last" = à la fin, "first" = lire ensuite)
app.post("/api/queue", (req, res) => {
  const { movie, place = "last" } = (req.body ?? {}) as {
    movie?: unknown;
    place?: unknown;
  };

  if (!isMovie(movie) || (place !== "first" && place !== "last")) {
    res.status(400).json({ error: "Film ou place invalide" });
    return;
  }

  const clientId = readClientId(req)!;
  if (!putInQueue(clientId, movie, place)) {
    res.status(409).json({ error: `La file est pleine (${MAX_QUEUE} films)` });
    return;
  }
  res.status(201).json(readQueue(clientId));
});

// UPDATE : remplace toute la file (nouvel ordre)
app.put("/api/queue", (req, res) => {
  const { movies } = (req.body ?? {}) as { movies?: unknown };

  if (
    !Array.isArray(movies) ||
    movies.length > MAX_QUEUE ||
    !movies.every(isMovie)
  ) {
    res.status(400).json({ error: "File invalide" });
    return;
  }

  const clientId = readClientId(req)!;
  replaceQueue(clientId, movies);
  res.json(readQueue(clientId));
});

// DELETE : un film
app.delete("/api/queue/:movieId", (req, res) => {
  const movieId = Number(req.params.movieId);
  if (!Number.isInteger(movieId)) {
    res.status(400).json({ error: "Identifiant de film invalide" });
    return;
  }
  const clientId = readClientId(req)!;
  removeFromQueue(clientId, movieId);
  res.json(readQueue(clientId));
});

// DELETE : toute la file
app.delete("/api/queue", (req, res) => {
  clearQueue(readClientId(req)!);
  res.json([]);
});

app.listen(PORT, () => {
  console.log(`Serveur lancé sur http://localhost:${PORT}`);
  if (!process.env.TMDB_TOKEN) {
    console.warn("⚠️  TMDB_TOKEN absent : as-tu créé server/.env ?");
  }
});
