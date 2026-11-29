"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/states";
import { TicketSummary } from "@/features/booking/components/ticket-summary";
import { useTicket } from "@/features/booking/api";
import { indexCatalog, useCatalog } from "@/features/catalog/api";
import { errorMessage } from "@/lib/api/http";

const POLL_MS = 2_000;
const POLL_LIMIT_MS = 90_000;

/**
 * Trang VNPAY chuyển về sau khi thanh toán. KHÔNG tin vnp_ResponseCode trên URL:
 * trạng thái thật do backend xác nhận qua IPN (có chữ ký), trang này chỉ đọc lại vé.
 */
export function PaymentReturn() {
  const params = useSearchParams();
  const ticketId = params.get("vnp_TxnRef") ?? "";
  const gatewaySaysOk = params.get("vnp_ResponseCode") === "00";
  const [startedAt] = useState(() => Date.now());
  const [timedOut, setTimedOut] = useState(false);

  const catalog = useCatalog();
  const index = useMemo(() => indexCatalog(catalog.data), [catalog.data]);
  const ticket = useTicket(ticketId, {
    enabled: ticketId.length > 0,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (timedOut) return false;
      if (data && (data.paymentStatus !== "pending" || data.status !== "pending")) return false;
      return POLL_MS;
    },
  });

  const settled = ticket.data && (ticket.data.paymentStatus !== "pending" || ticket.data.status !== "pending");

  useEffect(() => {
    if (settled || timedOut) return;
    const timer = setTimeout(() => setTimedOut(true), Math.max(0, startedAt + POLL_LIMIT_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [settled, timedOut, startedAt]);

  if (!ticketId) return <ErrorState title="Thiếu mã giao dịch" description="Đường dẫn trả về từ cổng thanh toán không hợp lệ." />;
  if (ticket.error) return <ErrorState description={errorMessage(ticket.error)} />;
  if (!ticket.data) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Spinner /> Đang kiểm tra kết quả thanh toán…
      </div>
    );
  }

  const t = ticket.data;
  const paid = t.status === "confirmed" && t.paymentStatus === "paid";
  const waiting = !settled;

  return (
    <Card className="mx-auto max-w-xl">
      <CardHeader className="items-center text-center">
        {paid ? (
          <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
        ) : waiting ? (
          <Clock className="mx-auto size-12 text-amber-500" />
        ) : (
          <XCircle className="mx-auto size-12 text-destructive" />
        )}
        <CardTitle className="text-xl">
          {paid
            ? "Thanh toán thành công"
            : waiting
              ? timedOut
                ? "Chưa nhận được xác nhận từ cổng thanh toán"
                : "Đang chờ xác nhận thanh toán…"
              : t.paymentStatus === "requires_review"
                ? "Thanh toán cần rạp kiểm tra"
                : "Thanh toán không thành công"}
        </CardTitle>
        {waiting && (
          <p className="text-sm text-muted-foreground">
            {gatewaySaysOk
              ? "Cổng thanh toán báo đã thanh toán; hệ thống đang chờ thông báo có chữ ký (IPN) để xác nhận vé."
              : "Hệ thống đang chờ thông báo từ cổng thanh toán."}
            {timedOut && " Khi chạy local, VNPAY không gọi được IPN về localhost — xem README."}
          </p>
        )}
      </CardHeader>
      <CardContent>
        <TicketSummary ticket={t} index={index} />
      </CardContent>
      <CardFooter className="flex flex-wrap justify-center gap-3">
        {paid ? (
          <Button asChild>
            <Link href={`/my-tickets/${t.id}`}>Xem vé</Link>
          </Button>
        ) : (
          <Button asChild>
            <Link href={`/payment/${t.id}`}>Về trang thanh toán</Link>
          </Button>
        )}
        {timedOut && waiting && (
          <Button variant="outline" onClick={() => setTimedOut(false)}>
            Kiểm tra lại
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
