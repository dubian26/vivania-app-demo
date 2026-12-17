import {
  AssemblySchedule,
  assemblyLabel,
} from "@/components/assemblies/assembly-schedule"
import { AssemblyStatusBadge } from "@/components/assemblies/assembly-status-badge"
import { Title } from "@/components/common/title"
import { InstallAppBanner } from "@/components/pwa/install-app-banner"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import type { MyAssemblyItemModel } from "@/models/my-assembly-model"
import { ChevronRight, QrCode } from "lucide-react"
import Link from "next/link"

const EMPTY_TEXT =
  "No tienes asambleas convocadas. Aquí verás las asambleas en las que " +
  "eres propietario o apoderado, con tu código QR para entrar."

// Title and hint; the loading skeleton shows them as they are.
export function MyAssembliesHeader() {
  return (
    <div className="flex flex-col">
      <Title className="flex items-center gap-2">
        <QrCode className="size-5" aria-hidden="true" />
        Mis asambleas
      </Title>
      <p className="text-sm text-muted-foreground">
        Abre una asamblea para ver tus unidades, tus poderes y tu código QR.
      </p>
    </div>
  )
}

// F2-11: assemblies where the person owns a unit or holds a proxy.
export function MyAssembliesList({
  assemblies,
}: {
  assemblies: MyAssemblyItemModel[]
}) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-4">
      <MyAssembliesHeader />

      <InstallAppBanner />

      {assemblies.length === 0 ? (
        <Card className="p-4 text-sm text-muted-foreground">{EMPTY_TEXT}</Card>
      ) : (
        <ul className="flex flex-col gap-2">
          {assemblies.map((assembly) => (
            <li
              key={assembly.id}
              className={cn(
                "relative flex items-center justify-between gap-3",
                "rounded-lg border border-border/70 bg-content p-3",
                "transition-colors hover:bg-muted/40"
              )}
            >
              <div className="flex min-w-0 flex-col gap-1">
                <Link
                  href={`/mis-asambleas/${assembly.id}`}
                  className={cn(
                    "font-semibold after:absolute after:inset-0",
                    "focus-visible:outline-none"
                  )}
                >
                  {assemblyLabel(assembly)}
                </Link>
                <AssemblySchedule assembly={assembly} />
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <AssemblyStatusBadge status={assembly.status} />
                <ChevronRight
                  className="size-4 text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
