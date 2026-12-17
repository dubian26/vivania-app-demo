import type { NextConfig } from "next"

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:3000"
const isMockMode = process.env.NEXT_PUBLIC_DATA_MODE === "mock"

const nextConfig: NextConfig = {
  // F4-01 (D-040): el acta del demo usa pdfkit, que lee sus fuentes del
  // disco; empaquetado no las encuentra.
  serverExternalPackages: ["pdfkit"],
  // PWA (F2-12): el service worker nunca se cachea en el navegador, así
  // una versión nueva se instala en la siguiente visita.
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript" },
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
    ]
  },
  // Proxy same-origin hacia el backend NestJS: el navegador habla con
  // /api/* y Next reenvía la petición (con cookies) al backend.
  // Evita configurar CORS y permite las cookies httpOnly sameSite=strict.
  // En modo demo (NEXT_PUBLIC_DATA_MODE=mock) /api/* va al emulador interno.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: isMockMode ? "/mock-api/:path*" : `${backendUrl}/:path*`,
      },
    ]
  },
}

export default nextConfig
