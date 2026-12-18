import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { Title } from "@/components/common/title"
import { assemblyLabel } from "@/components/assemblies/assembly-schedule"
import { AssemblyStatusBadge } from "@/components/assemblies/assembly-status-badge"
import { MinutesReview } from "@/components/assemblies/minutes-review"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { minutesFileName } from "@/lib/minutes-review"
import { cn } from "@/lib/utils"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { ArrowLeft } from "lucide-react"
import { cookies } from "next/headers"
import Link from "next/link"

interface Props {
  params: Promise<{ id: string }>
}

// F4-02/F4-03 (D-041): signers, summaries, review and approval of the
// minutes of a finished assembly.
export default async function ActaAsambleaPage({ params }: Props) {
  const { id } = await params
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createAssemblyRepo({ cookie })

  let assembly
  let review
  try {
    ;[assembly, review] = await Promise.all([
      repo.get(id),
      repo.getMinutesReview(id),
    ])
  } catch (error) {
    if (isCondominiumNotSelected(error)) {
      const userRepo = createUserRepo({ cookie })
      const condominiums = await userRepo.listMyCondominiums()
      return <SelectCondominiumCard condominiums={condominiums} />
    }
    return <AccessDeniedCard message={errorMessage(error)} />
  }
  if (!assembly || !review) return <AccessDeniedCard />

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
          <Title className="mb-0">Acta</Title>
          <AssemblyStatusBadge status={assembly.status} />
        </div>
        <p className="text-sm font-medium">{assemblyLabel(assembly)}</p>
      </div>
      <MinutesReview
        review={review}
        fileName={minutesFileName(assembly.scheduledAt)}
      />
    </div>
  )
}
