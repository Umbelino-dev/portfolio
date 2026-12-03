import type { MetadataRoute } from "next";
import { site } from "@/content/profile";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: "Iury",
    start_url: "/pt",
    display: "browser",
    background_color: "#101010",
    theme_color: "#101010",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
