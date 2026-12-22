"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/providers";

export default function SearchBox({ initial = "", extra = {} }: { initial?: string; extra?: Record<string, string> }) {
  const { locale, t } = useApp();
  const router = useRouter();
  const [q, setQ] = useState(initial);
  return (
    <form
      role="search"
      className="flex items-center gap-2 rounded-2xl bg-white p-2 shadow-xl shadow-sea-900/20"
      onSubmit={(e) => {
        e.preventDefault();
        const sp = new URLSearchParams(extra);
        if (q.trim()) sp.set("q", q.trim());
        router.push(`/${locale}/explore?${sp.toString()}`);
      }}
    >
      <Search className="ms-2 h-5 w-5 shrink-0 text-sea-500" aria-hidden />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t.common.searchPlaceholder}
        className="min-w-0 flex-1 bg-transparent py-2 text-ink outline-none placeholder:text-ink/40"
        maxLength={80}
        aria-label={t.common.search}
      />
      <button className="btn-primary" type="submit">
        {t.common.search}
      </button>
    </form>
  );
}
