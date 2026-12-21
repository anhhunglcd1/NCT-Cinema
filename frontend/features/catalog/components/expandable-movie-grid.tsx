"use client";

import { useId, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { MovieGrid } from "@/components/MovieCard";
import { Button } from "@/components/ui/button";
import type { MovieWithShowtime } from "@/lib/api/types";

const INITIAL_MOVIES = 4;

export function ExpandableMovieGrid({ movies }: { movies: MovieWithShowtime[] }) {
  const gridId = useId();
  const [expanded, setExpanded] = useState(false);
  const visibleMovies = expanded ? movies : movies.slice(0, INITIAL_MOVIES);

  return (
    <>
      <div id={gridId}>
        <MovieGrid movies={visibleMovies} priorityCount={INITIAL_MOVIES} />
      </div>
      {movies.length > INITIAL_MOVIES && (
        <div className="mt-6 flex justify-center">
          <Button
            type="button"
            variant="outline"
            size="lg"
            aria-controls={gridId}
            aria-expanded={expanded}
            onClick={() => setExpanded((current) => !current)}
          >
            {expanded ? <>Thu gọn <ChevronUp /></> : <>Xem thêm phim <ChevronDown /></>}
          </Button>
        </div>
      )}
    </>
  );
}
