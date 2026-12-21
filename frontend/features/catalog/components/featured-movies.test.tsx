import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { Movie } from "@/lib/api/types";
import { FeaturedMovies } from "./featured-movies";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const movies: Movie[] = ["Phim A", "Phim B"].map((title, index) => ({
  id: String(index),
  title,
  poster: "",
  status: "nowPlaying",
  genres: [],
  duration: 90,
  rating: "P",
  synopsis: "",
  trailerUrl: "",
}));

test("changes films every five seconds and stops while paused", () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  render(<FeaturedMovies movies={movies} />);

  act(() => vi.advanceTimersByTime(4_999));
  expect(screen.getByText("Phim A", { selector: "a > span" })).toBeVisible();

  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByText("Phim B", { selector: "a > span" })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Tạm dừng chuyển phim" }));
  act(() => vi.advanceTimersByTime(5_000));
  expect(screen.getByText("Phim B", { selector: "a > span" })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Phim tiếp theo" }));
  expect(screen.getByText("Phim A", { selector: "a > span" })).toBeVisible();

  const secondDot = screen.getByRole("button", { name: "Chọn phim Phim B" });
  fireEvent.click(secondDot);
  expect(secondDot).toHaveAttribute("aria-current", "true");
  expect(screen.getByText("Phim B", { selector: "a > span" })).toBeVisible();
});
