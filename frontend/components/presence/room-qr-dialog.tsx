"use client"

import { QrScanner } from "@/components/desk/qr-scanner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { codeFromRoomQr } from "@/models/presence-model"
import { useState } from "react"

const NOT_ROOM_QR =
  "Ese no es el QR de verificación de esta asamblea. Apunta al código que " +
  "se proyecta en la sala."

interface Props {
  open: boolean
  assemblyId: string
  onOpenChange: (open: boolean) => void
  // Sends the code; the camera ignores frames until it ends.
  onCode: (code: string) => Promise<void>
}

// F3-06 (D-032): reads the rotating QR projected in the room.
export function RoomQrDialog({
  open,
  assemblyId,
  onOpenChange,
  onCode,
}: Props) {
  const [error, setError] = useState<string | null>(null)
  const [paused, setPaused] = useState(false)

  const handleScan = async (text: string) => {
    setPaused(true)
    const code = codeFromRoomQr(text, assemblyId)
    if (code) {
      setError(null)
      await onCode(code)
    } else {
      setError(NOT_ROOM_QR)
    }
    // Lets the camera read again (the same code waits until it leaves).
    setTimeout(() => setPaused(false), 300)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setError(null)
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Confirmar presencia</DialogTitle>
          <DialogDescription>
            Abre la cámara y apunta al código QR que se proyecta en la sala.
          </DialogDescription>
        </DialogHeader>
        {open && <QrScanner paused={paused} onScan={handleScan} />}
        {error && (
          <p
            className={cn(
              "rounded-lg bg-destructive/10 px-3 py-2 text-sm",
              "text-destructive"
            )}
          >
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
