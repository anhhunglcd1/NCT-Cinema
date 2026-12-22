// Kiểu dữ liệu khớp với các record trong backend/src/main/java/com/example/cinemabackend/web/Views.java
// và Requests.java. Sửa file này khi API backend thay đổi.

export type Role = "ADMIN" | "CUSTOMER";

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export type MovieStatus = "nowPlaying" | "comingSoon";
export type AgeRating = "P" | "K" | "T13" | "T16" | "T18";

export interface Movie {
  id: string;
  title: string;
  poster: string;
  landscapePoster?: string | null;
  status: MovieStatus;
  stopped?: boolean;
  genres: string[];
  duration: number;
  rating: AgeRating;
  synopsis: string;
  trailerUrl: string;
}

export type MovieWithShowtime = Movie & {
  nextShowtime?: string | null;
  currentShowtime?: string;
};

export interface Cinema {
  id: string;
  name: string;
  address: string;
  stopped?: boolean;
}

export interface Room {
  id: string;
  cinemaId: string;
  name: string;
  rows: number;
  seatsPerRow: number;
  blockedSeats: string[];
  stopped?: boolean;
}

export interface Showtime {
  id: string;
  movieId: string;
  cinemaId: string;
  roomId: string;
  /** Ngày chiếu theo giờ Việt Nam, dạng YYYY-MM-DD */
  date: string;
  /** Giờ chiếu theo giờ Việt Nam, dạng HH:mm */
  time: string;
  price: number;
}

export type TicketStatus = "pending" | "confirmed" | "cancelled" | "expired";
export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "expired"
  | "cancelled"
  | "refunded"
  | "requires_review";
export type PaymentProvider = "vnpay" | "mock" | "bank" | (string & {});

export interface Ticket {
  id: string;
  movieId: string;
  showtimeId: string;
  cinemaId: string;
  roomId: string;
  seats: string[];
  status: TicketStatus;
  total: number;
  bookedAt: string;
  expiresAt: string;
  paymentStatus: PaymentStatus;
  paymentProvider: PaymentProvider;
  movieTitle?: string;
  showtime?: Showtime;
  cinemaName?: string;
  roomName?: string;
}

export interface Catalog {
  movies: Movie[];
  cinemas: Cinema[];
  rooms: Room[];
  showtimes: Showtime[];
}

export interface AdminCatalog extends Catalog {
  tickets: Ticket[];
}

export type SeatStatus = "available" | "occupied" | "blocked";

export interface SeatAvailability {
  label: string;
  status: SeatStatus;
}

export interface Availability {
  showtimeId: string;
  seats: SeatAvailability[];
}

export interface TicketPayment {
  ticketId: string;
  provider: PaymentProvider;
  status: PaymentStatus;
  configured: boolean;
  simulationEnabled: boolean;
  expiresAt: string;
  bankTransfer?: { account: string; accountName: string } | null;
}

export interface Revenue {
  total: number;
  ticketCount: number;
  orderCount: number;
  byMovie: Record<string, number>;
  byMovieCount: Record<string, number>;
  daily: Record<string, number>;
}

export interface CsrfToken {
  token: string;
  headerName: string;
}

// ---- Dữ liệu gửi lên (Requests.java) ----

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface BookingInput {
  showtimeId: string;
  seats: string[];
  idempotencyKey: string;
}

export interface MovieInput {
  title: string;
  poster: string;
  posterImage?: string;
  landscapePosterImage?: string;
  status: MovieStatus;
  genres: string[];
  duration: number;
  rating: AgeRating;
  synopsis: string;
  trailerUrl: string;
}

export interface CinemaInput {
  name: string;
  address: string;
}

export interface RoomInput {
  cinemaId: string;
  name: string;
  rows: number;
  seatsPerRow: number;
}

export interface ShowtimeInput {
  movieId: string;
  roomId: string;
  cinemaId: string;
  date: string;
  time: string;
  price: number;
}

export type ShowtimeBatchInput = Omit<ShowtimeInput, "time"> & { times: string[] };
