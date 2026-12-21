"use client";

import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { Plus, Trash2 } from "lucide-react";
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
import { useCreateShowtimes, useSaveShowtime } from "../../admin-api";

const schema = z
  .object({
    movieId: z.string().min(1, "Chọn phim."),
    cinemaId: z.string().min(1, "Chọn rạp."),
    roomId: z.string().min(1, "Chọn phòng."),
    date: z.string().trim()
      .regex(/^\d{2}\/\d{2}\/\d{4}$/, "Nhập ngày theo định dạng DD/MM/YYYY.")
      .transform((date) => date.split("/").reverse().join("-"))
      .pipe(z.iso.date("Ngày chiếu không hợp lệ.")),
    times: z.array(z.object({
      time: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Nhập giờ 24 giờ theo định dạng HH:mm, ví dụ 19:00."),
    })).min(1).max(1440),
    price: z.coerce.number<number>().int().min(1000, "Giá tối thiểu 1.000 ₫.").max(10_000_000, "Giá tối đa 10.000.000 ₫."),
  })
  .superRefine(({ date, times }, context) => {
    const used = new Set<string>();
    for (const [index, { time }] of times.entries()) {
      if (used.has(time)) {
        context.addIssue({ code: "custom", path: ["times", index, "time"], message: "Giờ chiếu bị trùng." });
      } else if (time && !isUpcoming({ date, time })) {
        context.addIssue({ code: "custom", path: ["times", index, "time"], message: "Suất chiếu phải bắt đầu trong tương lai." });
      }
      used.add(time);
    }
  });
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
  const createBatch = useCreateShowtimes();
  const firstRoom = catalog.rooms[0];
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      movieId: showtime?.movieId ?? movie?.id ?? catalog.movies[0]?.id ?? "",
      cinemaId: showtime?.cinemaId ?? firstRoom?.cinemaId ?? "",
      roomId: showtime?.roomId ?? firstRoom?.id ?? "",
      date: (showtime?.date ?? addDays(todayInVietnam(), 1)).split("-").reverse().join("/"),
      times: [{ time: showtime?.time.slice(0, 5) ?? "19:00" }],
      price: showtime?.price ?? 85_000,
    },
  });
  const errors = form.formState.errors;
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "times" });
  const pending = save.isPending || createBatch.isPending;
  const saveError = save.error ?? createBatch.error;
  const cinemaId = useWatch({ control: form.control, name: "cinemaId" });
  const rooms = catalog.rooms.filter((r) => r.cinemaId === cinemaId);

  const onSubmit = form.handleSubmit(({ times, ...input }) => {
    save.reset();
    createBatch.reset();
    const onSuccess = () => {
      toast.success(showtime ? "Đã cập nhật suất chiếu." : `Đã thêm ${times.length} suất chiếu.`);
      onDone();
    };

    if (!showtime && times.length > 1) {
      createBatch.mutate({ ...input, times: times.map(({ time }) => time) }, { onSuccess });
      return;
    }
    save.mutate({ id: showtime?.id, input: { ...input, time: times[0].time } }, { onSuccess });
  });

  return (
    <form noValidate onSubmit={onSubmit} className="space-y-4">
      <FieldGroup className="max-h-[65vh] gap-4 overflow-y-auto p-1">
        {saveError && (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage(saveError)}</AlertDescription>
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
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={!!errors.date}>
            <FieldLabel htmlFor="st-date">Ngày chiếu (DD/MM/YYYY)</FieldLabel>
            <Input id="st-date" type="text" placeholder="DD/MM/YYYY" maxLength={10} autoComplete="off" {...form.register("date")} />
            <FieldError errors={[errors.date]} />
          </Field>
          <Field data-invalid={!!errors.price}>
            <FieldLabel htmlFor="st-price">Giá vé (₫)</FieldLabel>
            <Input id="st-price" type="number" step={1000} min={1000} {...form.register("price")} />
            <FieldError errors={[errors.price]} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((field, index) => {
            const error = errors.times?.[index]?.time;
            return (
              <Field key={field.id} data-invalid={!!error}>
                <FieldLabel htmlFor={`st-time-${field.id}`}>Giờ chiếu{fields.length > 1 ? ` ${index + 1}` : ""} (24 giờ)</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input id={`st-time-${field.id}`} type="text" placeholder="HH:mm" maxLength={5} autoComplete="off" {...form.register(`times.${index}.time`)} />
                  {fields.length > 1 && (
                    <Button type="button" size="icon" variant="ghost" aria-label={`Bỏ giờ chiếu ${index + 1}`} disabled={pending} onClick={() => remove(index)}>
                      <Trash2 />
                    </Button>
                  )}
                </div>
                <FieldError errors={[error]} />
              </Field>
            );
          })}
        </div>
        {!showtime && (
          <Button type="button" variant="outline" className="self-start" disabled={pending || fields.length >= 1440} onClick={() => append({ time: "" })}>
            <Plus /> Thêm giờ chiếu
          </Button>
        )}
      </FieldGroup>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Hủy
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending}>
          {pending && <Spinner />} {showtime ? "Lưu" : `Thêm ${fields.length} suất`}
        </Button>
      </DialogFooter>
    </form>
  );
}
