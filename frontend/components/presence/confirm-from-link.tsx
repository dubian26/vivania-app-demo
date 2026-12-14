"use client"

import { buttonVariants } from "@/components/ui/button"
import { CustomError } from "@/lib/custom-error"
import { deviceKey, savedPass, type SavedPass } from "@/lib/device-key"
import { cn } from "@/lib/utils"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { CheckCircle2, Loader2, TriangleAlert } from "lucide-react"
import Link from "next/link"
import { useEffect, useState } from "react"

const NO_PASS =
  "Este celular no tiene tu pase de la asamblea. Abre «Mis asambleas» o el " +
  "enlace de tu correo y confirma desde allí con «Confirmar presencia»."

type Outcome =
  | { kind: "working" }
  | { kind: "done"; message: string; pass: SavedPass }
  | { kind: "failed"; message: string; pass: SavedPass | null }

interface Props {
  assemblyId: string
  code: string
}

// F3-06 (D-032): confirms with the pass saved on this phone.
export function ConfirmFromLink({ assemblyId, code }: Props) {
  const [outcome, setOutcome] = useState<Outcome>({ kind: "working" })

  useEffect(() => {
    let active = true
    const confirm = async () => {
      const pass = savedPass(assemblyId)
      if (!pass || !code) {
        return { kind: "failed", message: NO_PASS, pass } as const
      }
      try {
        const result = await createAssemblyRepo().confirmPresence({
          token: pass.token,
          deviceKey: deviceKey(),
          code,
        })
        const message = result?.message ?? "Presencia confirmada."
        return { kind: "done", message, pass } as const
      } catch (error) {
        const message =
          error instanceof CustomError
            ? error.errorModel.message
            : "No se pudo confirmar. Intenta de nuevo."
        return { kind: "failed", message, pass } as const
      }
    }
    void confirm().then((next) => active && setOutcome(next))
    return () => {
      active = false
    }
  }, [assemblyId, code])

  if (outcome.kind === "working") {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 aria-hidden="true" className="size-4 animate-spin" />
        Confirmando tu presencia…
      </p>
    )
  }
  const done = outcome.kind === "done"
  const Icon = done ? CheckCircle2 : TriangleAlert
  return (
    <div className="flex w-full flex-col items-center gap-3 text-center">
      <Icon
        aria-hidden="true"
        className={cn("size-10", done ? "text-primary" : "text-amber-600")}
      />
      <p role="status" className="text-sm">
        {outcome.message}
      </p>
      {outcome.pass && (
        <Link
          href={outcome.pass.returnTo}
          className={buttonVariants({ variant: "outline" })}
        >
          Volver a mi pase
        </Link>
      )}
    </div>
  )
}
