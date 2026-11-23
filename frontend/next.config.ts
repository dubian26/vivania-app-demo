import type { NextConfig } from "next"

const backendUrl = process.env.BACKEND_URL ?? "http://localhost:3000"
const isMockMode = process.env.NEXT_PUBLIC_DATA_MODE === "mock"

const nextConfig: NextConfig = {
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
