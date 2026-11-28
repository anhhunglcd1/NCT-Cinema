import type { Metadata } from "next";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { RequireLogin } from "@/components/RequireLogin";
import { PaymentPanel } from "@/features/auth-payment/components/payment-panel";

export const metadata: Metadata = { title: "Thanh toán" };

export default function PaymentPage({ params }: PageProps<"/payment/[ticketId]">) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <Payment params={params} />
      </Suspense>
    </div>
  );
}

async function Payment({ params }: { params: PageProps<"/payment/[ticketId]">["params"] }) {
  const { ticketId } = await params;
  return (
    <RequireLogin>
      <PaymentPanel ticketId={ticketId} />
    </RequireLogin>
  );
}
