import type { Movie } from "../models/movie.ts";

type QueueProps = {
  queue: Movie[];
  onRemove: (movieId: number) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onClear: () => void;
};

function Queue({ queue, onRemove, onMove, onClear }: QueueProps) {
  if (queue.length === 0) {
    return <p className="p-4 opacity-60">File vide</p>;
  }

  return (
    <div className="p-4 space-y-3">
      <ol className="space-y-2">
        {queue.map((movie, index) => (
          <li
            key={movie.id}
            className="flex items-center gap-1 bg-base-100 rounded-box py-2"
          >
            <span className="w-6 font-bold">{index + 1}</span>
            <span className="min-w-0 flex-1">{movie.title}</span>
            <button
              type="button"
              aria-label={`Monter ${movie.title}`}
              className="btn btn-ghost btn-xs btn-square"
              disabled={index === 0}
              onClick={() => onMove(index, -1)}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`Descendre ${movie.title}`}
              className="btn btn-ghost btn-xs btn-square"
              disabled={index === queue.length - 1}
              onClick={() => onMove(index, 1)}
            >
              ↓
            </button>
            <button
              type="button"
              aria-label={`Retirer ${movie.title}`}
              className="btn btn-ghost btn-xs btn-square"
              onClick={() => onRemove(movie.id)}
            >
              ✕
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className="btn btn-outline btn-sm w-full"
        onClick={onClear}
      >
        Vider la file
      </button>
    </div>
  );
}

export default Queue;
