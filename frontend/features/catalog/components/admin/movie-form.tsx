"use client";

import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api/http";
import type { Movie } from "@/lib/api/types";
import { useSaveMovie } from "../../admin-api";
import { Poster } from "../poster";

// Khớp Requests.MovieInput + kiểm tra trong CatalogService.saveMovie.
const schema = z.object({
  title: z.string().trim().min(1, "Nhập tên phim.").max(150),
  poster: z
    .string()
    .trim()
    .max(800)
    .refine((v) => v === "" || /^(https?:\/\/|\/(?!\/))/.test(v), "Dùng link http(s) hoặc đường dẫn bắt đầu bằng /."),
  status: z.enum(["nowPlaying", "comingSoon"]),
  genres: z
    .string()
    .refine((v) => splitGenres(v).length <= 12, "Tối đa 12 thể loại.")
    .refine((v) => splitGenres(v).every((g) => g.length <= 80), "Mỗi thể loại tối đa 80 ký tự."),
  duration: z.coerce.number<number>().int("Nhập số phút.").min(1, "Tối thiểu 1 phút.").max(600, "Tối đa 600 phút."),
  rating: z.enum(["P", "K", "T13", "T16", "T18"]),
  synopsis: z.string().trim().min(1, "Nhập tóm tắt.").max(3000),
  trailerUrl: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => v === "" || /^https:\/\/(www\.)?(youtube-nocookie\.com|youtube\.com)\/embed\/[A-Za-z0-9_-]{11}$/.test(v),
      "Dùng link nhúng YouTube dạng https://www.youtube.com/embed/<mã 11 ký tự>.",
    ),
});
type Values = z.infer<typeof schema>;

function splitGenres(value: string) {
  return value
    .split(",")
    .map((g) => g.trim())
    .filter(Boolean);
}

