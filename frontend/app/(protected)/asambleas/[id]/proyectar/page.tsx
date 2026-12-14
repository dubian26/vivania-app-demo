import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { ProjectionView } from "@/components/assemblies/projection-view"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"

interface Props {
  params: Promise<{ id: string }>
}

// F3-11: the screen projected in the room, opened from «Conducir».
export default async function ProyectarAsambleaPage({ params }: Props) {
  const { id } = await params
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createAssemblyRepo({ cookie })

  let data
  try {
    data = await Promise.all([
      repo.get(id),
      repo.getAgenda(id),
      repo.getQuorum(id),
      repo.listVerifications(id),
      repo.listVotings(id),
    ])
  } catch (error) {
    if (isCondominiumNotSelected(error)) {
      const userRepo = createUserRepo({ cookie })
      const condominiums = await userRepo.listMyCondominiums()
      return <SelectCondominiumCard condominiums={condominiums} />
    }
    return <AccessDeniedCard message={errorMessage(error)} />
  }
  const [assembly, agenda, quorum, verifications, votings] = data
  if (!assembly || !agenda || !quorum || !verifications) {
    return <AccessDeniedCard />
  }
  return (
    <ProjectionView
      assembly={assembly}
      agenda={agenda}
      quorum={quorum}
      votings={votings}
      verifications={verifications}
    />
  )
}
