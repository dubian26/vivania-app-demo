import { ThemeProvider } from "@/components/common/theme-provider"
import { PwaSetup } from "@/components/pwa/pwa-setup"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppProvider } from "@/contexts/app-provider"
import { GoogleProvider } from "@/contexts/google-provider"
import { cn } from "@/lib/utils"
import type { Metadata, Viewport } from "next"
import { Geist_Mono, Inter } from "next/font/google"
import "./globals.css"

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" })
const fontMono = Geist_Mono({ subsets: ["latin"], variable: "--font-mono" })

export const metadata: Metadata = {
  applicationName: "Vivania",
  title: "Vivania",
  description: "Gestión de propiedad horizontal y asambleas.",
  // iPhone/iPad (F2-12): pantalla completa al abrir desde inicio.
  appleWebApp: {
    capable: true,
    title: "Vivania",
    statusBarStyle: "default",
  },
  icons: {
    apple: "/icons/apple-touch-icon.png",
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#15803d" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1a13" },
  ],
}

interface Props {
  children: React.ReactNode
}

export default function RootLayout({ children }: Readonly<Props>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning={true}
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        inter.variable
      )}
    >
      <body>
        <ThemeProvider>
          <GoogleProvider>
            <TooltipProvider>
              <AppProvider>{children}</AppProvider>
              <PwaSetup />
            </TooltipProvider>
          </GoogleProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
