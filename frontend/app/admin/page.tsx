import type { Metadata } from "next";
import { RevenueReport } from "@/components/RevenueReport";

// Nội dung chỉ hiện sau khi xác nhận quyền ADMIN ở client (xem app/admin/layout.tsx).
export const instant = false;

export const metadata: Metadata = { title: "Doanh thu" };

export default function AdminPage() {
  return <RevenueReport />;
}
