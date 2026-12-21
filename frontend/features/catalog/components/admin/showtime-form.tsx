"use client";

import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { errorMessage } from "@/lib/api/http";
import { addDays, isUpcoming, todayInVietnam } from "@/lib/format";
import type { Catalog, Movie, Showtime } from "@/lib/api/types";
import { useSaveShowtime } from "../../admin-api";

const schema = z
  .object({
    movieId: z.string().min(1, "Chọn phim."),
    cinemaId: z.string().min(1, "Chọn rạp."),
    roomId: z.string().min(1, "Chọn phòng."),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày."),
    time: z.string().regex(/^\d{2}:\d{2}$/, "Chọn giờ."),
    price: z.coerce.number<number>().int().min(1000, "Giá tối thiểu 1.000 ₫.").max(10_000_000, "Giá tối đa 10.000.000 ₫."),
  })
  .refine((v) => isUpcoming(v), { path: ["time"], message: "Suất chiếu phải bắt đầu trong tương lai." });
type Values = z.infer<typeof schema>;

export function ShowtimeForm({
  showtime,
  movie,
  catalog,
  onDone,
}: {
  showtime?: Showtime;
  movie?: Pick<Movie, "id" | "title">;
  catalog: Catalog;
  onDone: () => void;
}) {
  const save = useSaveShowtime();
  const firstRoom = catalog.rooms[0];
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      movieId: showtime?.movieId ?? movie?.id ?? catalog.movies[0]?.id ?? "",
      cinemaId: showtime?.cinemaId ?? firstRoom?.cinemaId ?? "",
      roomId: showtime?.roomId ?? firstRoom?.id ?? "",
      date: showtime?.date ?? addDays(todayInVietnam(), 1),
      time: showtime?.time.slice(0, 5) ?? "19:00",
      price: showtime?.price ?? 85_000,
    },
  });
  const errors = form.formState.errors;
  const cinemaId = useWatch({ control: form.control, name: "cinemaId" });
  const rooms = catalog.rooms.filter((r) => r.cinemaId === cinemaId);

  const onSubmit = form.handleSubmit((input) =>
    save.mutate(
      { id: showtime?.id, input },
      {
        onSuccess: () => {
          toast.success(showtime ? "Đã cập nhật suất chiếu." : "Đã thêm suất chiếu.");
          onDone();
        },
      },
    ),
  );

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <FieldGroup className="gap-4">
        {save.isError && (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage(save.error)}</AlertDescription>
          </Alert>
        )}
        <Field data-invalid={!!errors.movieId}>
          <FieldLabel htmlFor="st-movie">Phim</FieldLabel>
          {movie ? (
            <Input id="st-movie" value={movie.title} readOnly />
          ) : (
            <Controller
              control={form.control}
              name="movieId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="st-movie" className="w-full">
                    <SelectValue placeholder="Chọn phim" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalog.movies.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.title} ({m.duration}′)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
          <FieldError errors={[errors.movieId]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.cinemaId}>
            <FieldLabel>Rạp</FieldLabel>
            <Controller
              control={form.control}
              name="cinemaId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  disabled={!!showtime}
                  onValueChange={(value) => {
                    field.onChange(value);
                    form.setValue("roomId", catalog.rooms.find((r) => r.cinemaId === value)?.id ?? "");
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Chọn rạp" />
                  </SelectTrigger>
                  <SelectContent>
                    {catalog.cinemas.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field data-invalid={!!errors.roomId}>
            <FieldLabel>Phòng</FieldLabel>
            <Controller
              control={form.control}
              name="roomId"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange} disabled={!!showtime}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder={rooms.length ? "Chọn phòng" : "Rạp chưa có phòng"} />
                  </SelectTrigger>
                  <SelectContent>
                    {rooms.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            <FieldError errors={[errors.roomId]} />
          </Field>
        </div>
        {showtime && <FieldDescription>Muốn đổi phòng, hãy tạo suất mới.</FieldDescription>}
        <div className="grid gap-4 sm:grid-cols-3">
          <Field data-invalid={!!errors.date}>
            <FieldLabel htmlFor="st-date">Ngày chiếu</FieldLabel>
            <Input id="st-date" type="date" min={todayInVietnam()} {...form.register("date")} />
            <FieldError errors={[errors.date]} />
          </Field>
          <Field data-invalid={!!errors.time}>
            <FieldLabel htmlFor="st-time">Giờ chiếu</FieldLabel>
            <Input id="st-time" type="time" step={60} {...form.register("time")} />
            <FieldError errors={[errors.time]} />
          </Field>
          <Field data-invalid={!!errors.price}>
            <FieldLabel htmlFor="st-price">Giá vé (₫)</FieldLabel>
            <Input id="st-price" type="number" step={1000} min={1000} {...form.register("price")} />
            <FieldError errors={[errors.price]} />
          </Field>
        </div>
      </FieldGroup>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Hủy
          </Button>
        </DialogClose>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending && <Spinner />} {showtime ? "Lưu" : "Thêm suất"}
        </Button>
      </DialogFooter>
    </form>
  );
}
