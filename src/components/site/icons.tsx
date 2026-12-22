import {
  Anchor, Armchair, Bed, Building2, Bus, Camera, Car, Castle, Coffee, Compass, Cross, Fish, Fuel, Hotel, House, type LucideIcon, MapPin, Mountain, Palmtree, Pill, Sailboat, Sandwich,
  Scissors, Shirt, ShoppingBag, ShoppingCart, Smartphone, Soup, Sparkles, Store, Tent, Umbrella, Utensils, Wrench,
} from "lucide-react";

// The admin panel stores an emoji per category; known ones are drawn as line icons here.
const MAP: Record<string, LucideIcon> = {
  "🏝️": Palmtree, "🏝": Palmtree, "🌴": Palmtree, "🍽️": Utensils, "🍽": Utensils, "🏨": Hotel, "🏠": House, "🛖": Tent, "⛺": Tent, "🛍️": ShoppingBag, "🛍": ShoppingBag, "🏪": Store,
  "🚤": Sailboat, "⛵": Sailboat, "🛠️": Wrench, "🛠": Wrench, "🏖️": Umbrella, "🏖": Umbrella, "⛰️": Mountain, "⛰": Mountain, "🏛️": Castle, "🏛": Castle, "🦐": Fish, "🐟": Fish, "☕": Coffee,
  "🍔": Sandwich, "🍛": Soup, "💄": Sparkles, "👗": Shirt, "📱": Smartphone, "🛒": ShoppingCart, "🧵": Scissors, "💊": Pill, "🏥": Cross, "🚕": Car, "🚌": Bus, "⛽": Fuel, "📷": Camera,
  "🏙️": Building2, "🛏️": Bed, "🛋️": Armchair, "🧭": Compass, "⚓": Anchor, "📍": MapPin,
};

export function CatIcon({ icon, className = "h-4 w-4" }: { icon?: string | null; className?: string }) {
  const I = icon ? MAP[icon.trim()] : MapPin;
  return I ? <I className={className} aria-hidden strokeWidth={1.75} /> : <span aria-hidden>{icon}</span>;
}
