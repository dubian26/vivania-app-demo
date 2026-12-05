"use client"

import { Title } from "@/components/common/title"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { Clock, Loader2, Mail, RefreshCw } from "lucide-react"
import { useRouter } from "next/navigation"
import { useTransition } from "react"

const DESCRIPTION =
  "Tu cuenta está lista, pero todavía no está vinculada a ninguna " +
  "copropiedad. El acceso lo otorga la administración de tu copropiedad " +
  "cuando te registra como propietario, residente o miembro."

const STEP_SHARE =
  "Comparte este correo con la administración para que te agregue:"

const STEP_WAIT =
  "Cuando te vincule recibirás un aviso por correo y verás aquí tu " +
  "copropiedad, con las opciones que correspondan a tu rol."

interface Props {
  firstName?: string
  email?: string
}

// Dashboard state for an account with no membership and no platform role
// (e.g. registered from the login page before being linked).
export function PendingMembershipCard({ firstName, email }: Props) {
  const router = useRouter()
  const [checking, startChecking] = useTransition()

  const handleCheck = () => {
    startChecking(() => router.refresh())
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3 py-4 md:py-8">
      <Title as="h1">¡Hola, {firstName}!</Title>
      <Card className="flex flex-col gap-4 p-4 md:p-6">
        <p className="text-sm text-muted-foreground">{DESCRIPTION}</p>

        <div
          className={cn(
            "flex flex-col gap-2 rounded-lg border border-dashed",
            "border-border p-4 text-sm"
          )}
        >
          <p className="text-muted-foreground">{STEP_SHARE}</p>
          <p className="flex items-center gap-2 font-semibold break-all">
            <Mail className="size-4 shrink-0 text-primary" aria-hidden />
            {email}
          </p>
        </div>

        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden />
          {STEP_WAIT}
        </p>

        <Button
          type="button"
          variant="outline"
          className="self-start"
          disabled={checking}
          onClick={handleCheck}
        >
          {checking ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <RefreshCw aria-hidden />
          )}
          Volver a comprobar
        </Button>
      </Card>
    </div>
  )
}
