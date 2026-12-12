import type { MetadataRoute } from "next"

// Manifest de la PWA (F2-12, D-008). Abre en /dashboard: sin sesión el
// layout protegido manda a /login.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Vivania · Propiedad horizontal",
    short_name: "Vivania",
    description:
      "Asambleas, unidades y reglamento de tu copropiedad desde el celular.",
    lang: "es-CO",
    dir: "ltr",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    background_color: "#f3faf4",
    theme_color: "#15803d",
    categories: ["productivity", "business"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/maskable-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Mis asambleas",
        url: "/mis-asambleas",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
      {
        name: "Mis unidades",
        url: "/mis-unidades",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }],
      },
    ],
  }
}
