"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Movie } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Poster } from "./poster";

const SLIDE_INTERVAL = 5_000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

// Ảnh ngang TMDB mặc định cho các phim đã có trong danh mục NCT Cinema.
const DEFAULT_BACKDROPS = new Map([
  ["31da5d9b-5343-4e28-ac83-fa11e2035d46", "harry-potter-chamber-of-secrets"],
  ["avatar-water", "avatar-water"],
  ["dune-two", "dune-two"],
  ["inception", "inception"],
  ["interstellar", "interstellar"],
  ["spirited-away", "spirited-away"],
  ["your-name", "your-name"],
]);

function subscribeToMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function FeaturedMovies({ movies }: { movies: (Movie & { nextShowtime?: string })[] }) {
  const [index, setIndex] = useState(0);
  const [play, setPlay] = useState<boolean>();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeToMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
  const playing = play ?? !reducedMotion;
  const count = movies.length;

  useEffect(() => {
    if (!playing || hovered || focused || count < 2) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((current) => (current + 1) % count);
    }, SLIDE_INTERVAL);
    return () => window.clearInterval(timer);
  }, [count, focused, hovered, playing]);

  const current = count > 0 ? index % count : 0;
  const movie = movies[current];
  if (!movie) return null;
  const backdropFile = DEFAULT_BACKDROPS.get(movie.id);
  const landscapePoster = movie.landscapePoster || (backdropFile ? `/backdrops/${backdropFile}.jpg` : null);

  return (
    <section
      aria-label="Phim nổi bật"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      className="min-w-0 overflow-hidden rounded-2xl border bg-card"
    >
      <div aria-live={playing && !focused ? "off" : "polite"}>
        <Link href={`/movies/${encodeURIComponent(movie.id)}`} className="group block">
          <Poster
            key={movie.id}
            src={landscapePoster || movie.poster}
            title={movie.title}
            priority={current === 0}
            sizes="(min-width: 1280px) 1200px, 100vw"
            className="aspect-video max-h-[480px] w-full rounded-none bg-foreground/10"
            imageClassName={landscapePoster ? undefined : "object-contain"}
          />
          <span className="mx-4 mt-4 block text-lg font-semibold group-hover:underline sm:mx-6">{movie.title}</span>
        </Link>
        <p className="mx-4 mt-1 mb-4 text-sm text-muted-foreground sm:mx-6">
          {movie.nextShowtime ? (
            <>Suất chiếu tiếp theo · <time dateTime={movie.nextShowtime}>{formatDateTime(movie.nextShowtime)}</time></>
          ) : "Chưa có suất chiếu sắp tới"}
        </p>
      </div>
      {count > 1 && (
        <div className="flex items-center justify-between gap-2 px-4 pb-4 sm:px-6">
          <div role="group" aria-label="Chọn phim nổi bật" className="flex items-center">
            {movies.map((item, position) => (
              <button
                key={item.id}
                type="button"
                aria-label={`Chọn phim ${item.title}`}
                aria-current={position === current ? "true" : undefined}
                onClick={() => setIndex(position)}
                className="group/dot grid size-7 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "size-2.5 rounded-full",
                    position === current ? "bg-[var(--brand)]" : "bg-muted-foreground/60 group-hover/dot:bg-foreground",
                  )}
                />
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="icon-lg" className="rounded-full" aria-label="Phim trước" onClick={() => setIndex((value) => (value + count - 1) % count)}>
              <ChevronLeft />
            </Button>
            <Button type="button" variant="outline" size="icon-lg" className="rounded-full" aria-label={playing ? "Tạm dừng chuyển phim" : "Tự động chuyển phim"} onClick={() => setPlay(!playing)}>
              {playing ? <Pause /> : <Play />}
            </Button>
            <Button type="button" variant="outline" size="icon-lg" className="rounded-full" aria-label="Phim tiếp theo" onClick={() => setIndex((value) => (value + 1) % count)}>
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
