import "server-only";
// Data access for Server Components: calls the data layer directly (no extra HTTP request).
import { cache } from "react";
import * as pub from "@/server/handlers/public";
import type { Bootstrap, City, CultureArticle, MapPoint, Paged, PhotoCard, PlaceCard, PlaceDetail, PublicReview } from "./types";

type CityData = { city: City; category_counts: { category_id: number; count: number }[]; photo_count: number };
const slug = (s: string) => {
  try {
    return decodeURIComponent(s).slice(0, 140);
  } catch {
    return "";
  }
};
// Dates become ISO strings, exactly like the JSON API.
const plain = <T>(v: unknown) => JSON.parse(JSON.stringify(v)) as T;

export const getBootstrap = cache(async () => plain<Bootstrap>(await pub.bootstrap()));
export const getPlace = cache(async (s: string) => plain<PlaceDetail | null>(await pub.publicPlace(slug(s))));
export const getCity = cache(async (s: string) => plain<CityData | null>(await pub.city(slug(s))));
export const getPhoto = cache(async (id: string) => (/^\d{1,15}$/.test(id) ? plain<{ photo: PhotoCard; comments: PublicReview[] } | null>(await pub.photo(Number(id))) : null));
export const getCulture = async (s: string) => plain<{ city: City; items: CultureArticle[] } | null>(await pub.cultureList(slug(s)));
export const getArticle = cache(async (s: string) => plain<{ article: CultureArticle; city: City | null } | null>(await pub.cultureOne(slug(s))));
export const getPlaces = async (q: Record<string, string>) => plain<Paged<PlaceCard>>(await pub.places(new URLSearchParams(q)));
export const getPhotos = async (q: Record<string, string>) => plain<Paged<PhotoCard>>(await pub.photos(new URLSearchParams(q)));
export const getMapPoints = async () => plain<{ items: MapPoint[] }>(await pub.mapPlaces(""));
