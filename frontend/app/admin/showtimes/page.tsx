import type { Metadata } from "next";
import { ShowtimesAdmin } from "@/features/catalog/components/admin/showtimes-admin";

// Nội dung chỉ hiện sau khi xác nhận quyền ADMIN ở client (xem app/admin/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Suất chiếu" };

export default function AdminShowtimesPage() {
  return <ShowtimesAdmin />;
}
