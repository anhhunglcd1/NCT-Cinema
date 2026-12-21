"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Clapperboard, LogOut, Menu, Shield, Ticket, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useLogout, useMe } from "@/features/auth-payment/auth";
import { useHydrated } from "@/hooks/use-hydrated";
import { ThemeToggle } from "./theme-toggle";

const NAV = [
  { href: "/", label: "Trang chủ" },
  { href: "/movies", label: "Phim" },
  { href: "/my-tickets", label: "Vé của tôi" },
] as const;

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Bản tĩnh hiển thị trong lúc chờ (đường dẫn hiện tại chỉ biết khi chạy). */
export function SiteHeaderFallback() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="cinema-container flex h-16 items-center gap-3 md:h-20">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight whitespace-nowrap">
          <Clapperboard className="size-6 text-[var(--brand)]" />
          <span>NCT Cinema</span>
        </Link>
        <Skeleton className="ml-auto h-8 w-24" />
      </div>
    </header>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const me = useMe();
  const hydrated = useHydrated();
  const user = hydrated ? me.data : undefined;
  const isPending = !hydrated || me.isPending;
  const logout = useLogout();

  const onLogout = () =>
    logout.mutate(undefined, {
      onSuccess: () => toast.success("Đã đăng xuất."),
      onSettled: () => router.push("/"),
    });

  return (
    <header className="sticky top-0 z-40 border-b bg-background">
      <div className="cinema-container flex h-16 items-center gap-1 px-3 sm:gap-2 sm:px-8 md:h-20 md:gap-4 xl:px-10">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="size-10 rounded-full md:hidden" aria-label="Mở menu">
              <Menu />
            </Button>
          </SheetTrigger>
          <SheetContent side="left">
            <SheetHeader>
              <SheetTitle>NCT Cinema</SheetTitle>
            </SheetHeader>
            <nav className="flex flex-col gap-1 px-4">
              {/* SheetClose: đóng menu ngay khi chọn trang. */}
              {[...NAV, ...(user?.role === "ADMIN" ? [{ href: "/admin", label: "Quản trị" }] : [])].map((item) => (
                <SheetClose asChild key={item.href}>
                  <Link
                    href={item.href}
                    className={cn(
                      "rounded-md px-3 py-2 text-sm",
                      isActive(pathname, item.href) ? "bg-muted font-medium" : "text-muted-foreground",
                    )}
                  >
                    {item.label}
                  </Link>
                </SheetClose>
              ))}
            </nav>
          </SheetContent>
        </Sheet>

        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold tracking-tight whitespace-nowrap">
          <Clapperboard className="size-6 text-[var(--brand)]" />
          <span>NCT Cinema</span>
        </Link>

        <nav className="hidden h-full items-center gap-5 md:ml-6 md:flex" aria-label="Điều hướng chính">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(pathname, item.href) ? "page" : undefined}
              className={cn(
                "inline-flex h-full items-center border-b-2 text-sm font-medium transition-colors hover:text-foreground",
                isActive(pathname, item.href) ? "border-primary text-foreground" : "border-transparent text-muted-foreground",
              )}
            >
              {item.label}
            </Link>
          ))}
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              aria-current={isActive(pathname, "/admin") ? "page" : undefined}
              className={cn(
                "inline-flex h-full items-center border-b-2 text-sm font-medium transition-colors hover:text-foreground",
                isActive(pathname, "/admin") ? "border-primary text-foreground" : "border-transparent text-muted-foreground",
              )}
            >
              Quản trị
            </Link>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {isPending ? (
            <Skeleton className="h-8 w-24" />
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="h-10 max-w-48 rounded-full px-3" aria-label={`Tài khoản ${user.name}`}>
                  <UserRound />
                  <span className="hidden truncate sm:inline">{user.name}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/my-tickets">
                    <Ticket /> Vé của tôi
                  </Link>
                </DropdownMenuItem>
                {user.role === "ADMIN" && (
                  <DropdownMenuItem asChild>
                    <Link href="/admin">
                      <Shield /> Trang quản trị
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={onLogout} disabled={logout.isPending}>
                  <LogOut /> Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Button asChild variant="outline" className="h-10 rounded-full px-3 sm:px-4">
              <Link href={`/login?next=${encodeURIComponent(pathname)}`}>Đăng nhập</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
