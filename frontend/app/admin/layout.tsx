import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { AdminShell } from "@/components/admin/admin-shell";

// Khu quản trị chỉ hiện nội dung sau khi client xác nhận quyền ADMIN (backend vẫn kiểm tra mọi API),
// nên không yêu cầu điều hướng "tức thì" -> tắt kiểm tra instant navigation cho nhánh /admin.
export const instant = false;

export const metadata: Metadata = { title: { default: "Quản trị", template: "%s · Quản trị | NCT Cinema" } };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <AdminShell>{children}</AdminShell>
      </Suspense>
    </div>
  );
}
