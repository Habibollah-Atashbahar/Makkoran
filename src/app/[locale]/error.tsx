"use client";

import { useApp } from "@/components/providers";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useApp();
  return (
    <div className="container-x grid place-items-center py-24 text-center">
      <div className="text-6xl">🌊</div>
      <p className="mt-4 text-ink/70">{t.common.error}</p>
      <button className="btn-primary mt-6" onClick={reset}>
        ↻
      </button>
    </div>
  );
}
