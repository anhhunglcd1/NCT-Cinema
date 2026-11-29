"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmDelete } from "@/components/confirm-action";
import { ErrorState, PageTitle } from "@/components/states";
import { indexCatalog } from "../../api";
import { errorMessage } from "@/lib/api/http";
import { formatDay, formatVnd, showtimeStart } from "@/lib/format";
import type { Showtime } from "@/lib/api/types";
import { useAdminCatalog, useDeleteShowtime } from "../../admin-api";
import { ShowtimeForm } from "./showtime-form";

const ALL = "all";
const PAGE = 50;

export function ShowtimesAdmin() {
  const catalog = useAdminCatalog();
  const deleteShowtime = useDeleteShowtime();
  const [editing, setEditing] = useState<Showtime | "new" | null>(null);
  const [movieId, setMovieId] = useState(ALL);
  const [cinemaId, setCinemaId] = useState(ALL);
  const [date, setDate] = useState("");
  const [showPast, setShowPast] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [now] = useState(() => Date.now());

  const index = useMemo(() => indexCatalog(catalog.data), [catalog.data]);
  const ticketCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const t of catalog.data?.tickets ?? []) counts.set(t.showtimeId, (counts.get(t.showtimeId) ?? 0) + 1);
    return counts;
  }, [catalog.data]);

  if (catalog.isPending) return <Skeleton className="h-96 rounded-xl" />;
  if (catalog.error) return <ErrorState description={errorMessage(catalog.error)} />;

  const rows = catalog.data.showtimes
    .filter((s) => movieId === ALL || s.movieId === movieId)
    .filter((s) => cinemaId === ALL || s.cinemaId === cinemaId)
    .filter((s) => !date || s.date === date)
    .filter((s) => showPast || showtimeStart(s).getTime() > now)
    .sort((a, b) => showtimeStart(a).getTime() - showtimeStart(b).getTime());

  return (
    <div>
      <PageTitle title="Suất chiếu" description="Hệ thống tự chặn suất trùng giờ trong cùng phòng (theo thời lượng phim).">
        <Button onClick={() => setEditing("new")} disabled={catalog.data.rooms.length === 0 || catalog.data.movies.length === 0}>
          <Plus /> Thêm suất
        </Button>
      </PageTitle>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select value={movieId} onValueChange={(v) => { setMovieId(v); setLimit(PAGE); }}>
          <SelectTrigger className="w-56" aria-label="Lọc theo phim">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả phim</SelectItem>
            {catalog.data.movies.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.title}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={cinemaId} onValueChange={(v) => { setCinemaId(v); setLimit(PAGE); }}>
          <SelectTrigger className="w-52" aria-label="Lọc theo rạp">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả rạp</SelectItem>
            {catalog.data.cinemas.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" aria-label="Lọc theo ngày" />
        <div className="flex items-center gap-2">
          <Switch id="show-past" checked={showPast} onCheckedChange={setShowPast} />
          <Label htmlFor="show-past">Hiện suất đã chiếu</Label>
        </div>
      </div>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thời gian</TableHead>
              <TableHead>Phim</TableHead>
              <TableHead className="hidden md:table-cell">Rạp · Phòng</TableHead>
              <TableHead className="text-right">Giá</TableHead>
              <TableHead className="text-right">Vé</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.slice(0, limit).map((s) => {
              const past = showtimeStart(s).getTime() <= now;
              const sold = ticketCount.get(s.id) ?? 0;
              return (
                <TableRow key={s.id} className={past ? "opacity-60" : undefined}>
                  <TableCell className="whitespace-nowrap">
                    <span className="font-medium tabular-nums">{s.time}</span>{" "}
                    <span className="text-muted-foreground capitalize">{formatDay(s.date)}</span>
                    {past && (
                      <Badge variant="secondary" className="ml-2">
                        Đã chiếu
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="max-w-56 truncate">{index.movie(s.movieId)?.title ?? s.movieId}</TableCell>
                  <TableCell className="hidden md:table-cell">
                    {index.cinema(s.cinemaId)?.name} · {index.room(s.roomId)?.name}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{formatVnd(s.price)}</TableCell>
                  <TableCell className="text-right tabular-nums">{sold}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Sửa suất chiếu"
                        title={sold ? "Suất đã có vé, không sửa được" : undefined}
                        disabled={sold > 0 || past}
                        onClick={() => setEditing(s)}
                      >
                        <Pencil />
                      </Button>
                      <ConfirmDelete
                        title="Xóa suất chiếu này?"
                        disabled={sold > 0 || deleteShowtime.isPending}
                        onConfirm={() =>
                          deleteShowtime.mutate(s.id, {
                            onSuccess: () => toast.success("Đã xóa suất chiếu."),
                            onError: (e) => toast.error(errorMessage(e)),
                          })
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  Không có suất chiếu phù hợp.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {rows.length > limit && (
        <div className="mt-4 flex justify-center">
          <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
            Xem thêm ({rows.length - limit} suất)
          </Button>
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Thêm suất chiếu" : "Sửa suất chiếu"}</DialogTitle>
            <DialogDescription>Giờ chiếu theo giờ Việt Nam.</DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <ShowtimeForm
              key={editing === "new" ? "new" : editing.id}
              showtime={editing === "new" ? undefined : editing}
              catalog={catalog.data}
              onDone={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
