"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import jsQR from "jsqr"
import { Camera, CameraOff } from "lucide-react"
import { useEffect, useRef, useState } from "react"

const CAMERA_ERROR =
  "No se pudo abrir la cámara. Revisa el permiso del navegador o usa la " +
  "búsqueda manual."
// A code that was just handled is ignored until it leaves the camera for
// this long: the person usually keeps the phone in front after registering.
const REPEAT_GAP_MS = 3000
// Width the frames are scaled to before decoding: enough for a phone QR.
const SCAN_WIDTH = 480

interface Props {
  // False while a scanned person is being reviewed: frames are ignored.
  paused: boolean
  onScan: (text: string) => void
}

/**
 * F3-01: reads QR codes with the back camera. Works in Safari on iPhone
 * (playsInline, muted) and in any browser with getUserMedia; decoding is
 * done in the page with jsQR, so it needs no native BarcodeDetector.
 */
export function QrScanner({ paused, onScan }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pausedRef = useRef(paused)
  const onScanRef = useRef(onScan)
  const lastRef = useRef({ data: "", seenAt: 0 })
  const [on, setOn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    onScanRef.current = onScan
  }, [onScan])

  useEffect(() => {
    pausedRef.current = paused
    // The gap for the last code starts when scanning resumes.
    if (!paused) lastRef.current.seenAt = Date.now()
  }, [paused])

  useEffect(() => {
    if (!on) return
    let stream: MediaStream | null = null
    let frame = 0
    let stopped = false

    const tick = () => {
      if (stopped) return
      frame = requestAnimationFrame(tick)
      const video = videoRef.current
      const canvas = canvasRef.current
      if (!video || !canvas || pausedRef.current) return
      if (video.readyState < video.HAVE_ENOUGH_DATA) return
      const scale = Math.min(1, SCAN_WIDTH / video.videoWidth)
      canvas.width = Math.round(video.videoWidth * scale)
      canvas.height = Math.round(video.videoHeight * scale)
      const context = canvas.getContext("2d", { willReadFrequently: true })
      if (!context) return
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      const image = context.getImageData(0, 0, canvas.width, canvas.height)
      const code = jsQR(image.data, image.width, image.height, {
        inversionAttempts: "dontInvert",
      })
      if (!code?.data) return
      const last = lastRef.current
      const now = Date.now()
      if (code.data === last.data && now - last.seenAt < REPEAT_GAP_MS) {
        last.seenAt = now
        return
      }
      lastRef.current = { data: code.data, seenAt: now }
      pausedRef.current = true
      onScanRef.current(code.data)
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then(async (media) => {
        if (stopped) {
          media.getTracks().forEach((track) => track.stop())
          return
        }
        stream = media
        const video = videoRef.current
        if (!video) return
        video.srcObject = media
        await video.play()
        frame = requestAnimationFrame(tick)
      })
      .catch(() => {
        setError(CAMERA_ERROR)
        setOn(false)
      })

    return () => {
      stopped = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => track.stop())
    }
  }, [on])

  const toggle = () => {
    setError(null)
    if (!on && !navigator.mediaDevices?.getUserMedia) {
      setError(CAMERA_ERROR)
      return
    }
    setOn((value) => !value)
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          "relative aspect-square w-full max-w-sm self-center overflow-hidden",
          "rounded-xl bg-muted",
          !on && "hidden"
        )}
      >
        <video
          ref={videoRef}
          className="size-full object-cover"
          playsInline
          muted
          aria-label="Vista de la cámara"
        />
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-[15%] rounded-xl border-2",
            "border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.25)]"
          )}
        />
      </div>
      <canvas ref={canvasRef} className="hidden" />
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
      <Button
        type="button"
        variant={on ? "outline" : "default"}
        size="lg"
        className="w-full sm:w-auto sm:self-start [&_svg]:size-5!"
        onClick={toggle}
      >
        {on ? (
          <CameraOff data-icon="inline-start" />
        ) : (
          <Camera data-icon="inline-start" />
        )}
        {on ? "Cerrar cámara" : "Abrir cámara"}
      </Button>
    </div>
  )
}
