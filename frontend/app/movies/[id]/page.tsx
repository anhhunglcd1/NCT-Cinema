import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BACKEND_DOWN_HINT, ErrorState } from "@/components/states";
import { MovieDetails } from "@/components/MovieDetails";
import { ShowtimePicker } from "@/components/ShowtimePicker";
import { Skeleton } from "@/components/ui/skeleton";
import { getCatalog, getMovie } from "@/features/catalog/server";
import { tryBackend } from "@/lib/api/server";

export async function generateMetadata({ params }: PageProps<"/movies/[id]">): Promise<Metadata> {
  const { id } = await params;
  const result = await tryBackend(() => getMovie(id));
  if (!result.ok || !result.data) return { title: "Phim" };
  return { title: result.data.title, description: result.data.synopsis.slice(0, 160) };
}

export default function MoviePage({ params }: PageProps<"/movies/[id]">) {
  return (
    <div className="cinema-container max-w-[1120px] py-8 sm:py-12">
      <Link href="/movies" className="mb-6 inline-flex items-center gap-2 text-sm font-medium hover:underline">
        <ArrowLeft className="size-4" /> Danh sách phim
      </Link>
      <Suspense fallback={<MovieSkeleton />}>
        <MovieContent params={params} />
      </Suspense>
    </div>
  );
}

async function MovieContent({ params }: { params: PageProps<"/movies/[id]">["params"] }) {
  const { id } = await params;
  const result = await tryBackend(() => Promise.all([getMovie(id), getCatalog()]));
  if (!result.ok) return <ErrorState description={BACKEND_DOWN_HINT} />;
  const [movie, catalog] = result.data;
  if (!movie) notFound();
  const showtimes = catalog.showtimes.filter((s) => s.movieId === movie.id);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.75fr)]">
      <MovieDetails movie={movie} />
      <section className="min-w-0 space-y-4 rounded-lg border bg-card p-5 sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
        <h2 className="text-xl font-semibold tracking-tight">Lịch chiếu</h2>
        <ShowtimePicker showtimes={showtimes} cinemas={catalog.cinemas} rooms={catalog.rooms} now={result.at} />
      </section>
    </div>
  );
}

function MovieSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.75fr)]">
      <Skeleton className="aspect-[4/3] w-full rounded-lg" />
      <Skeleton className="h-72 w-full rounded-lg" />
    </div>
  );
}
