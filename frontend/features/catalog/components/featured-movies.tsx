"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Movie } from "@/lib/api/types";
import { Poster } from "./poster";

const SLIDE_INTERVAL = 5_000;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToMotion(onChange: () => void) {
  const media = window.matchMedia(REDUCED_MOTION);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function FeaturedMovies({ movies }: { movies: Movie[] }) {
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

  return (
    <section
      aria-label="Phim nổi bật"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
      className="min-w-0"
    >
      <div aria-live={playing && !focused ? "off" : "polite"}>
        <Link href={`/movies/${encodeURIComponent(movie.id)}`} className="group block">
          <Poster
            key={movie.id}
            src={movie.landscapePoster || movie.poster}
            title={movie.title}
            priority={current === 0}
            sizes="(min-width: 1024px) 520px, 100vw"
            className="aspect-video w-full bg-foreground/10"
            imageClassName={movie.landscapePoster ? undefined : "object-contain"}
          />
          <span className="mt-3 block font-semibold group-hover:underline">{movie.title}</span>
        </Link>
      </div>
      {count > 1 && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-sm text-muted-foreground">{current + 1} / {count}</span>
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
