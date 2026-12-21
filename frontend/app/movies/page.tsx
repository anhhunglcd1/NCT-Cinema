import type { Metadata } from "next";
import { Suspense } from "react";
import { MovieGrid } from "@/components/MovieCard";
import { BACKEND_DOWN_HINT, EmptyState, ErrorState, MovieGridSkeleton } from "@/components/states";
import { Skeleton } from "@/components/ui/skeleton";
import { MovieFilters } from "@/features/catalog/components/movie-filters";
import { getCatalog, getMovies, withNextShowtimes } from "@/features/catalog/server";
import { tryBackend } from "@/lib/api/server";
import type { MovieStatus } from "@/lib/api/types";

export const metadata: Metadata = { title: "Phim" };

export default function MoviesPage({ searchParams }: PageProps<"/movies">) {
  return (
    <div className="cinema-container py-8 sm:py-12">
      <div className="mb-8 space-y-5 border-b pb-6">
        <h1 className="text-[28px] font-semibold tracking-tight">Phim tại NCT Cinema</h1>
        <Suspense fallback={<Skeleton className="h-14 w-full rounded-full sm:max-w-2xl" />}>
          <MovieFilters />
        </Suspense>
      </div>
      <Suspense fallback={<MovieGridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function Results({ searchParams }: { searchParams: PageProps<"/movies">["searchParams"] }) {
  const params = await searchParams;
  const query = first(params.query)?.trim() || undefined;
  const rawStatus = first(params.status);
  const status: MovieStatus | undefined =
    rawStatus === "nowPlaying" || rawStatus === "comingSoon" ? rawStatus : undefined;

  const [result, catalog] = await Promise.all([tryBackend(() => getMovies({ query, status })), tryBackend(getCatalog)]);
  if (!result.ok) return <ErrorState description={BACKEND_DOWN_HINT} />;
  if (result.data.length === 0) {
    return <EmptyState title="Không tìm thấy phim phù hợp" description="Thử từ khóa khác hoặc bỏ bớt bộ lọc." />;
  }
  return <MovieGrid movies={catalog.ok ? withNextShowtimes(result.data, catalog.data.showtimes, catalog.at) : result.data} priorityCount={4} />;
}
