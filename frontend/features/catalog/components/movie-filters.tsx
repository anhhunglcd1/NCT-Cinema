"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Spinner } from "@/components/ui/spinner";

const STATUS_TABS = [
  { value: "all", label: "Tất cả" },
  { value: "nowPlaying", label: "Đang chiếu" },
  { value: "comingSoon", label: "Sắp chiếu" },
] as const;

/** Bộ lọc lưu trên URL (?query=&status=) để có thể chia sẻ/link lại. */
export function MovieFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState(params.get("query") ?? "");
  const status = params.get("status") ?? "all";

  const update = (next: { query?: string; status?: string }) => {
    const search = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      if (!value || value === "all") search.delete(key);
      else search.set(key, value);
    }
    const qs = search.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  // Tìm kiếm sau khi người dùng ngừng gõ 300ms.
  useEffect(() => {
    const current = params.get("query") ?? "";
    if (query.trim() === current) return;
    const timer = setTimeout(() => update({ query: query.trim() }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  return (
    <div className="flex flex-wrap items-center gap-4">
      <form
        className="flex w-full max-w-md items-center gap-2 rounded-full border bg-background p-1.5 pl-4 focus-within:border-foreground"
        onSubmit={(event) => { event.preventDefault(); update({ query: query.trim() }); }}
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tên phim hoặc thể loại"
          className="h-10 min-w-0 flex-1 bg-transparent text-sm outline-none"
          aria-label="Tìm phim"
        />
        <Button type="submit" aria-label="Áp dụng tìm kiếm" className="size-10 rounded-full bg-[var(--brand)] p-0 text-[#222222] hover:bg-primary hover:text-white">
          {pending ? <Spinner /> : <Search />}
        </Button>
      </form>
      <Tabs value={status} onValueChange={(value) => update({ status: value })}>
        <TabsList className="h-10 rounded-full">
          {STATUS_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="rounded-full px-3">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
