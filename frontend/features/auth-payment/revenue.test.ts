import { describe, expect, it } from "vitest";
import { safeNext } from "@/components/AuthForm";
import type { Movie, Revenue } from "@/lib/api/types";
import { revenueCsv, revenueRows } from "./revenue";

const report: Revenue = {
  total: 425000,
  ticketCount: 5,
  orderCount: 2,
  byMovie: { a: 170000, b: 255000 },
  byMovieCount: { a: 2, b: 3 },
  daily: { "2026-11-20": 170000, "2026-11-21": 255000 },
};
const movies = [{ id: "a", title: "Phim A" }, { id: "b", title: 'Phim "B", phần 2' }] as Movie[];

describe("revenueRows", () => {
  it("ghép tên phim và sắp theo doanh thu giảm dần", () => {
    expect(revenueRows(report, movies)).toEqual([
      { movieId: "b", title: 'Phim "B", phần 2', revenue: 255000, seats: 3 },
      { movieId: "a", title: "Phim A", revenue: 170000, seats: 2 },
    ]);
  });
});

describe("revenueCsv", () => {
  it("có BOM cho Excel và escape dấu phẩy/ngoặc kép", () => {
    const csv = revenueCsv(report, revenueRows(report, movies), { from: "2026-11-20", to: "2026-11-21" });
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"Phim ""B"", phần 2",3,255000');
    expect(csv).toContain("2026-11-21,255000");
  });
});

describe("safeNext (chống open redirect sau đăng nhập)", () => {
  it.each([
    [null, "/"],
    ["/my-tickets", "/my-tickets"],
    ["//evil.example", "/"],
    ["https://evil.example", "/"],
    ["/login?next=/x", "/"],
  ])("%s -> %s", (input, expected) => {
    expect(safeNext(input)).toBe(expected);
  });
});
