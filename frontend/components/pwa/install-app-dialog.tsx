"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import type { InstallMode } from "@/lib/pwa-install"
import { cn } from "@/lib/utils"
import { EllipsisVertical, Share, SquarePlus } from "lucide-react"
import Image from "next/image"
import type { ReactNode } from "react"

const DESCRIPTION =
  "Agrega Vivania a tu pantalla de inicio para abrirla como una " +
  "aplicación, a pantalla completa, y llegar rápido a tu código QR."

interface Step {
  icon: ReactNode
  text: ReactNode
}

const IOS_STEPS: Step[] = [
  {
    icon: <Share className="size-4" aria-hidden="true" />,
    text: (
      <>
        En Safari toca <strong>Compartir</strong> (abajo en iPhone, arriba en
        iPad).
      </>
    ),
  },
  {
    icon: <SquarePlus className="size-4" aria-hidden="true" />,
    text: (
      <>
        Elige <strong>Agregar a inicio</strong> y luego <strong>Agregar</strong>
        .
      </>
    ),
  },
]

const MANUAL_STEPS: Step[] = [
  {
    icon: <EllipsisVertical className="size-4" aria-hidden="true" />,
    text: <>Abre el menú del navegador.</>,
  },
  {
    icon: <SquarePlus className="size-4" aria-hidden="true" />,
    text: (
      <>
        Elige <strong>Instalar aplicación</strong> o{" "}
        <strong>Agregar a la pantalla de inicio</strong>.
      </>
    ),
  },
]

interface Props {
  open: boolean
  mode: InstallMode
  onOpenChange: (open: boolean) => void
}

export function InstallAppDialog({ open, mode, onOpenChange }: Props) {
  const steps = mode === "ios" ? IOS_STEPS : MANUAL_STEPS
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader className="items-center text-center">
          <Image
            src="/icons/icon-192.png"
            alt=""
            width={64}
            height={64}
            className="mb-2"
          />
          <DialogTitle>Instalar Vivania</DialogTitle>
          <DialogDescription>{DESCRIPTION}</DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-3 text-sm">
          {steps.map((step, index) => (
            <li key={index} className="flex items-start gap-3">
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center",
                  "rounded-full bg-muted"
                )}
              >
                {step.icon}
              </span>
              <span className="pt-1">{step.text}</span>
            </li>
          ))}
        </ol>
      </DialogContent>
    </Dialog>
  )
}
