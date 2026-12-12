"use client"

import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"
import QRCode from "qrcode"
import { useEffect, useState } from "react"

interface Props {
  token: string
  className?: string
}

// F2-10: draws the signed attendee token as a QR code in the browser.
export function AttendeeQr({ token, className }: Props) {
  const [image, setImage] = useState<{ token: string; url: string }>()

  useEffect(() => {
    let active = true
    QRCode.toDataURL(token, { margin: 1, width: 320 })
      .then((url) => active && setImage({ token, url }))
      .catch(() => active && setImage(undefined))
    return () => {
      active = false
    }
  }, [token])

  return (
    <div
      className={cn(
        "flex aspect-square w-full max-w-64 items-center justify-center",
        "rounded-xl bg-white p-3 shadow-sm ring-1 ring-border",
        className
      )}
    >
      {image?.token === token ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={image.url}
          alt="Código QR personal para registrar la asistencia"
          className="size-full"
        />
      ) : (
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      )}
    </div>
  )
}
