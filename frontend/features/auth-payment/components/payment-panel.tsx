"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, CreditCard, FlaskConical, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/confirm-action";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/states";
import { HoldCountdown } from "@/components/HoldCountdown";
import { TicketSummary } from "@/features/booking/components/ticket-summary";
import { useCancelTicket, useTicket } from "@/features/booking/api";
import { indexCatalog, useCatalog } from "@/features/catalog/api";
import { ApiError, errorMessage } from "@/lib/api/http";
import { formatVnd } from "@/lib/format";
import { useNow } from "@/hooks/use-now";
import { useRefetchAfter } from "@/hooks/use-refetch-after";
import { useSimulatePayment, useStartVnpay, useTicketPayment } from "../payment";

export function PaymentPanel({ ticketId }: { ticketId: string }) {
  const ticket = useTicket(ticketId);
  const payment = useTicketPayment(ticketId);
  const catalog = useCatalog();
  const index = useMemo(() => indexCatalog(catalog.data), [catalog.data]);
  const startVnpay = useStartVnpay();
  const simulate = useSimulatePayment();
  const cancel = useCancelTicket();
  const now = useNow(5_000);
  // Hết giờ giữ ghế -> tải lại vé và thanh toán để trạng thái hiển thị khớp backend.
  useRefetchAfter(ticket.data?.status === "pending" ? ticket.data.expiresAt : undefined, () => {
    ticket.refetch();
    payment.refetch();
  });

  if (ticket.isPending || payment.isPending || catalog.isPending) return <Skeleton className="h-96 rounded-xl" />;
  if (ticket.error instanceof ApiError && ticket.error.status === 404) {
    return <ErrorState title="Không tìm thấy vé" description="Vé không tồn tại hoặc không thuộc tài khoản của bạn." />;
  }
  if (ticket.error || payment.error || !ticket.data || !payment.data) {
    return <ErrorState description={errorMessage(ticket.error ?? payment.error)} action={<Button variant="outline" onClick={() => { ticket.refetch(); payment.refetch(); }}>Thử lại</Button>} />;
  }

  const t = ticket.data;
  const p = payment.data;
  const holding = t.status === "pending" && new Date(t.expiresAt).getTime() > now;
  const busy = startVnpay.isPending || simulate.isPending || cancel.isPending;
  const bank = p.bankTransfer;
  const qrParams = new URLSearchParams({ amount: String(t.total), addInfo: t.id });
  if (bank?.accountName) qrParams.set("accountName", bank.accountName);

  const refresh = () => {
    ticket.refetch();
    payment.refetch();
  };

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_340px]">
      <Card>
        <CardHeader>
          <CardTitle>Thanh toán</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {t.status === "confirmed" && (
            <Alert>
              <CheckCircle2 className="text-emerald-500" />
              <AlertTitle>Đặt vé thành công</AlertTitle>
              <AlertDescription>Vé đã được xác nhận. Vui lòng đưa mã vé cho nhân viên khi đến rạp.</AlertDescription>
            </Alert>
          )}

          {(t.status === "cancelled" || t.status === "expired" || (t.status === "pending" && !holding)) && (
            <Alert variant="destructive">
              <XCircle />
              <AlertTitle>{t.status === "cancelled" ? "Vé đã hủy" : "Đã hết thời gian giữ ghế"}</AlertTitle>
              <AlertDescription>
                {p.provider === "bank"
                  ? "Ghế đã được trả lại. Nếu bạn đã chuyển khoản, hãy liên hệ rạp kèm mã vé để được hỗ trợ."
                  : "Ghế đã được trả lại. Bạn có thể đặt lại nếu suất chiếu còn chỗ."}
              </AlertDescription>
            </Alert>
          )}

          {p.status === "requires_review" && (
            <Alert variant="destructive">
              <AlertTitle>Thanh toán cần rạp kiểm tra</AlertTitle>
              <AlertDescription>
                Cổng thanh toán báo thành công sau khi vé đã hết hạn. Ghế không được giữ lại; vui lòng liên hệ rạp để được hỗ trợ hoàn tiền.
              </AlertDescription>
            </Alert>
          )}

          {holding && (
            <div className="space-y-4">
              <HoldCountdown expiresAt={t.expiresAt} />
              {p.provider === "bank" && (bank ? (
                <div className="space-y-3 rounded-lg border p-4">
                  <h3 className="font-medium">Chuyển khoản VietQR</h3>
                  <Image
                    src={`https://img.vietqr.io/image/SHB-${bank.account}-compact.svg?${qrParams}`}
                    alt="Mã VietQR chuyển khoản SHB"
                    width={260}
                    height={260}
                    unoptimized
                    className="mx-auto h-auto rounded-md bg-white"
                  />
                  <dl className="grid gap-2 text-sm">
                    <div><dt className="text-muted-foreground">Tài khoản SHB</dt><dd>{bank.account}{bank.accountName ? ` · ${bank.accountName}` : ""}</dd></div>
                    <div><dt className="text-muted-foreground">Số tiền</dt><dd className="font-semibold">{formatVnd(t.total)}</dd></div>
                    <div><dt className="text-muted-foreground">Nội dung chuyển khoản</dt><dd className="break-all font-mono">{t.id}</dd></div>
                  </dl>
                  <p className="text-sm text-muted-foreground">Rạp sẽ xác nhận vé sau khi đối chiếu tiền vào tài khoản. Nếu thời gian giữ ghế sắp hết, hãy liên hệ rạp trước khi chuyển khoản.</p>
                  <Button type="button" variant="outline" onClick={refresh} disabled={ticket.isFetching || payment.isFetching}>
                    Kiểm tra trạng thái
                  </Button>
                </div>
              ) : (
                <Alert variant="destructive"><AlertDescription>Tài khoản nhận chuyển khoản chưa được cấu hình.</AlertDescription></Alert>
              ))}
              {p.provider === "vnpay" && !p.configured && (
                <Alert variant="destructive">
                  <AlertTitle>Cổng VNPAY chưa được cấu hình</AlertTitle>
                  <AlertDescription>
                    Quản trị viên cần điền VNPAY_TMN_CODE và VNPAY_HASH_SECRET cho backend. Hệ thống không tự giả lập thanh toán thành công.
                  </AlertDescription>
                </Alert>
              )}
              {p.provider === "mock" && !p.simulationEnabled && (
                <Alert variant="destructive">
                  <AlertDescription>Thanh toán mô phỏng đang tắt trên máy chủ.</AlertDescription>
                </Alert>
              )}
              <div className="flex flex-wrap gap-3">
                {p.provider === "vnpay" && (
                  <Button
                    size="lg"
                    disabled={!p.configured || busy}
                    onClick={() => startVnpay.mutate(t.id, { onError: (e) => toast.error(errorMessage(e)) })}
                  >
                    {startVnpay.isPending ? <Spinner /> : <CreditCard />} Thanh toán qua VNPAY
                  </Button>
                )}
                {p.provider === "mock" && (
                  <Button
                    size="lg"
                    disabled={!p.simulationEnabled || busy}
                    onClick={() =>
                      simulate.mutate(t.id, {
                        onSuccess: () => toast.success("Thanh toán mô phỏng thành công."),
                        onError: (e) => {
                          toast.error(errorMessage(e));
                          refresh();
                        },
                      })
                    }
                  >
                    {simulate.isPending ? <Spinner /> : <FlaskConical />} Thanh toán mô phỏng
                  </Button>
                )}
                <ConfirmAction
                  title={`Hủy giữ ghế ${t.seats.join(", ")}?`}
                  description={p.provider === "bank"
                    ? "Ghế sẽ được trả lại. Nếu đã chuyển khoản, hãy liên hệ rạp trước khi hủy."
                    : "Ghế sẽ được trả lại để người khác đặt."}
                  confirmLabel="Hủy giữ ghế"
                  onConfirm={() =>
                    cancel.mutate(t.id, {
                      onSuccess: () => toast.success("Đã hủy giữ ghế."),
                      onError: (e) => toast.error(errorMessage(e)),
                    })
                  }
                  trigger={
                    <Button size="lg" variant="outline" disabled={busy}>
                      Hủy giữ ghế
                    </Button>
                  }
                />
              </div>
              {p.provider === "mock" && (
                <p className="text-xs text-muted-foreground">
                  Môi trường demo: thanh toán mô phỏng không trừ tiền thật.
                </p>
              )}
            </div>
          )}
        </CardContent>
        <CardFooter className="flex flex-wrap gap-3">
          {t.status === "confirmed" && (
            <Button asChild>
              <Link href={`/my-tickets/${t.id}`}>Xem vé</Link>
            </Button>
          )}
          {!holding && t.status !== "confirmed" && (
            <Button asChild>
              {index.showtime(t.showtimeId)
                ? <Link href={`/booking/${t.showtimeId}`}>Đặt lại</Link>
                : <Link href="/movies">Xem phim</Link>}
            </Button>
          )}
          <Button asChild variant="ghost">
            <Link href="/my-tickets">Vé của tôi</Link>
          </Button>
        </CardFooter>
      </Card>

      <Card className="h-fit">
        <CardContent>
          <TicketSummary ticket={t} index={index} />
        </CardContent>
      </Card>
    </div>
  );
}
