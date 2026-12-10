import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { AgendaEditor } from "@/components/assemblies/agenda-editor"
import { AssemblyNotices } from "@/components/assemblies/assembly-notices"
import { AssemblyRoll } from "@/components/assemblies/assembly-roll"
import { AssemblyDetailHeader } from "@/components/assemblies/assembly-detail-header"
import { AssemblyRoadmap } from "@/components/assemblies/assembly-roadmap"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"

interface Props {
  params: Promise<{ id: string }>
}

// F2-03/F2-04/F2-05: an assembly with its agenda (orden del día).
export default async function AsambleaPage({ params }: Props) {
  const { id } = await params
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createAssemblyRepo({ cookie })

  let assembly
  let agenda
  try {
    ;[assembly, agenda] = await Promise.all([repo.get(id), repo.getAgenda(id)])
  } catch (error) {
    if (isCondominiumNotSelected(error)) {
      const userRepo = createUserRepo({ cookie })
      const condominiums = await userRepo.listMyCondominiums()
      return <SelectCondominiumCard condominiums={condominiums} />
    }
    return <AccessDeniedCard message={errorMessage(error)} />
  }
  if (!assembly || !agenda) return <AccessDeniedCard />

  // F2-06/F2-09: once convened, the frozen roll and the notices. The
  // notices show e-mails and need the convene permission.
  const convened = assembly.status !== "DRAFT"
  const [roll, notices] = convened
    ? await Promise.all([
        repo.getRoll(id).catch(() => undefined),
        repo.getNotices(id).catch(() => undefined),
      ])
    : [undefined, undefined]

  return (
    <div className="flex w-full max-w-4xl flex-col gap-3">
      <AssemblyDetailHeader assembly={assembly} />
      <AssemblyRoadmap assembly={assembly} agendaCount={agenda.items.length} />
      <AgendaEditor agenda={agenda} status={assembly.status} />
      {notices && (
        <AssemblyNotices
          notices={notices}
          canResend={assembly.status === "CONVENED"}
        />
      )}
      {roll && <AssemblyRoll roll={roll} />}
    </div>
  )
}
