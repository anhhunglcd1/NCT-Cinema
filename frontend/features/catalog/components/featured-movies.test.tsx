import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import type { Movie } from "@/lib/api/types";
import { FeaturedMovies } from "./featured-movies";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const movies: (Movie & { nextShowtime?: string })[] = ["Phim A", "Phim B"].map((title, index) => ({
  id: String(index),
  title,
  poster: "",
  status: "nowPlaying",
  genres: [],
  duration: 90,
  rating: "P",
  synopsis: "",
  trailerUrl: "",
  nextShowtime: index === 0 ? "2026-12-22T11:30:00Z" : undefined,
}));

test("changes films every five seconds and stops while paused", () => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.spyOn(document, "hidden", "get").mockReturnValue(false);
  render(<FeaturedMovies movies={movies} />);
  fireEvent.pointerOver(screen.getByRole("region", { name: "Phim nổi bật" }), { pointerType: "mouse" });

  act(() => vi.advanceTimersByTime(4_999));
  expect(screen.getByText("Phim A", { selector: "a > span" })).toBeVisible();
  expect(screen.getByText("18:30 22/12/2026", { selector: "time" })).toBeVisible();

  act(() => vi.advanceTimersByTime(1));
  expect(screen.getByText("Phim B", { selector: "a > span" })).toBeVisible();
  expect(screen.getByText("Chưa có suất chiếu sắp tới")).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Tạm dừng chuyển phim" }));
  act(() => vi.advanceTimersByTime(5_000));
  expect(screen.getByText("Phim B", { selector: "a > span" })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Phim tiếp theo" }));
  expect(screen.getByText("Phim A", { selector: "a > span" })).toBeVisible();

  const secondDot = screen.getByRole("button", { name: "Chọn phim Phim B" });
  fireEvent.click(secondDot);
  expect(secondDot).toHaveAttribute("aria-current", "true");
  expect(screen.getByText("Phim B", { selector: "a > span" })).toBeVisible();

  const playButton = screen.getByRole("button", { name: "Tự động chuyển phim" });
  act(() => playButton.focus());
  fireEvent.click(playButton);
  act(() => vi.advanceTimersByTime(5_000));
  expect(screen.getByText("Phim A", { selector: "a > span" })).toBeVisible();
});
