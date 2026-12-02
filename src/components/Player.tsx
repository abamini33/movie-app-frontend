import type { Movie } from "../models/movie.ts";

type PlayerProps = {
  movie: Movie | null;
};

function Player({ movie }: PlayerProps) {
  if (!movie) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center gap-3 bg-neutral text-neutral-content">
        <svg
          aria-hidden="true"
          width="48"
          height="48"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="opacity-60"
        >
          <path d="M7 4.5v15l13-7.5z" />
        </svg>
        <p className="font-bold">Choisissez un film pour le lire</p>
      </div>
    );
  }

  return (
    <iframe
      className="w-full aspect-video"
      key={movie.id}
      src={`https://www.youtube.com/embed/${movie.youtubeID}?autoplay=1`}
      title={movie.title}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    ></iframe>
  );
}
export default Player;
