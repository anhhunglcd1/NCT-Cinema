"use client";

import { useState } from "react";
import { CalendarPlus, Pause, Pencil, Play, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmAction } from "@/components/confirm-action";
import { ErrorState, PageTitle } from "@/components/states";
import { errorMessage } from "@/lib/api/http";
import { formatDateTime, formatDuration, showtimeStart } from "@/lib/format";
import type { Movie } from "@/lib/api/types";
import { useAdminCatalog, useSetMovieVisibility } from "../../admin-api";
import { Poster } from "../poster";
import { MovieForm } from "./movie-form";
import { ShowtimeForm } from "./showtime-form";

const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/g, "d");

type MovieDialog = { type: "movie"; movie?: Movie } | { type: "showtime"; movie: Movie };
type MovieSchedule = { count: number; next?: number; last?: number };

export function MoviesAdmin() {
  const catalog = useAdminCatalog();
  const visibility = useSetMovieVisibility();
  const [dialog, setDialog] = useState<MovieDialog | null>(null);
  const [query, setQuery] = useState("");
  const [date, setDate] = useState("");
  const [now] = useState(() => Date.now());

  if (catalog.isPending) return <Skeleton className="h-96 rounded-xl" />;
  if (catalog.error) return <ErrorState description={errorMessage(catalog.error)} />;

  const canSchedule = catalog.data.rooms.length > 0;
  const closeDialog = () => setDialog(null);
  const scheduleMovie = (movie: Movie) => setDialog({ type: "showtime", movie });
  const schedules = new Map<string, MovieSchedule>();
  for (const showtime of catalog.data.showtimes) {
    if (date && showtime.date !== date) continue;
    const schedule = schedules.get(showtime.movieId) ?? { count: 0 };
    const start = showtimeStart(showtime).getTime();
    schedule.count += 1;
    if (date || start > now) {
      schedule.next = Math.min(schedule.next ?? Infinity, start);
    } else {
      schedule.last = Math.max(schedule.last ?? -Infinity, start);
    }
    schedules.set(showtime.movieId, schedule);
  }
  const search = normalize(query.trim());
  const movies = catalog.data.movies
    .filter((movie) => (!date || schedules.has(movie.id)) && normalize(`${movie.title} ${movie.genres.join(" ")}`).includes(search))
    .map((movie) => ({ movie, schedule: schedules.get(movie.id) }))
    .sort((a, b) =>
      (a.schedule?.next ?? Infinity) - (b.schedule?.next ?? Infinity)
      || (b.schedule?.last ?? -Infinity) - (a.schedule?.last ?? -Infinity)
      || a.movie.title.localeCompare(b.movie.title, "vi"),
    );

  return (
    <div>
      <PageTitle title="Phim" description={date ? `${movies.length} phim có suất trong ngày đã chọn.` : `${catalog.data.movies.length} phim trong danh mục.`}>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm phim…" className="w-48 pl-8" aria-label="Tìm phim" />
          </div>
          <label htmlFor="movie-showtime-date" className="text-sm font-medium">Ngày chiếu</label>
          <Input id="movie-showtime-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="w-36" />
          {date && <Button variant="ghost" onClick={() => setDate("")}>Xóa lọc</Button>}
          <Button onClick={() => setDialog({ type: "movie" })}>
            <Plus /> Thêm phim
          </Button>
        </div>
      </PageTitle>

      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-14" />
              <TableHead>Tên phim</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="hidden md:table-cell">Thời lượng</TableHead>
              <TableHead className="hidden lg:table-cell">Thể loại</TableHead>
              <TableHead>{date ? "Suất đầu ngày" : "Lịch chiếu gần nhất"}</TableHead>
              <TableHead className="text-right">Suất</TableHead>
              <TableHead className="w-32" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {movies.map(({ movie, schedule }) => {
              const start = schedule?.next ?? schedule?.last;
              const showtime = start === undefined ? null : new Date(start).toISOString();
              const action = movie.stopped ? "Hiện lại" : "Ngừng phim";
              return (
                <TableRow key={movie.id}>
                  <TableCell>
                    <Poster src={movie.poster} title={movie.title} className="w-10" sizes="40px" />
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">{movie.title}</div>
                    <div className="text-xs text-muted-foreground">
                      {movie.rating}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={!movie.stopped && movie.status === "nowPlaying" ? "default" : "secondary"}>
                      {movie.stopped ? "Đã ngừng" : movie.status === "nowPlaying" ? "Đang chiếu" : "Sắp chiếu"}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{formatDuration(movie.duration)}</TableCell>
                  <TableCell className="hidden max-w-56 truncate lg:table-cell">{movie.genres.join(", ")}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {showtime ? (
                      <>
                        <time dateTime={showtime}>{formatDateTime(showtime)}</time>
                        {schedule?.next === undefined && <div className="text-xs text-muted-foreground">Đã chiếu</div>}
                      </>
                    ) : <span className="text-muted-foreground">Chưa có lịch</span>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{schedule?.count ?? 0}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Thêm suất chiếu cho ${movie.title}`}
                        title={canSchedule ? "Thêm suất chiếu" : "Cần tạo phòng chiếu trước"}
                        disabled={!canSchedule}
                        onClick={() => scheduleMovie(movie)}
                      >
                        <CalendarPlus />
                      </Button>
                      <Button variant="ghost" size="icon-sm" aria-label={`Sửa ${movie.title}`} onClick={() => setDialog({ type: "movie", movie })}>
                        <Pencil />
                      </Button>
                      <ConfirmAction
                        title={`${action} “${movie.title}”?`}
                        description={movie.stopped
                          ? "Phim và các suất chiếu sẽ xuất hiện lại trong danh mục công khai."
                          : "Phim và các suất chiếu sẽ ẩn khỏi danh mục công khai. Khách vẫn xem được vé đã có."}
                        confirmLabel={action}
                        onConfirm={() =>
                          visibility.mutate({ id: movie.id, stopped: !movie.stopped }, {
                            onSuccess: () => toast.success(movie.stopped ? "Đã hiện lại phim." : "Đã ngừng phim."),
                            onError: (e) => toast.error(errorMessage(e)),
                          })
                        }
                        trigger={
                          <Button size="sm" variant="ghost" disabled={visibility.isPending} aria-label={`${action} ${movie.title}`}>
                            {movie.stopped ? <Play /> : <Pause />} {action}
                          </Button>
                        }
                      />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            {movies.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                  {date && !search ? "Không có phim chiếu trong ngày này." : "Không có phim phù hợp."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={dialog !== null} onOpenChange={(open) => { if (!open) closeDialog(); }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{dialog?.type === "showtime" ? "Thêm suất chiếu" : dialog?.movie ? "Sửa phim" : "Thêm phim"}</DialogTitle>
            <DialogDescription>
              {dialog?.type === "showtime" ? "Ngày và giờ chiếu theo giờ Việt Nam." : "Thời lượng dùng để kiểm tra trùng lịch trong cùng phòng chiếu."}
            </DialogDescription>
          </DialogHeader>
          {dialog?.type === "movie" && (
            <MovieForm key={dialog.movie?.id ?? "new"} movie={dialog.movie} onDone={closeDialog} onSchedule={canSchedule ? scheduleMovie : undefined} />
          )}
          {dialog?.type === "showtime" && (
            <ShowtimeForm key={dialog.movie.id} movie={dialog.movie} catalog={catalog.data} onDone={closeDialog} />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
