"use client";

import { useEffect, useRef } from "react";
import { useApp } from "@/components/providers";
import { createMap, loadLeaflet, pinIcon } from "./leaflet-util";

/** Small read-only map with one marker. */
export default function MiniMap({ lat, lng, icon = "📍", color = "#2c7a96", zoom = 15, className = "h-64" }: { lat: number; lng: number; icon?: string; color?: string; zoom?: number; className?: string }) {
  const { boot } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let disposed = false;
    let map: import("leaflet").Map | null = null;
    loadLeaflet().then((L) => {
      if (disposed || !ref.current) return;
      map = createMap(L, ref.current, boot.map, [lat, lng], zoom);
      map.scrollWheelZoom.disable();
      L.marker([lat, lng], { icon: pinIcon(L, icon, color) }).addTo(map);
    });
    return () => {
      disposed = true;
      map?.remove();
    };
  }, [lat, lng, icon, color, zoom, boot.map]);
  return <div ref={ref} className={`w-full overflow-hidden rounded-2xl bg-sand-200 ${className}`} />;
}
