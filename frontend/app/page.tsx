import { Suspense } from "react";
import Link from "next/link";
import { BACKEND_DOWN_HINT, EmptyState, ErrorState, MovieGridSkeleton } from "@/components/states";
import { FeaturedMovies } from "@/features/catalog/components/featured-movies";
import { ExpandableMovieGrid } from "@/features/catalog/components/expandable-movie-grid";
import { Skeleton } from "@/components/ui/skeleton";
import { getCatalog, getFeaturedMovies, getMovies, withNextShowtimes } from "@/features/catalog/server";
import { tryBackend } from "@/lib/api/server";
import { showtimeStart } from "@/lib/format";
import type { MovieStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const MOVIE_TABS = [
  { id: "nowPlaying", label: "Phim đang chiếu" },
  { id: "comingSoon", label: "Phim sắp chiếu" },
  { id: "live", label: "L-IVE ON" },
] as const;

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <div className="cinema-container space-y-12 py-6 sm:space-y-16 sm:py-10">
      <h1 className="sr-only">Lịch chiếu tại NCT Cinema</h1>
      <Suspense fallback={<Skeleton className="aspect-video max-h-[480px] w-full rounded-2xl" />}>
        <FeaturedPosters />
      </Suspense>

      <Suspense fallback={<MovieGridSkeleton count={4} />}>
        <MovieSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FeaturedPosters() {
  const [ranked, catalog] = await Promise.all([tryBackend(getFeaturedMovies), tryBackend(getCatalog)]);
  const result = ranked.ok && ranked.data.length ? ranked : await tryBackend(() => getMovies({ status: "nowPlaying" }));
  if (!result.ok || !result.data.length) return null;
  const featured = result.data.slice(0, 5);
  return <FeaturedMovies movies={catalog.ok ? withNextShowtimes(featured, catalog.data.showtimes, catalog.at) : featured} />;
}

async function MovieSection({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { status } = await searchParams;
  const active = MOVIE_TABS.find((tab) => tab.id === status) ?? MOVIE_TABS[0];
  return (
    <section id="danh-sach-phim" className="scroll-mt-24 space-y-5" aria-label={active.label}>
      <nav aria-label="Chọn danh mục phim" className="mx-auto grid w-full max-w-2xl grid-cols-3 gap-1.5">
        {MOVIE_TABS.map((tab) => (
          <Link
            key={tab.id}
            href={`/?status=${tab.id}#danh-sach-phim`}
            scroll={false}
            aria-current={active.id === tab.id ? "page" : undefined}
            className={cn(
              "flex min-h-12 items-center justify-center rounded-md border px-2 py-2 text-center text-xs font-medium transition-colors sm:text-sm",
              active.id === tab.id
                ? "border-foreground bg-foreground font-semibold text-background"
                : "border-transparent bg-secondary text-secondary-foreground hover:border-border",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <Suspense key={active.id} fallback={<MovieGridSkeleton count={4} />}>
        {active.id === "live" ? <LiveMovies /> : <MovieList status={active.id} />}
      </Suspense>
    </section>
  );
}

async function MovieList({ status }: { status: MovieStatus }) {
  const [result, catalog] = await Promise.all([tryBackend(() => getMovies({ status })), tryBackend(getCatalog)]);
  if (!result.ok) return <ErrorState description={BACKEND_DOWN_HINT} />;
  if (result.data.length === 0) return <p className="text-sm text-muted-foreground">Chưa có phim.</p>;
  if (!catalog.ok) return <ExpandableMovieGrid movies={result.data} />;
  const movies = withNextShowtimes(result.data, catalog.data.showtimes, catalog.at).sort((a, b) => {
    if (a.nextShowtime === b.nextShowtime) return 0;
    if (!a.nextShowtime) return 1;
    if (!b.nextShowtime) return -1;
    return a.nextShowtime.localeCompare(b.nextShowtime);
  });
  return <ExpandableMovieGrid movies={movies} />;
}

async function LiveMovies() {
  const result = await tryBackend(getCatalog);
  if (!result.ok) return <ErrorState description={BACKEND_DOWN_HINT} />;
  const { movies, showtimes } = result.data;
  const movieById = new Map(movies.map((movie) => [movie.id, movie]));
  const liveStarts = new Map<string, number>();
  for (const showtime of showtimes) {
    const movie = movieById.get(showtime.movieId);
    if (!movie) continue;
    const start = showtimeStart(showtime).getTime();
    if (start <= result.at && result.at < start + movie.duration * 60_000 && start > (liveStarts.get(movie.id) ?? -Infinity)) {
      liveStarts.set(movie.id, start);
    }
  }
  const liveMovies = movies.flatMap((movie) => {
    const start = liveStarts.get(movie.id);
    return start === undefined ? [] : [{ ...movie, currentShowtime: new Date(start).toISOString() }];
  });
  if (!liveMovies.length) return <EmptyState title="Hiện chưa có suất chiếu đang diễn ra" />;
  return <ExpandableMovieGrid movies={liveMovies} />;
}
