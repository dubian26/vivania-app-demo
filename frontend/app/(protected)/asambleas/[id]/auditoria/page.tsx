import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { Title } from "@/components/common/title"
import { assemblyLabel } from "@/components/assemblies/assembly-schedule"
import { AssemblyStatusBadge } from "@/components/assemblies/assembly-status-badge"
import { AuditTrail } from "@/components/assemblies/audit-trail"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { cn } from "@/lib/utils"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { ArrowLeft } from "lucide-react"
import { cookies } from "next/headers"
import Link from "next/link"

interface Props {
  params: Promise<{ id: string }>
}

// F4-04 (D-039): audit trail of an assembly (check-ins, presence checks
// and votes with time and device).
export default async function AuditoriaAsambleaPage({ params }: Props) {
  const { id } = await params
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createAssemblyRepo({ cookie })

  let assembly
  let audit
  try {
    ;[assembly, audit] = await Promise.all([repo.get(id), repo.getAudit(id)])
  } catch (error) {
    if (isCondominiumNotSelected(error)) {
      const userRepo = createUserRepo({ cookie })
      const condominiums = await userRepo.listMyCondominiums()
      return <SelectCondominiumCard condominiums={condominiums} />
    }
    return <AccessDeniedCard message={errorMessage(error)} />
  }
  if (!assembly || !audit) return <AccessDeniedCard />

  return (
    <div className="flex w-full max-w-4xl flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Link
          href={`/asambleas/${assembly.id}`}
          className={cn(
            "flex w-fit items-center gap-1 text-sm text-muted-foreground",
            "hover:text-foreground"
          )}
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Detalle de la asamblea
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <Title className="mb-0">Auditoría</Title>
          <AssemblyStatusBadge status={assembly.status} />
        </div>
        <p className="text-sm font-medium">{assemblyLabel(assembly)}</p>
      </div>
      <AuditTrail audit={audit} />
    </div>
  )
}