export function MovieForm({ movie, onDone, onSchedule }: {
  movie?: Movie;
  onDone: () => void;
  onSchedule?: (savedMovie: Movie) => void;
}) {
  const saveMovie = useSaveMovie();
  const [posterImage, setPosterImage] = useState<string>();
  const [posterError, setPosterError] = useState<string>();
  const [landscapeImage, setLandscapeImage] = useState<string>();
  const [landscapeError, setLandscapeError] = useState<string>();
  const [readingPoster, setReadingPoster] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: movie?.title ?? "",
      poster: movie?.poster ?? "",
      status: movie?.status ?? "nowPlaying",
      genres: movie?.genres.join(", ") ?? "",
      duration: movie?.duration ?? 120,
      rating: movie?.rating ?? "P",
      synopsis: movie?.synopsis ?? "",
      trailerUrl: movie?.trailerUrl ?? "",
    },
  });
  const errors = form.formState.errors;
  const posterUrl = useWatch({ control: form.control, name: "poster" }).trim();
  const posterPreview = posterImage || (/^(https?:\/\/|\/(?!\/))/.test(posterUrl) ? posterUrl : "");
  const landscapePreview = landscapeImage ?? movie?.landscapePoster;

  function choosePoster(file: File, landscape = false) {
    const setError = landscape ? setLandscapeError : setPosterError;
    const setImage = landscape ? setLandscapeImage : setPosterImage;
    setError(undefined);
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size === 0 || file.size > 1_048_576) {
      setError("Chọn ảnh JPG hoặc PNG dung lượng tối đa 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(String(reader.result));
    reader.onerror = () => setError("Không đọc được ảnh. Vui lòng chọn lại.");
    reader.onloadend = () => setReadingPoster(false);
    setReadingPoster(true);
    reader.readAsDataURL(file);
  }

  const submit = (values: Values, afterSave: (savedMovie: Movie) => void) =>
    saveMovie.mutate(
      { id: movie?.id, input: { ...values, posterImage, landscapePosterImage: landscapeImage, genres: splitGenres(values.genres) } },
      {
        onSuccess: (savedMovie) => {
          toast.success(movie ? "Đã cập nhật phim." : "Đã thêm phim.");
          afterSave(savedMovie);
        },
      },
    );
  const onSubmit = form.handleSubmit((values) => submit(values, onDone));

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FieldGroup className="max-h-[65vh] gap-4 overflow-y-auto pr-1">
        {saveMovie.isError && (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage(saveMovie.error)}</AlertDescription>
          </Alert>
        )}
        <Field data-invalid={!!errors.title}>
          <FieldLabel htmlFor="movie-title">Tên phim</FieldLabel>
          <Input id="movie-title" {...form.register("title")} />
          <FieldError errors={[errors.title]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field data-invalid={!!errors.status}>
            <FieldLabel>Trạng thái</FieldLabel>
            <Controller
              control={form.control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="nowPlaying">Đang chiếu</SelectItem>
                    <SelectItem value="comingSoon">Sắp chiếu</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field data-invalid={!!errors.rating}>
            <FieldLabel>Phân loại</FieldLabel>
            <Controller
              control={form.control}
              name="rating"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["P", "K", "T13", "T16", "T18"].map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </Field>
          <Field data-invalid={!!errors.duration}>
            <FieldLabel htmlFor="movie-duration">Thời lượng (phút)</FieldLabel>
            <Input id="movie-duration" type="number" min={1} max={600} {...form.register("duration")} />
            <FieldError errors={[errors.duration]} />
          </Field>
        </div>
        <Field data-invalid={!!errors.genres}>
          <FieldLabel htmlFor="movie-genres">Thể loại</FieldLabel>
          <Input id="movie-genres" placeholder="Hành động, Viễn tưởng" {...form.register("genres")} />
          <FieldDescription>Phân tách bằng dấu phẩy.</FieldDescription>
          <FieldError errors={[errors.genres]} />
        </Field>
        <Field data-invalid={!!posterError || !!errors.poster}>
          <FieldLabel htmlFor="movie-poster">Poster dọc</FieldLabel>
          <Input
            id="movie-poster"
            type="file"
            accept="image/jpeg,image/png"
            disabled={readingPoster || saveMovie.isPending}
            aria-describedby="movie-poster-hint"
            aria-invalid={!!posterError}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) choosePoster(file);
            }}
          />
          <FieldDescription id="movie-poster-hint">JPG hoặc PNG, tối đa 1 MB.</FieldDescription>
          {posterError && <FieldError>{posterError}</FieldError>}
          {posterPreview && (
            <Poster key={posterPreview} src={posterPreview} title={movie?.title ?? "đang thêm"} className="w-24" sizes="96px" />
          )}
          {posterImage && (
            <Button type="button" variant="outline" className="self-start" onClick={() => setPosterImage(undefined)}>
              Bỏ ảnh vừa chọn
            </Button>
          )}
          <details open={errors.poster ? true : undefined}>
            <summary className="cursor-pointer text-sm">Dùng đường dẫn ảnh</summary>
            <FieldLabel className="sr-only" htmlFor="movie-poster-url">Đường dẫn ảnh poster</FieldLabel>
            <Input
              id="movie-poster-url"
              className="mt-2"
              placeholder="https://…"
              {...form.register("poster", { onChange: () => setPosterImage(undefined) })}
            />
            <FieldError errors={[errors.poster]} />
          </details>
        </Field>
        <Field data-invalid={!!landscapeError}>
          <FieldLabel htmlFor="movie-landscape">Poster ngang cho trang chủ</FieldLabel>
          <Input
            id="movie-landscape"
            type="file"
            accept="image/jpeg,image/png"
            disabled={readingPoster || saveMovie.isPending}
            aria-describedby="movie-landscape-hint"
            aria-invalid={!!landscapeError}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) choosePoster(file, true);
            }}
          />
          <FieldDescription id="movie-landscape-hint">JPG hoặc PNG, tối đa 1 MB. Khuyến nghị tỉ lệ 16:9.</FieldDescription>
          {landscapeError && <FieldError>{landscapeError}</FieldError>}
          {landscapePreview && (
            <Poster key={landscapePreview} src={landscapePreview} title={movie?.title ?? "đang thêm"} className="aspect-video w-full max-w-64" sizes="256px" />
          )}
          {landscapeImage !== undefined || landscapePreview ? (
            <Button
              type="button"
              variant="outline"
              className="self-start"
              disabled={readingPoster || saveMovie.isPending}
              onClick={() => {
                setLandscapeError(undefined);
                setLandscapeImage(landscapeImage === undefined ? "" : undefined);
              }}
            >
              {landscapeImage === "" ? "Khôi phục poster ngang" : landscapeImage ? "Bỏ ảnh vừa chọn" : "Xóa poster ngang"}
            </Button>
          ) : null}
        </Field>
        <Field data-invalid={!!errors.trailerUrl}>
          <FieldLabel htmlFor="movie-trailer">Trailer (link nhúng YouTube)</FieldLabel>
          <Input id="movie-trailer" placeholder="https://www.youtube.com/embed/xxxxxxxxxxx" {...form.register("trailerUrl")} />
          <FieldError errors={[errors.trailerUrl]} />
        </Field>
        <Field data-invalid={!!errors.synopsis}>
          <FieldLabel htmlFor="movie-synopsis">Tóm tắt</FieldLabel>
          <Textarea id="movie-synopsis" rows={5} {...form.register("synopsis")} />
          <FieldError errors={[errors.synopsis]} />
        </Field>
      </FieldGroup>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Hủy
          </Button>
        </DialogClose>
        {onSchedule && (
          <Button
            type="button"
            variant="outline"
            disabled={saveMovie.isPending || readingPoster}
            onClick={form.handleSubmit((values) => submit(values, onSchedule))}
          >
            Lưu và thêm suất chiếu
          </Button>
        )}
        <Button type="submit" disabled={saveMovie.isPending || readingPoster}>
          {saveMovie.isPending && <Spinner />} {movie ? "Lưu thay đổi" : "Thêm phim"}
        </Button>
      </DialogFooter>
    </form>
  );
}
