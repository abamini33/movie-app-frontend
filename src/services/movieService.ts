import { MOVIES } from "../data/movies.ts";
import type { Movie } from "../models/movie.ts";
import type { Genre } from "../models/genre.ts";

export function getMovies(): Movie[] {
  return MOVIES;
}

export function getMoviesByGenre(genre: string): Movie[] {
  if (genre === "Tous") return MOVIES;
  return MOVIES.filter((movie) => movie.genre === genre);
}

export function getGenres(): string[] {
  return ["Tous", ...new Set(MOVIES.map((m) => m.genre))];
}

// L'adresse du serveur :
// - en développement : vide → les appels "/api/..." passent par le proxy Vite (localhost:3000)
// - en production : VITE_API_URL (fichier .env.production) → le serveur hébergé
const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`);

  if (!response.ok) {
    throw new Error(`Le serveur a répondu ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function fetchTopRated(limit: number): Promise<Movie[]> {
  return getJson<Movie[]>(`/api/movies/top-rated?limit=${limit}`);
}

export function fetchGenres(): Promise<Genre[]> {
  return getJson<Genre[]>("/api/genres");
}

// genreId = null → tous les genres ; page = 1, 2, 3… (20 films par page)
export function fetchMovies(
  genreId: number | null,
  page: number = 1,
): Promise<Movie[]> {
  const genre = genreId === null ? "" : `&genre=${genreId}`;
  return getJson<Movie[]>(`/api/movies?page=${page}${genre}`);
}

// Recherche dans TOUT le catalogue TMDB (au moins 2 caractères)
export function searchMovies(
  query: string,
  page: number = 1,
): Promise<Movie[]> {
  return getJson<Movie[]>(
    `/api/movies/search?q=${encodeURIComponent(query)}&page=${page}`,
  );
}

// ==================== LA FILE D'ATTENTE (sur le serveur) ====================

// L'identifiant anonyme de ce navigateur : créé une seule fois, puis gardé.
// Il permet au serveur de retrouver SA file, sans compte utilisateur.
function getClientId(): string {
  const key = "movieapp:client-id";
  try {
    const saved = localStorage.getItem(key);
    if (saved) return saved;
    const id = crypto.randomUUID();
    localStorage.setItem(key, id);
    return id;
  } catch {
    // localStorage bloqué : un identifiant valable le temps de la visite
    return crypto.randomUUID();
  }
}

const clientId = getClientId();

// Les demandes partent l'une après l'autre, dans l'ordre des clics :
// sinon un "supprimer" pourrait arriver au serveur avant le "ajouter"
let lastRequest: Promise<unknown> = Promise.resolve();

function queueRequest(
  path: string,
  options: RequestInit = {},
): Promise<Movie[]> {
  const request = lastRequest.then(() => sendQueueRequest(path, options));
  lastRequest = request.catch(() => undefined);
  return request;
}

async function sendQueueRequest(
  path: string,
  options: RequestInit,
): Promise<Movie[]> {
  const response = await fetch(`${API_URL}/api/queue${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", "X-Client-Id": clientId },
  });

  if (!response.ok) {
    throw new Error(`Le serveur a répondu ${response.status}`);
  }

  return (await response.json()) as Movie[];
}

// READ : la file enregistrée
export function fetchQueue(): Promise<Movie[]> {
  return queueRequest("");
}

// CREATE : "last" = à la fin ; "first" = lire ensuite
// Renvoie la file à jour
export function saveInQueue(
  movie: Movie,
  place: "first" | "last",
): Promise<Movie[]> {
  return queueRequest("", {
    method: "POST",
    body: JSON.stringify({ movie, place }),
  });
}

// UPDATE : remplace toute la file (nouvel ordre)
export function replaceQueue(movies: Movie[]): Promise<Movie[]> {
  return queueRequest("", { method: "PUT", body: JSON.stringify({ movies }) });
}

// DELETE : vide toute la file
export function clearServerQueue(): Promise<Movie[]> {
  return queueRequest("", { method: "DELETE" });
}

// DELETE : retire un film. Renvoie la file à jour
export function deleteFromQueue(movieId: number): Promise<Movie[]> {
  return queueRequest(`/${movieId}`, { method: "DELETE" });
}
