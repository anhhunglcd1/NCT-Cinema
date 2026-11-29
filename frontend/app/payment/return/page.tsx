import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireLogin } from "@/components/RequireLogin";
import { PaymentReturn } from "@/components/PaymentReturn";

export const metadata: Metadata = { title: "Kết quả thanh toán" };

export default function PaymentReturnPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Suspense fallback={<Skeleton className="mx-auto h-96 max-w-xl rounded-xl" />}>
        <RequireLogin>
          <PaymentReturn />
        </RequireLogin>
      </Suspense>
    </div>
  );
}
