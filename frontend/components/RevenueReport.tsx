"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErrorState, PageTitle } from "@/components/states";
import { useCatalog } from "@/features/catalog/api";
import { revenueCsv, revenueRows, useRevenue, type RevenueRange } from "@/features/auth-payment/revenue";
import { errorMessage } from "@/lib/api/http";
import { addDays, formatDay, formatVnd, todayInVietnam } from "@/lib/format";

const PRESETS = [
  { label: "7 ngày", days: 7 },
  { label: "30 ngày", days: 30 },
  { label: "Tất cả", days: 0 },
] as const;

export function RevenueReport() {
  const [today] = useState(() => todayInVietnam());
  const [range, setRange] = useState<RevenueRange>({ from: addDays(today, -29), to: today });
  const revenue = useRevenue(range);
  const catalog = useCatalog();
  const rows = useMemo(
    () => (revenue.data ? revenueRows(revenue.data, catalog.data?.movies ?? []) : []),
    [revenue.data, catalog.data],
  );
  const invalidRange = !!range.from && !!range.to && range.from > range.to;

  const exportCsv = () => {
    if (!revenue.data) return;
    const blob = new Blob([revenueCsv(revenue.data, rows, range)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `doanh-thu_${range.from ?? "all"}_${range.to ?? "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const daily = revenue.data ? Object.entries(revenue.data.daily) : [];
  const maxDaily = Math.max(1, ...daily.map(([, v]) => v));

  return (
    <div className="space-y-6">
      <PageTitle title="Doanh thu" description="Chỉ tính vé đã xác nhận và đã thanh toán, theo ngày đặt vé (giờ Việt Nam).">
        <Button variant="outline" onClick={exportCsv} disabled={!revenue.data || revenue.isFetching}>
          <Download /> Xuất CSV
        </Button>
      </PageTitle>

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label htmlFor="rev-from">Từ ngày</Label>
          <Input id="rev-from" type="date" value={range.from ?? ""} max={range.to} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value || undefined }))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rev-to">Đến ngày</Label>
          <Input id="rev-to" type="date" value={range.to ?? ""} min={range.from} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value || undefined }))} />
        </div>
        <div className="flex gap-1">
          {PRESETS.map((p) => (
            <Button
              key={p.label}
              variant="ghost"
              size="sm"
              onClick={() => setRange(p.days ? { from: addDays(today, -(p.days - 1)), to: today } : {})}
            >
              {p.label}
            </Button>
          ))}
        </div>
      </div>

      {invalidRange ? (
        <ErrorState title="Khoảng ngày không hợp lệ" description="Ngày bắt đầu phải trước ngày kết thúc." />
      ) : revenue.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : revenue.error ? (
        <ErrorState description={errorMessage(revenue.error)} />
      ) : (
        <div className={revenue.isFetching ? "space-y-6 opacity-70 transition-opacity" : "space-y-6"}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat title="Doanh thu" value={formatVnd(revenue.data.total)} />
            <Stat title="Đơn đã thanh toán" value={revenue.data.orderCount.toLocaleString("vi-VN")} />
            <Stat title="Ghế đã bán" value={revenue.data.ticketCount.toLocaleString("vi-VN")} />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Theo ngày</CardTitle>
              <CardDescription>Doanh thu theo ngày đặt vé.</CardDescription>
            </CardHeader>
            <CardContent>
              {daily.length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có doanh thu trong khoảng này.</p>
              ) : (
                <ul className="space-y-2">
                  {daily.map(([day, amount]) => (
                    <li key={day} className="grid grid-cols-[88px_1fr_120px] items-center gap-3 text-sm">
                      <span className="text-muted-foreground capitalize">{formatDay(day)}</span>
                      <div className="h-3 rounded-full bg-muted">
                        <div className="h-3 rounded-full bg-primary" style={{ width: `${(amount / maxDaily) * 100}%` }} />
                      </div>
                      <span className="text-right tabular-nums">{formatVnd(amount)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Theo phim</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Phim</TableHead>
                    <TableHead className="text-right">Ghế</TableHead>
                    <TableHead className="text-right">Doanh thu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => (
                    <TableRow key={r.movieId}>
                      <TableCell>{r.title}</TableCell>
                      <TableCell className="text-right tabular-nums">{r.seats}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatVnd(r.revenue)}</TableCell>
                    </TableRow>
                  ))}
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="py-6 text-center text-muted-foreground">
                        Chưa có dữ liệu.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function Stat({ title, value }: { title: string; value: string }) {
  return (
    <Card>
      <CardHeader>
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
      </CardHeader>
    </Card>
  );
}
