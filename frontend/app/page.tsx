import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MovieGrid } from "@/components/MovieCard";
import { BACKEND_DOWN_HINT, ErrorState, MovieGridSkeleton } from "@/components/states";
import { Poster } from "@/features/catalog/components/poster";
import { getMovies } from "@/features/catalog/server";
import { tryBackend } from "@/lib/api/server";
import type { MovieStatus } from "@/lib/api/types";

export default function HomePage() {
  return (
    <div className="cinema-container space-y-12 py-6 sm:space-y-16 sm:py-10">
      <section className="overflow-hidden rounded-2xl border bg-muted lg:grid lg:grid-cols-[1.15fr_1fr]">
        <div className="flex flex-col justify-center px-5 py-9 sm:px-10 sm:py-12">
          <h1 className="max-w-md text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
            Tìm phim cho buổi chiếu tiếp theo
          </h1>
          <p className="mt-3 max-w-sm text-muted-foreground">Xem lịch chiếu và chọn chỗ ngồi tại rạp NCT Cinema.</p>
          <form action="/movies" className="mt-6 flex min-w-0 max-w-md items-center gap-2 rounded-full border bg-background p-1.5 pl-5 focus-within:border-foreground">
            <label htmlFor="home-movie-query" className="sr-only">Tên phim hoặc thể loại</label>
            <input id="home-movie-query" name="query" type="search" placeholder="Tên phim hoặc thể loại" className="min-h-11 min-w-0 flex-1 bg-transparent text-sm outline-none sm:text-base" />
            <Button type="submit" aria-label="Tìm phim" className="size-12 rounded-full bg-[var(--brand)] p-0 text-[#222222] hover:bg-primary hover:text-white">
              <Search className="size-5" />
            </Button>
          </form>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
            <Link href="/movies?status=nowPlaying" className="inline-flex items-center gap-2 hover:underline">
              Lịch phim đang chiếu <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        <div className="hidden min-h-80 flex-col justify-center border-l bg-background px-8 py-7 lg:flex">
          <Suspense fallback={null}>
            <FeaturedPosters />
          </Suspense>
        </div>
      </section>

      <MovieSection title="Phim đang chiếu" status="nowPlaying" priority />
      <MovieSection title="Phim sắp chiếu" status="comingSoon" />
    </div>
  );
}

async function FeaturedPosters() {
  const result = await tryBackend(() => getMovies({ status: "nowPlaying" }));
  if (!result.ok || result.data.length === 0) return null;
  return (
    <div className="flex items-center justify-center gap-4">
      {result.data.slice(0, 2).map((movie) => (
        <Link key={movie.id} href={`/movies/${movie.id}`} className="group w-full max-w-44 min-w-0">
          <Poster src={movie.poster} title={movie.title} priority sizes="176px" className="w-full" />
          <span className="mt-2 block truncate text-sm font-medium group-hover:underline">{movie.title}</span>
        </Link>
      ))}
    </div>
  );
}

function MovieSection({ title, status, priority }: { title: string; status: MovieStatus; priority?: boolean }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-2xl font-semibold tracking-tight">{title}</h2>
        <Link href={`/movies?status=${status}`} className="flex shrink-0 items-center gap-1 text-sm font-medium hover:underline">
          Xem tất cả <ArrowRight className="size-4" />
        </Link>
      </div>
      <Suspense fallback={<MovieGridSkeleton count={4} />}>
        <MovieList status={status} priority={priority} />
      </Suspense>
    </section>
  );
}

async function MovieList({ status, priority }: { status: MovieStatus; priority?: boolean }) {
  const result = await tryBackend(() => getMovies({ status }));
  if (!result.ok) return <ErrorState description={BACKEND_DOWN_HINT} />;
  if (result.data.length === 0) return <p className="text-sm text-muted-foreground">Chưa có phim.</p>;
  return <MovieGrid movies={result.data.slice(0, 8)} priorityCount={priority ? 4 : 0} />;
}
