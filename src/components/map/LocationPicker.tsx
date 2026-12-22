"use client";

import { useEffect, useRef } from "react";
import { useApp } from "@/components/providers";
import { createMap, loadLeaflet, pinIcon } from "./leaflet-util";

/** Click (or drag the pin) to choose a coordinate. */
export default function LocationPicker({
  lat,
  lng,
  onChange,
  className = "h-72",
}: {
  lat?: number | null;
  lng?: number | null;
  onChange: (lat: number, lng: number) => void;
  className?: string;
}) {
  const { boot } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onChange);
  const markerRef = useRef<import("leaflet").Marker | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  useEffect(() => {
    cb.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let disposed = false;
    loadLeaflet().then((L) => {
      if (disposed || !ref.current) return;
      const has = typeof lat === "number" && typeof lng === "number";
      const center: [number, number] = has ? [lat as number, lng as number] : [boot.map.default_lat, boot.map.default_lng];
      const map = createMap(L, ref.current, boot.map, center, has ? 15 : boot.map.default_zoom);
      mapRef.current = map;
      const place = (la: number, ln: number) => {
        if (!markerRef.current) {
          markerRef.current = L.marker([la, ln], { icon: pinIcon(L, "📍", "#2c7a96"), draggable: true }).addTo(map);
          markerRef.current.on("dragend", () => {
            const p = markerRef.current!.getLatLng();
            cb.current(+p.lat.toFixed(6), +p.lng.toFixed(6));
          });
        } else markerRef.current.setLatLng([la, ln]);
      };
      if (has) place(lat as number, lng as number);
      map.on("click", (e: import("leaflet").LeafletMouseEvent) => {
        place(e.latlng.lat, e.latlng.lng);
        cb.current(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6));
      });
    });
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // initialise once; later coordinate changes come from the map itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boot.map]);

  return (
    <div>
      <div ref={ref} className={`w-full overflow-hidden rounded-2xl border border-sand-300 bg-sand-200 ${className}`} />
      {typeof lat === "number" && typeof lng === "number" && (
        <p className="mt-1 text-xs text-ink/50" dir="ltr">
          {lat.toFixed(5)}, {lng.toFixed(5)}
        </p>
      )}
    </div>
  );
}
