"use client"

import { Title } from "@/components/common/title"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useSwitchCondominium } from "@/hooks/use-switch-condominium"
import type { AccessibleCondominiumModel } from "@/models/condominium-model"
import { Building2, ChevronRight, Loader2 } from "lucide-react"

const DEFAULT_DESCRIPTION =
  "Esta sección trabaja sobre una copropiedad específica. Elige con " +
  "cuál quieres continuar; podrás cambiarla luego desde el menú lateral."

interface Props {
  condominiums: AccessibleCondominiumModel[]
  description?: string
}

// Empty state for condominium-scoped pages when no tenant is active yet:
// lets the user pick one right there (also handy on mobile, where the
// sidebar switcher is hidden behind the menu button).
export function SelectCondominiumCard({ condominiums, description }: Props) {
  const { switchTo, switchingTo, switching } = useSwitchCondominium()

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3 py-4 md:py-8">
      <Title as="h1">Selecciona una copropiedad</Title>
      <Card className="flex flex-col gap-4 p-4 md:p-6">
        <p className="text-sm text-muted-foreground">
          {description ?? DEFAULT_DESCRIPTION}
        </p>

        {condominiums.length === 0 ? (
          <p
            className={cn(
              "rounded-lg border border-dashed border-border p-4 text-sm",
              "text-muted-foreground"
            )}
          >
            Todavía no estás vinculado a ninguna copropiedad. Pide a la
            administración que te agregue como miembro.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {condominiums.map((item) => (
              <li key={item.id}>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "h-auto w-full justify-start gap-3 rounded-lg px-3",
                    "py-3 text-left"
                  )}
                  disabled={switching}
                  onClick={() => switchTo(item.id)}
                >
                  <span
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center",
                      "rounded-lg bg-primary/10 text-primary"
                    )}
                  >
                    {switchingTo === item.id ? (
                      <Loader2
                        className="size-4 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Building2 className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate font-medium">{item.name}</span>
                    <span
                      className={cn(
                        "truncate text-xs font-normal",
                        "text-muted-foreground"
                      )}
                    >
                      {item.roleName} · {item.city}
                    </span>
                  </span>
                  <ChevronRight
                    className="size-4 text-muted-foreground"
                    aria-hidden="true"
                  />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
