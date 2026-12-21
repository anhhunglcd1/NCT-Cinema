import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Poster } from "@/features/catalog/components/poster";
import { formatDuration } from "@/lib/format";
import type { Movie } from "@/lib/api/types";

export function MovieCard({ movie, priority }: { movie: Movie; priority?: boolean }) {
  return (
    <Link href={`/movies/${movie.id}`} className="group flex flex-col gap-3 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <div className="relative overflow-hidden rounded-lg">
        <Poster
          src={movie.poster}
          title={movie.title}
          priority={priority}
          sizes="(min-width: 1128px) 290px, (min-width: 744px) 33vw, 50vw"
          className="motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.035]"
        />
        <Badge className="absolute top-3 left-3 bg-white px-2.5 text-[#222222]">
          {movie.rating}
        </Badge>
      </div>
      <div className="space-y-1">
        <h3 className="line-clamp-2 font-semibold leading-snug group-hover:underline">{movie.title}</h3>
        <p className="truncate text-sm text-muted-foreground">{movie.genres.join(", ")}</p>
        <p className="text-sm text-muted-foreground">
          {formatDuration(movie.duration)}{movie.status === "comingSoon" && " · Sắp chiếu"}
        </p>
      </div>
    </Link>
  );
}

export function MovieGrid({ movies, priorityCount = 0 }: { movies: Movie[]; priorityCount?: number }) {
  return (
    <div className="movie-grid">
      {movies.map((movie, i) => (
        <MovieCard key={movie.id} movie={movie} priority={i < priorityCount} />
      ))}
    </div>
  );
}
