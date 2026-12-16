import { ThemeProvider } from "@/components/common/theme-provider"
import { PwaSetup } from "@/components/pwa/pwa-setup"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppProvider } from "@/contexts/app-provider"
import { GoogleProvider } from "@/contexts/google-provider"
import { loadPlatformTheme } from "@/lib/platform-theme"
import { findTheme } from "@/lib/themes"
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

// Browser bar color of the theme chosen in Administración > Apariencia.
export async function generateViewport(): Promise<Viewport> {
  const { barColor } = findTheme(await loadPlatformTheme())
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: barColor.light },
      { media: "(prefers-color-scheme: dark)", color: barColor.dark },
    ],
  }
}

interface Props {
  children: React.ReactNode
}

export default async function RootLayout({ children }: Readonly<Props>) {
  // Painted on the server, so the page never flashes the default colors.
  const theme = await loadPlatformTheme()
  return (
    <html
      lang="es"
      data-theme={theme}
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
