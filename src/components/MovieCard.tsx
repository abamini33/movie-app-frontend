import { useRef } from "react";
import type { PointerEvent } from "react";
import type { Movie } from "../models/movie.ts";
import { youtubeThumbnail } from "../data/movies.ts";

type MovieCardProps = {
  movie: Movie;
  rank?: number;
  // "grid" : cartes de même hauteur (résumé coupé) ; "masonry" : résumé complet
  layout?: "grid" | "masonry";
  inQueue: boolean;
  detailOpen: boolean;
  onPlay: () => void;
  onPlayNext: () => void;
  onAddToQueue: () => void;
  onToggleDetail: () => void;
};

// Inclinaison maximale de la carte, en degrés
const MAX_TILT = 6;

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h${m.toString().padStart(2, "0")}`;
}

function MovieCard({
  movie,
  rank,
  layout = "grid",
  inQueue,
  detailOpen,
  onPlay,
  onPlayNext,
  onAddToQueue,
  onToggleDetail,
}: MovieCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  function tilt(e: PointerEvent<HTMLDivElement>) {
    const card = cardRef.current;
    if (!card || e.pointerType !== "mouse") return;

    const box = card.getBoundingClientRect();
    // Position de la souris dans la carte : de -0.5 (bord gauche/haut) à 0.5 (bord droit/bas)
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;

    card.style.setProperty("--ry", `${x * MAX_TILT * 2}deg`);
    card.style.setProperty("--rx", `${-y * MAX_TILT * 2}deg`);
  }

  function resetTilt() {
    cardRef.current?.style.setProperty("--rx", "0deg");
    cardRef.current?.style.setProperty("--ry", "0deg");
  }

  const clampSynopsis = layout === "grid" && !detailOpen;

  return (
    <div
      ref={cardRef}
      onPointerMove={tilt}
      onPointerLeave={resetTilt}
      className={`tilt-card card glass-card ${layout === "masonry" ? "mb-4 break-inside-avoid" : ""}`}
    >
      <figure className="relative">
        <img
          src={movie.image ?? youtubeThumbnail(movie.youtubeID)}
          alt={movie.title}
          loading="lazy"
          className="aspect-video w-full object-cover"
        />
        {rank !== undefined && (
          <span className="badge badge-primary badge-lg absolute top-3 left-3 font-black">
            #{rank}
          </span>
        )}
      </figure>
      <div className="card-body">
        <h3 className="card-title line-clamp-2">{movie.title}</h3>
        <p className="text-sm opacity-70">
          {movie.year} · {movie.genre} · {movie.director}
        </p>
        <p className={`text-sm ${clampSynopsis ? "line-clamp-3" : ""}`}>
          {movie.synopsis}
        </p>

        <button
          type="button"
          className="btn btn-ghost btn-xs self-start"
          onClick={onToggleDetail}
        >
          {detailOpen ? "▲ Masquer" : "▼ Détails"}
        </button>

        {detailOpen && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm bg-base-200/70 rounded-box p-3">
            <dt className="font-bold">Durée</dt>
            <dd>{formatDuration(movie.duration)}</dd>
            <dt className="font-bold">Note</dt>
            <dd>★ {movie.rating.toFixed(1)} / 10</dd>
            <dt className="font-bold">Avec</dt>
            <dd>{movie.cast.join(", ")}</dd>
          </dl>
        )}

        <div className="card-actions justify-center gap-2 mt-auto pt-2">
          <button
            className="btn btn-sm btn-primary"
            type="button"
            onClick={onPlay}
          >
            ▶ Lire
          </button>
          <button
            className="btn btn-sm btn-secondary"
            type="button"
            onClick={onPlayNext}
          >
            ⏭ Lire ensuite
          </button>
          <button
            className="btn btn-sm btn-outline"
            type="button"
            disabled={inQueue}
            onClick={onAddToQueue}
          >
            {inQueue ? "✓ Dans la file" : "＋ Mettre dans la file"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default MovieCard;
