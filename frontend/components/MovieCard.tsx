import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Poster } from "@/features/catalog/components/poster";
import { formatDateTime, formatDuration } from "@/lib/format";
import type { MovieWithShowtime } from "@/lib/api/types";

export function MovieCard({ movie, priority }: { movie: MovieWithShowtime; priority?: boolean }) {
  const showtime = movie.currentShowtime ?? movie.nextShowtime;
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
        {showtime && (
          <p className="flex items-start gap-1.5 text-sm text-muted-foreground">
            <CalendarClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              {movie.currentShowtime ? "Đang chiếu từ" : "Suất tiếp theo"}{" "}
              <time dateTime={showtime} className="font-medium text-foreground">{formatDateTime(showtime)}</time>
            </span>
          </p>
        )}
        {showtime === null && <p className="text-sm text-muted-foreground">Chưa có suất chiếu sắp tới</p>}
      </div>
    </Link>
  );
}

export function MovieGrid({ movies, priorityCount = 0 }: { movies: MovieWithShowtime[]; priorityCount?: number }) {
  return (
    <div className="movie-grid">
      {movies.map((movie, i) => (
        <MovieCard key={movie.id} movie={movie} priority={i < priorityCount} />
      ))}
    </div>
  );
}
