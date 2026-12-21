import "server-only";
import { cache } from "react";
import { serverGet } from "@/lib/api/server";
import { showtimeStart } from "@/lib/format";
import type { Catalog, Movie, MovieStatus, MovieWithShowtime, Showtime } from "@/lib/api/types";

/** Dữ liệu công khai đọc từ Server Component. Luôn mới (không cache) -> dùng trong <Suspense>. */

export const getCatalog = cache(async (): Promise<Catalog> => {
  return (await serverGet<Catalog>("/api/catalog")) ?? { movies: [], cinemas: [], rooms: [], showtimes: [] };
});

export function withNextShowtimes(movies: Movie[], showtimes: Showtime[], now: number): MovieWithShowtime[] {
  const movieIds = new Set(movies.map((movie) => movie.id));
  const nextByMovie = new Map<string, number>();

  for (const showtime of showtimes) {
    if (!movieIds.has(showtime.movieId)) continue;
    const start = showtimeStart(showtime).getTime();
    const current = nextByMovie.get(showtime.movieId);
    if (start > now && (current === undefined || start < current)) nextByMovie.set(showtime.movieId, start);
  }

  return movies.map((movie) => {
    const start = nextByMovie.get(movie.id);
    return { ...movie, nextShowtime: start === undefined ? null : new Date(start).toISOString() };
  });
}

export async function getMovies(params: { query?: string; status?: MovieStatus } = {}): Promise<Movie[]> {
  const search = new URLSearchParams();
  if (params.query) search.set("query", params.query);
  if (params.status) search.set("status", params.status);
  const qs = search.toString();
  return (await serverGet<Movie[]>(`/api/movies${qs ? `?${qs}` : ""}`)) ?? [];
}

export async function getFeaturedMovies(): Promise<Movie[]> {
  return (await serverGet<Movie[]>("/api/movies/featured")) ?? [];
}

/** Bọc bằng React cache: trang và generateMetadata cùng gọi nhưng chỉ tốn 1 request mỗi lượt render. */
export const getMovie = cache(async (id: string): Promise<Movie | null> => {
  return serverGet<Movie>(`/api/movies/${encodeURIComponent(id)}`);
});

