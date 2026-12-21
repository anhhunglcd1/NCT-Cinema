import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { Movie } from "@/lib/api/types";
import { ExpandableMovieGrid } from "./expandable-movie-grid";

const movies: Movie[] = Array.from({ length: 6 }, (_, index) => ({
  id: String(index),
  title: `Phim ${index + 1}`,
  poster: "",
  status: "nowPlaying",
  genres: [],
  duration: 90,
  rating: "P",
  synopsis: "",
  trailerUrl: "",
}));

test("reveals the remaining films in place and can collapse the list", () => {
  render(<ExpandableMovieGrid movies={movies} />);
  expect(screen.getAllByRole("heading")).toHaveLength(4);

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
