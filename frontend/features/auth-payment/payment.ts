"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/http";
import type { Ticket, TicketPayment } from "@/lib/api/types";
import { ticketKey, ticketsKey } from "@/features/booking/api";

const paymentKey = (ticketId: string) => ["payment", ticketId] as const;

export function useTicketPayment(ticketId: string, enabled = true) {
  return useQuery({
    queryKey: paymentKey(ticketId),
    queryFn: () => api<TicketPayment>(`/api/tickets/${encodeURIComponent(ticketId)}/payment`),
    enabled,
  });
}

/** Tạo URL thanh toán VNPAY (đã ký ở backend, số tiền lấy từ DB) rồi chuyển trang. */
export function useStartVnpay() {
  return useMutation({
    mutationFn: (ticketId: string) =>
      api<{ url: string; expiresAt: string }>(`/api/tickets/${encodeURIComponent(ticketId)}/payment/vnpay`, { method: "POST" }),
    onSuccess: ({ url }) => {
      window.location.assign(url);
    },
  });
}

/** Thanh toán mô phỏng — chỉ hoạt động khi backend bật PAYMENT_PROVIDER=mock và MOCK_PAYMENTS_ENABLED=true. */
export function useSimulatePayment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ticketId: string) =>
      api<Ticket>(`/api/tickets/${encodeURIComponent(ticketId)}/payment/simulate`, { method: "POST" }),
    onSuccess: (ticket) => {
      client.setQueryData(ticketKey(ticket.id), ticket);
      client.invalidateQueries({ queryKey: paymentKey(ticket.id) });
      client.invalidateQueries({ queryKey: ticketsKey });
    },
  });
}
