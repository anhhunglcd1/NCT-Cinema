import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api/http";
import { ShowtimeForm } from "./showtime-form";

vi.mock("@/lib/api/http", () => ({ api: vi.fn(), errorMessage: String }));

test("submits multiple times with the same date, cinema, room and price", async () => {
  vi.mocked(api).mockResolvedValue([]);
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <Dialog open>
        <DialogContent>
          <DialogTitle>Thêm suất</DialogTitle>
          <DialogDescription>Ngày giờ chiếu</DialogDescription>
          <ShowtimeForm
            movie={{ id: "movie", title: "Phim thử nghiệm" }}
            catalog={{
              movies: [],
              cinemas: [{ id: "cinema", name: "Rạp NCT", address: "" }],
              rooms: [{ id: "room", cinemaId: "cinema", name: "Phòng 1", rows: 2, seatsPerRow: 4, blockedSeats: [] }],
              showtimes: [],
            }}
            onDone={vi.fn()}
          />
        </DialogContent>
      </Dialog>
    </QueryClientProvider>,
  );

  const dateField = screen.getByLabelText("Ngày chiếu (DD/MM/YYYY)") as HTMLInputElement;
  expect(dateField.value).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
  const date = dateField.value.split("/").reverse().join("-");
  const timeField = screen.getByLabelText("Giờ chiếu (24 giờ)");
  expect(timeField).toHaveValue("19:00");
  fireEvent.change(timeField, { target: { value: "10:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Thêm giờ chiếu" }));
  fireEvent.change(screen.getByLabelText("Giờ chiếu 2 (24 giờ)"), { target: { value: "14:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Thêm giờ chiếu" }));
  fireEvent.change(screen.getByLabelText("Giờ chiếu 3 (24 giờ)"), { target: { value: "18:00" } });
  fireEvent.click(screen.getByRole("button", { name: "Thêm 3 suất" }));

  await waitFor(() => expect(api).toHaveBeenCalledWith("/api/admin/showtimes/batch", {
    method: "POST",
    body: {
      movieId: "movie", cinemaId: "cinema", roomId: "room", date, price: 85000, times: ["10:00", "14:00", "18:00"],
    },
  }));
  expect(api).toHaveBeenCalledTimes(1);
});
