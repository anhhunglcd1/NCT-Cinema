"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/http";
import type { Movie, Revenue } from "@/lib/api/types";

export interface RevenueRange {
  from?: string;
  to?: string;
}

/** Doanh thu theo ngày đặt vé (giờ VN); backend chỉ tính vé confirmed + payment paid. */
export function useRevenue(range: RevenueRange) {
  return useQuery({
    queryKey: ["admin", "revenue", range.from ?? "", range.to ?? ""],
    queryFn: () => {
      const search = new URLSearchParams();
      if (range.from) search.set("from", range.from);
      if (range.to) search.set("to", range.to);
      const qs = search.toString();
      return api<Revenue>(`/api/admin/revenue${qs ? `?${qs}` : ""}`);
    },
    placeholderData: keepPreviousData,
  });
}

export interface MovieRevenueRow {
  movieId: string;
  title: string;
  revenue: number;
  seats: number;
}

export function revenueRows(report: Revenue, movies: Movie[]): MovieRevenueRow[] {
  const titles = new Map(movies.map((m) => [m.id, m.title]));
  return Object.entries(report.byMovie)
    .map(([movieId, revenue]) => ({
      movieId,
      title: titles.get(movieId) ?? movieId,
      revenue,
      seats: report.byMovieCount[movieId] ?? 0,
    }))
    .sort((a, b) => b.revenue - a.revenue);
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** CSV dùng đúng dữ liệu của một lần gọi API (tổng, theo phim, theo ngày nhất quán với nhau). */
export function revenueCsv(report: Revenue, rows: MovieRevenueRow[], range: RevenueRange): string {
  const lines: (string | number)[][] = [
    ["Báo cáo doanh thu NCT Cinema"],
    ["Từ ngày", range.from ?? "(tất cả)", "Đến ngày", range.to ?? "(tất cả)"],
    ["Tổng doanh thu (VND)", report.total],
    ["Số đơn", report.orderCount],
    ["Số ghế", report.ticketCount],
    [],
    ["Phim", "Số ghế", "Doanh thu (VND)"],
    ...rows.map((r) => [r.title, r.seats, r.revenue]),
    [],
    ["Ngày", "Doanh thu (VND)"],
    ...Object.entries(report.daily).map(([day, amount]) => [day, amount]),
  ];
  // BOM để Excel đọc đúng tiếng Việt.
  return "﻿" + lines.map((line) => line.map(csvCell).join(",")).join("\r\n");
}
