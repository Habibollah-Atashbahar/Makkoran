import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "راهنمای چابهار",
    short_name: "چابهار",
    description: "Chabahar Guide",
    start_url: "/fa",
    display: "standalone",
    dir: "rtl",
    lang: "fa",
    background_color: "#f3f5f4",
    theme_color: "#7ec4db",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
