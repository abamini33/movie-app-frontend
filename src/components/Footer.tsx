function Footer() {
  return (
    <footer className="mt-16 border-t border-base-content/10 bg-base-100/60 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 p-4 text-sm opacity-80">
        <p>
          Données films :{" "}
          <a
            href="https://www.themoviedb.org"
            target="_blank"
            rel="noreferrer"
            className="link font-bold"
          >
            TMDB
          </a>
        </p>
        <p lang="en">
          This website uses TMDB and the TMDB APIs but is not endorsed,
          certified, or otherwise approved by TMDB.
        </p>
      </div>
    </footer>
  );
}

export default Footer;
