// La file d'attente, rangée dans une base SQLite (un simple fichier).
// Une ligne = un film dans la file d'un navigateur (clientId).

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { Movie } from "../../src/models/movie.ts";

const DB_PATH = process.env.DB_PATH ?? "data/queue.db";
mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS queue_items (
    client_id TEXT    NOT NULL,
    movie_id  INTEGER NOT NULL,
    movie     TEXT    NOT NULL,  -- le film complet, en JSON
    position  INTEGER NOT NULL,  -- plus petit = plus tôt dans la file
    PRIMARY KEY (client_id, movie_id)  -- un film une seule fois par file
  )
`);

// Les valeurs passent toujours par des "?" : jamais collées dans le texte SQL
// (sinon quelqu'un pourrait injecter ses propres commandes SQL)
const selectAll = db.prepare(
  "SELECT movie FROM queue_items WHERE client_id = ? ORDER BY position",
);
const countItems = db.prepare(
  "SELECT COUNT(*) AS total, MIN(position) AS first, MAX(position) AS last FROM queue_items WHERE client_id = ?",
);
const upsert = db.prepare(`
  INSERT INTO queue_items (client_id, movie_id, movie, position) VALUES (?, ?, ?, ?)
  ON CONFLICT (client_id, movie_id) DO UPDATE SET position = excluded.position
`);
const insertIfAbsent = db.prepare(
  "INSERT OR IGNORE INTO queue_items (client_id, movie_id, movie, position) VALUES (?, ?, ?, ?)",
);
const deleteOne = db.prepare(
  "DELETE FROM queue_items WHERE client_id = ? AND movie_id = ?",
);
const deleteAll = db.prepare("DELETE FROM queue_items WHERE client_id = ?");

export const MAX_QUEUE = 100;

// READ : toute la file, dans l'ordre
export function readQueue(clientId: string): Movie[] {
  return selectAll
    .all(clientId)
    .map((row) => JSON.parse(String(row.movie)) as Movie);
}

// CREATE : ajouter à la fin, ou mettre en premier ("lire ensuite")
// Renvoie false si la file est pleine
export function putInQueue(
  clientId: string,
  movie: Movie,
  place: "first" | "last",
): boolean {
  const { total, first, last } = countItems.get(clientId) as {
    total: number;
    first: number | null;
    last: number | null;
  };
  const alreadyThere = readQueue(clientId).some((m) => m.id === movie.id);
  if (total >= MAX_QUEUE && !alreadyThere) return false;

  const json = JSON.stringify(movie);
  if (place === "first") {
    upsert.run(clientId, movie.id, json, (first ?? 0) - 1);
  } else {
    insertIfAbsent.run(clientId, movie.id, json, (last ?? 0) + 1);
  }
  return true;
}

// UPDATE : remplace toute la file (nouvel ordre)
// La transaction garantit "tout ou rien" : jamais de file à moitié enregistrée
export function replaceQueue(clientId: string, movies: Movie[]): void {
  db.exec("BEGIN");
  try {
    deleteAll.run(clientId);
    movies.forEach((movie, index) => {
      insertIfAbsent.run(clientId, movie.id, JSON.stringify(movie), index + 1);
    });
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

// DELETE : un film, ou toute la file. Renvoie le nombre de films supprimés.
export function removeFromQueue(clientId: string, movieId: number): number {
  return Number(deleteOne.run(clientId, movieId).changes);
}

export function clearQueue(clientId: string): number {
  return Number(deleteAll.run(clientId).changes);
}
