import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MovieGrid } from "@/components/MovieCard";
import { BACKEND_DOWN_HINT, EmptyState, ErrorState, MovieGridSkeleton } from "@/components/states";
import { FeaturedMovies } from "@/features/catalog/components/featured-movies";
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
      <section className="overflow-hidden rounded-2xl border bg-muted lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center px-5 py-9 sm:px-10 sm:py-12">
          <h1 className="max-w-md text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            Lịch chiếu tại NCT Cinema
          </h1>
          <p className="mt-3 max-w-sm text-muted-foreground">Chọn phim, suất chiếu và ghế ngồi.</p>
          <Button asChild size="lg" className="mt-6 self-start">
            <Link href="/?status=nowPlaying#danh-sach-phim">
              Xem phim đang chiếu <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>
        <div className="min-w-0 border-t bg-background px-5 py-5 sm:px-8 lg:flex lg:min-h-80 lg:flex-col lg:justify-center lg:border-t-0 lg:border-l lg:py-7">
          <Suspense fallback={null}>
            <FeaturedPosters />
          </Suspense>
        </div>
      </section>

      <Suspense fallback={<MovieGridSkeleton count={4} />}>
        <MovieSection searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FeaturedPosters() {
  const ranked = await tryBackend(getFeaturedMovies);
  const result = ranked.ok && ranked.data.length ? ranked : await tryBackend(() => getMovies({ status: "nowPlaying" }));
  if (!result.ok || !result.data.length) return null;
  return <FeaturedMovies movies={result.data.slice(0, 5)} />;
}

async function MovieSection({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const { status } = await searchParams;
  const active = MOVIE_TABS.find((tab) => tab.id === status) ?? MOVIE_TABS[0];
  return (
    <section id="danh-sach-phim" className="scroll-mt-24 space-y-5" aria-label={active.label}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Chọn danh mục phim" className="grid w-full max-w-2xl grid-cols-3 gap-1.5">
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
        {active.id !== "live" && (
          <Link href={`/movies?status=${active.id}`} className="ml-auto flex shrink-0 items-center gap-1 text-sm font-medium hover:underline">
            Xem tất cả <ArrowRight className="size-4" />
          </Link>
        )}
      </div>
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
  return <MovieGrid movies={result.data.slice(0, 8)} priorityCount={4} />;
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
  return <MovieGrid movies={liveMovies} />;
}
