"use client";
// Leaflet is loaded lazily in the browser only (it needs `window`).
import type * as Leaflet from "leaflet";
import type { MapSettings } from "@/lib/types";

export type L = typeof Leaflet;

let cached: Promise<L> | null = null;
export function loadLeaflet(): Promise<L> {
  if (!cached) {
    cached = import("leaflet").then((m) => (m as unknown as { default?: L }).default ?? (m as unknown as L));
  }
  return cached;
}

export function createMap(L: L, el: HTMLElement, settings: MapSettings, center: [number, number], zoom: number) {
  const map = L.map(el, { zoomControl: true, attributionControl: true }).setView(center, zoom);
  L.tileLayer(settings.tile_url, { maxZoom: 19, attribution: settings.attribution }).addTo(map);
  return map;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

export function pinIcon(L: L, icon: string, color: string) {
  const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : "#2c7a96";
  return L.divIcon({
    className: "",
    html: `<div class="cg-marker" style="background:${safeColor}"><span>${escapeHtml(icon)}</span></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -34],
  });
}

export function dotIcon(L: L) {
  return L.divIcon({ className: "", html: '<div class="cg-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] });
}
