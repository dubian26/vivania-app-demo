import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { Title } from "@/components/common/title"
import { assemblyLabel } from "@/components/assemblies/assembly-schedule"
import { AssemblyStatusBadge } from "@/components/assemblies/assembly-status-badge"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { LiveQuorum } from "@/components/assemblies/live-quorum"
import { AttendeeList } from "@/components/desk/attendee-list"
import { DeskView } from "@/components/desk/desk-view"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { cn } from "@/lib/utils"
import type { AssemblyStatus } from "@/models/assembly-model"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { ArrowLeft } from "lucide-react"
import { cookies } from "next/headers"
import Link from "next/link"

interface Props {
  params: Promise<{ id: string }>
}

// F3-01 (D-030): the desk registers while the assembly is open.
const DESK_STATUSES: AssemblyStatus[] = [
  "REGISTRATION",
  "IN_PROGRESS",
  "SUSPENDED",
]

// F3-01/F3-02/F3-03: registration desk of an assembly.
export default async function MesaAsambleaPage({ params }: Props) {
  const { id } = await params
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createAssemblyRepo({ cookie })

  let assembly
  let attendees
  let quorum
  try {
    ;[assembly, attendees, quorum] = await Promise.all([
      repo.get(id),
      repo.listAttendees(id),
      repo.getQuorum(id),
    ])
  } catch (error) {
    if (isCondominiumNotSelected(error)) {
      const userRepo = createUserRepo({ cookie })
      const condominiums = await userRepo.listMyCondominiums()
      return <SelectCondominiumCard condominiums={condominiums} />
    }
    return <AccessDeniedCard message={errorMessage(error)} />
  }
  if (!assembly || !attendees || !quorum) return <AccessDeniedCard />
  const open = DESK_STATUSES.includes(assembly.status)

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
          <Title className="mb-0">Mesa de registro</Title>
          <AssemblyStatusBadge status={assembly.status} />
        </div>
        <p className="text-sm font-medium">{assemblyLabel(assembly)}</p>
      </div>
      {open && <LiveQuorum initial={quorum} />}
      <DeskView assemblyId={assembly.id} open={open} />
      <AttendeeList data={attendees} />
    </div>
  )
}
