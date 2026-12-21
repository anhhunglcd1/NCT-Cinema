import type { Metadata } from "next";
import Link from "next/link";
import { Be_Vietnam_Pro } from "next/font/google";
import { Providers } from "./providers";
import { Suspense } from "react";
import { SiteHeader, SiteHeaderFallback } from "@/components/site-header";
import "./globals.css";

const sans = Be_Vietnam_Pro({
  variable: "--font-sans",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "NCT Cinema – Đặt vé xem phim", template: "%s | NCT Cinema" },
  description: "Xem lịch chiếu, chọn ghế và đặt vé xem phim tại hệ thống rạp NCT Cinema.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${sans.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <Providers>
          <Suspense fallback={<SiteHeaderFallback />}>
            <SiteHeader />
          </Suspense>
          <main className="flex-1">{children}</main>
          <footer className="border-t bg-muted/40 py-8">
            <div className="cinema-container flex flex-wrap items-center justify-between gap-5 text-sm">
              <div className="space-y-1">
                <p className="font-semibold">NCT Cinema</p>
                <p className="text-xs text-muted-foreground">© NCT Cinema · Đồ án môn học · Poster từ TMDB</p>
              </div>
              <nav aria-label="Điều hướng cuối trang" className="flex flex-wrap gap-5">
                <Link href="/movies" className="hover:underline">Phim</Link>
                <Link href="/my-tickets" className="hover:underline">Vé của tôi</Link>
              </nav>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
