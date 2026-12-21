import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { MovieWithShowtime } from "@/lib/api/types";
import { ExpandableMovieGrid } from "./expandable-movie-grid";

const movies: MovieWithShowtime[] = Array.from({ length: 6 }, (_, index) => ({
  id: String(index),
  title: `Phim ${index + 1}`,
  poster: "",
  status: "nowPlaying",
  genres: [],
  duration: 90,
  rating: "P",
  synopsis: "",
  trailerUrl: "",
  nextShowtime: index === 0 ? "2026-12-22T11:30:00Z" : null,
}));

test("reveals the remaining films in place and can collapse the list", () => {
  render(<ExpandableMovieGrid movies={movies} />);
  expect(screen.getAllByRole("heading")).toHaveLength(4);
  expect(screen.getByText("18:30 22/12/2026", { selector: "time" })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Xem thêm phim" }));
  expect(screen.getAllByRole("heading")).toHaveLength(6);
  expect(screen.getByRole("heading", { name: "Phim 6" })).toBeVisible();

  fireEvent.click(screen.getByRole("button", { name: "Thu gọn" }));
  expect(screen.getAllByRole("heading")).toHaveLength(4);
});

test("omits the button when all films already fit", () => {
  render(<ExpandableMovieGrid movies={movies.slice(0, 4)} />);
  expect(screen.queryByRole("button", { name: "Xem thêm phim" })).toBeNull();
});
