"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/providers";
import { cls, loc, num, safeHref, thumb } from "@/lib/format";
import type { MapPoint } from "@/lib/types";
import { createMap, dotIcon, escapeHtml, loadLeaflet, pinIcon, type L } from "./leaflet-util";

type LatLng = { lat: number; lng: number };
type OriginMode = "live" | "pick" | "point";

function haversine(a: LatLng, b: LatLng) {
  const R = 6371000;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Full-screen map: every registered place, category filter, search,
 * origin/destination selection and live (GPS-following) routing via OSRM.
 */
export default function MapExplorer({ initialCity, initialTo, initialPoint }: { initialCity?: string; initialTo?: string; initialPoint?: LatLng }) {
  const { locale, t, boot } = useApp();
  const el = useRef<HTMLDivElement>(null);
  const LRef = useRef<L | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerRef = useRef<import("leaflet").LayerGroup | null>(null);
  const routeRef = useRef<import("leaflet").Polyline | null>(null);
  const originMarker = useRef<import("leaflet").Marker | null>(null);
  const destMarker = useRef<import("leaflet").Marker | null>(null);
  const watchId = useRef<number | null>(null);
  const lastRouted = useRef<{ at: number; pos: LatLng } | null>(null);

  const [ready, setReady] = useState(false);
  const [points, setPoints] = useState<MapPoint[]>([]);
  const [city, setCity] = useState(initialCity ?? "");
  const [cat, setCat] = useState<string>("");
  const [q, setQ] = useState("");
  const [origin, setOrigin] = useState<LatLng | null>(null);
  const [originMode, setOriginMode] = useState<OriginMode | null>(null);
  const [dest, setDest] = useState<(LatLng & { name: string; slug?: string }) | null>(initialPoint ? { ...initialPoint, name: "📷" } : null);
  const [route, setRoute] = useState<{ distance: number; duration: number } | null>(null);
  const [status, setStatus] = useState<string>("");
  const [panel, setPanel] = useState(true);

  const topCats = boot.categories.filter((c) => c.parent_id === null);

  function stopLive() {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
  }

  // ---- init map
  useEffect(() => {
    let disposed = false;
    loadLeaflet().then((L) => {
      if (disposed || !el.current) return;
      LRef.current = L;
      const c = boot.cities.find((x) => x.slug === initialCity);
      const center: [number, number] = c ? [c.lat, c.lng] : [boot.map.default_lat, boot.map.default_lng];
      const map = createMap(L, el.current, boot.map, center, c?.zoom ?? boot.map.default_zoom);
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      setReady(true);
    });
    return () => {
      disposed = true;
      if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [boot, initialCity]);

  // ---- load points
  useEffect(() => {
    const ctrl = new AbortController();
    fetch(`/api/places/map${city ? `?city=${encodeURIComponent(city)}` : ""}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d: { items: MapPoint[] }) => setPoints(d.items ?? []))
      .catch(() => {});
    return () => ctrl.abort();
  }, [city]);

  // ---- preselected destination (?to=slug)
  useEffect(() => {
    if (!initialTo || !points.length || dest) return;
    const p = points.find((x) => x.slug === initialTo);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time selection from URL
    if (p) setDest({ lat: p.lat, lng: p.lng, name: loc(p, "name", locale), slug: p.slug });
  }, [initialTo, points, dest, locale]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return points.filter(
      (p) =>
        (!cat || p.category_slug === cat || p.parent_slug === cat) &&
        (!s || p.name_fa.toLowerCase().includes(s) || p.name_en.toLowerCase().includes(s) || p.address_fa.includes(s)),
    );
  }, [points, cat, q]);

  // ---- draw markers
  useEffect(() => {
    const L = LRef.current;
    const layer = layerRef.current;
    if (!ready || !L || !layer) return;
    layer.clearLayers();
    for (const p of filtered) {
      const name = escapeHtml(loc(p, "name", locale));
      const addr = escapeHtml(loc(p, "address", locale));
      const img = p.cover_image && safeHref(p.cover_image) ? `<img src="${escapeHtml(thumb(p.cover_image))}" alt="" style="width:100%;height:90px;object-fit:cover;border-radius:10px;margin-bottom:6px"/>` : "";
      const html = `<div style="width:200px">${img}<b>${name}</b><div style="font-size:12px;opacity:.7;margin:2px 0 8px">${addr}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button data-act="dest" style="background:#2c7a96;color:#fff;border-radius:8px;padding:4px 8px;font-size:12px">${escapeHtml(t.map.setDestination)}</button>
          <button data-act="origin" style="background:#e8d4a2;border-radius:8px;padding:4px 8px;font-size:12px">${escapeHtml(t.map.setOrigin)}</button>
          <a href="/${locale}/places/${encodeURIComponent(p.slug)}" style="font-size:12px;padding:4px 2px;color:#2c7a96">${escapeHtml(t.map.viewPage)}</a>
        </div></div>`;
      const m = L.marker([p.lat, p.lng], { icon: pinIcon(L, p.icon, p.color), title: loc(p, "name", locale) }).bindPopup(html);
      m.on("popupopen", (e: import("leaflet").PopupEvent) => {
        const node = e.popup.getElement();
        node?.querySelector('[data-act="dest"]')?.addEventListener("click", () => {
          setDest({ lat: p.lat, lng: p.lng, name: loc(p, "name", locale), slug: p.slug });
          m.closePopup();
        });
        node?.querySelector('[data-act="origin"]')?.addEventListener("click", () => {
          stopLive();
          setOriginMode("point");
          setOrigin({ lat: p.lat, lng: p.lng });
          m.closePopup();
        });
      });
      m.addTo(layer);
    }
     
  }, [filtered, ready, locale, t]);

  // ---- pick origin by clicking on the map
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || originMode !== "pick") return;
    const onClick = (e: import("leaflet").LeafletMouseEvent) => {
      setOrigin({ lat: e.latlng.lat, lng: e.latlng.lng });
      setOriginMode("point");
    };
    map.on("click", onClick);
    map.getContainer().style.cursor = "crosshair";
    return () => {
      map.off("click", onClick);
      map.getContainer().style.cursor = "";
    };
  }, [originMode, ready]);

  const startLive = () => {
    if (!("geolocation" in navigator)) {
      setStatus(t.map.geoError);
      return;
    }
    stopLive();
    setOriginMode("live");
    setStatus(t.map.locating);
    let first = true;
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setOrigin(p);
        setStatus(t.map.live);
        if (first && mapRef.current) mapRef.current.setView([p.lat, p.lng], 15);
        first = false;
      },
      () => {
        setStatus(t.map.geoError);
        setOriginMode(null);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  };

  // ---- origin & destination markers
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    if (origin) {
      if (!originMarker.current) originMarker.current = L.marker([origin.lat, origin.lng], { icon: dotIcon(L), zIndexOffset: 1000 }).addTo(map);
      else originMarker.current.setLatLng([origin.lat, origin.lng]);
    } else {
      originMarker.current?.remove();
      originMarker.current = null;
    }
    if (dest) {
      if (!destMarker.current) destMarker.current = L.marker([dest.lat, dest.lng], { icon: pinIcon(L, "🏁", "#1d5468"), zIndexOffset: 900 }).addTo(map);
      else destMarker.current.setLatLng([dest.lat, dest.lng]);
      if (!origin) map.setView([dest.lat, dest.lng], Math.max(map.getZoom(), 14));
    } else {
      destMarker.current?.remove();
      destMarker.current = null;
    }
  }, [origin, dest, ready]);

  // ---- routing (re-routes while moving in live mode: every 25 m and at most every 8 s)
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map || !origin || !dest) return;
    const now = Date.now();
    const last = lastRouted.current;
    if (originMode === "live" && last && haversine(last.pos, origin) < 25 && now - last.at < 60000) return;
    if (originMode === "live" && last && now - last.at < 8000) return;
    lastRouted.current = { at: now, pos: origin };
    const ctrl = new AbortController();
    const base = boot.map.routing_url.replace(/\/$/, "");
    const url = `${base}/route/v1/driving/${origin.lng},${origin.lat};${dest.lng},${dest.lat}?overview=full&geometries=geojson`;
    fetch(url, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        const r0 = d?.routes?.[0];
        if (!r0) throw new Error("no route");
        const coords: [number, number][] = r0.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]]);
        routeRef.current?.remove();
        routeRef.current = L.polyline(coords, { color: "#2c7a96", weight: 6, opacity: 0.85 }).addTo(map);
        if (originMode !== "live" || !last) map.fitBounds(routeRef.current.getBounds(), { padding: [40, 40] });
        setRoute({ distance: r0.distance, duration: r0.duration });
      })
      .catch((e) => {
        if ((e as Error).name !== "AbortError") setStatus(t.map.routeError);
      });
    return () => ctrl.abort();
  }, [origin, dest, ready, originMode, boot.map.routing_url, t.map.routeError]);

  const clearRoute = () => {
    stopLive();
    routeRef.current?.remove();
    routeRef.current = null;
    lastRouted.current = null;
    setRoute(null);
    setOrigin(null);
    setDest(null);
    setOriginMode(null);
    setStatus("");
  };

  return (
    <div className="relative h-[calc(100dvh-7.5rem)] w-full lg:h-[calc(100dvh-4rem)]">
      <div ref={el} className="absolute inset-0" />

      {/* control panel */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] p-3 sm:inset-x-auto sm:start-0 sm:w-[24rem]">
        <div className="card pointer-events-auto space-y-3 p-3">
          <div className="flex items-center gap-2">
            <input className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.map.searchPlaces} />
            <button className="btn-ghost btn-sm shrink-0" onClick={() => setPanel((v) => !v)} aria-expanded={panel}>
              {panel ? "▴" : "▾"}
            </button>
          </div>
          {panel && (
            <>
              <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
                {boot.cities.length > 1 && (
                  <select className="field !w-auto !py-1.5 text-xs" value={city} onChange={(e) => setCity(e.target.value)}>
                    <option value="">{t.explore.allCities}</option>
                    {boot.cities.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {loc(c, "name", locale)}
                      </option>
                    ))}
                  </select>
                )}
                <button className={cls("chip !py-1 text-xs", !cat && "chip-active")} onClick={() => setCat("")}>
                  {t.common.all}
                </button>
                {topCats.map((c) => (
                  <button key={c.id} className={cls("chip !py-1 text-xs", cat === c.slug && "chip-active")} onClick={() => setCat(c.slug)}>
                    {c.icon} {loc(c, "name", locale)}
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-sand-100 p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-ink/60">{t.map.origin}:</span>
                  <div className="flex gap-1.5">
                    <button className={cls("chip !py-1 text-xs", originMode === "live" && "chip-active")} onClick={startLive}>
                      📍 {t.map.myLocation}
                    </button>
                    <button
                      className={cls("chip !py-1 text-xs", originMode === "pick" && "chip-active")}
                      onClick={() => {
                        stopLive();
                        setOriginMode("pick");
                        setStatus(t.map.pickHint);
                      }}
                    >
                      👆 {t.map.pickOnMap}
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-ink/60">{t.map.destination}:</span>
                  <span className="truncate font-semibold text-sea-700">{dest ? dest.name : t.map.choosePlace}</span>
                </div>
                {route && (
                  <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg bg-white p-2">
                      <div className="text-xs text-ink/50">{t.map.distance}</div>
                      <div className="font-bold text-sea-700">
                        {num(Number((route.distance / 1000).toFixed(1)), locale)} {t.map.km}
                      </div>
                    </div>
                    <div className="rounded-lg bg-white p-2">
                      <div className="text-xs text-ink/50">{t.map.duration}</div>
                      <div className="font-bold text-sea-700">
                        {num(Math.max(1, Math.round(route.duration / 60)), locale)} {t.map.min}
                      </div>
                    </div>
                  </div>
                )}
                {status && <div className={cls("mt-2 text-xs", originMode === "live" ? "text-sea-600" : "text-ink/60")}>{status}</div>}
                {(origin || dest) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button className="btn-ghost btn-sm !px-2 text-mars-600" onClick={clearRoute}>
                      ✕ {t.map.clear}
                    </button>
                    {dest?.slug && (
                      <Link href={`/${locale}/places/${dest.slug}`} className="btn-ghost btn-sm !px-2">
                        {t.map.viewPage}
                      </Link>
                    )}
                    {dest && (
                      <a
                        className="btn-ghost btn-sm !px-2"
                        href={`https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Google Maps
                      </a>
                    )}
                  </div>
                )}
              </div>

              <div className="max-h-[32vh] space-y-1 overflow-y-auto sm:max-h-[40vh]">
                <div className="px-1 text-xs text-ink/50">
                  {num(filtered.length, locale)} {t.map.places}
                </div>
                {filtered.slice(0, 200).map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      setDest({ lat: p.lat, lng: p.lng, name: loc(p, "name", locale), slug: p.slug });
                      mapRef.current?.setView([p.lat, p.lng], 16);
                    }}
                    className={cls("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-start text-sm hover:bg-sand-100", dest?.slug === p.slug && "bg-sea-50")}
                  >
                    <span>{p.icon}</span>
                    <span className="truncate">{loc(p, "name", locale)}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
