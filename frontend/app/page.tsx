import { Suspense } from "react";
import Link from "next/link";
import { BACKEND_DOWN_HINT, EmptyState, ErrorState, MovieGridSkeleton } from "@/components/states";
import { FeaturedMovies } from "@/features/catalog/components/featured-movies";
import { ExpandableMovieGrid } from "@/features/catalog/components/expandable-movie-grid";
import { Skeleton } from "@/components/ui/skeleton";
import { getCatalog, getFeaturedMovies, getMovies } from "@/features/catalog/server";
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
  const featuredIds = new Set(featured.map((movie) => movie.id));
  const nextShowtimes = new Map<string, number>();
  if (catalog.ok) {
    for (const showtime of catalog.data.showtimes) {
      if (!featuredIds.has(showtime.movieId)) continue;
      const start = showtimeStart(showtime).getTime();
      const previous = nextShowtimes.get(showtime.movieId);
      if (start > catalog.at && (previous === undefined || start < previous)) {
        nextShowtimes.set(showtime.movieId, start);
      }
    }
  }
  return <FeaturedMovies movies={featured.map((movie) => {
    const start = nextShowtimes.get(movie.id);
    return { ...movie, nextShowtime: start === undefined ? undefined : new Date(start).toISOString() };
  })} />;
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
  const result = await tryBackend(() => getMovies({ status }));
  if (!result.ok) return <ErrorState description={BACKEND_DOWN_HINT} />;
  if (result.data.length === 0) return <p className="text-sm text-muted-foreground">Chưa có phim.</p>;
  return <ExpandableMovieGrid movies={result.data} />;
}

async function LiveMovies() {
  const result = await tryBackend(getCatalog);
  if (!result.ok) return <ErrorState description={BACKEND_DOWN_HINT} />;
  const { movies, showtimes } = result.data;
  const movieById = new Map(movies.map((movie) => [movie.id, movie]));
  const liveIds = new Set<string>();
  for (const showtime of showtimes) {
    const movie = movieById.get(showtime.movieId);
    if (!movie) continue;
    const start = showtimeStart(showtime).getTime();
    if (start <= result.at && result.at < start + movie.duration * 60_000) liveIds.add(movie.id);
  }
  const liveMovies = movies.filter((movie) => liveIds.has(movie.id));
  if (!liveMovies.length) return <EmptyState title="Hiện chưa có suất chiếu đang diễn ra" />;
  return <ExpandableMovieGrid movies={liveMovies} />;
}
