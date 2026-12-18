import { AccessDeniedCard } from "@/components/common/access-denied-card"
import { Title } from "@/components/common/title"
import { AssemblyConductPanel } from "@/components/assemblies/assembly-conduct-panel"
import { LiveQuorum } from "@/components/assemblies/live-quorum"
import { VerificationPanel } from "@/components/assemblies/verification-panel"
import { VotingPanel } from "@/components/assemblies/voting-panel"
import { ProposalsPanel } from "@/components/assemblies/proposals-panel"
import { AssemblyEventLog } from "@/components/assemblies/assembly-event-log"
import {
  AssemblySchedule,
  assemblyLabel,
} from "@/components/assemblies/assembly-schedule"
import { AssemblyStatusBadge } from "@/components/assemblies/assembly-status-badge"
import { ConductViewToggle } from "@/components/assemblies/conduct-view-toggle"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { ConductViewProvider, DetailedOnly } from "@/contexts/conduct-view"
import { errorMessage, isCondominiumNotSelected } from "@/lib/condominium-page"
import { CONDUCT_VIEW_COOKIE, parseConductView } from "@/lib/conduct-view"
import { cn } from "@/lib/utils"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { ArrowLeft, MonitorPlay } from "lucide-react"
import { cookies } from "next/headers"
import Link from "next/link"

interface Props {
  params: Promise<{ id: string }>
}

// F3-08 (D-029): the moderator runs the day of the assembly.
export default async function ConducirAsambleaPage({ params }: Props) {
  const { id } = await params
  const cookieStore = await cookies()
  const cookie = cookieStore.toString()
  const repo = createAssemblyRepo({ cookie })

  let assembly
  let agenda
  let events
  let quorum
  let verifications
  let votings
  let proposals
  try {
    ;[assembly, agenda, events, quorum, verifications, votings, proposals] =
      await Promise.all([
        repo.get(id),
        repo.getAgenda(id),
        repo.listEvents(id),
        repo.getQuorum(id),
        repo.listVerifications(id),
        repo.listVotings(id),
        repo.listProposals(id),
      ])
  } catch (error) {
    if (isCondominiumNotSelected(error)) {
      const userRepo = createUserRepo({ cookie })
      const condominiums = await userRepo.listMyCondominiums()
      return <SelectCondominiumCard condominiums={condominiums} />
    }
    return <AccessDeniedCard message={errorMessage(error)} />
  }
  if (!assembly || !agenda || !quorum || !verifications) {
    return <AccessDeniedCard />
  }
  // F3-04: the quorum matters from the registration on.
  const showQuorum = !["DRAFT", "CONVENED"].includes(assembly.status)
  // D-037: simple or detailed view, remembered on this device.
  const view = parseConductView(cookieStore.get(CONDUCT_VIEW_COOKIE)?.value)

  // Before the deliberation the left column would hold only the
  // quorum: the state and the agenda go under it to fill the width.
  const sidePanels =
    ["IN_PROGRESS", "SUSPENDED"].includes(assembly.status) ||
    (votings?.length ?? 0) > 0 ||
    verifications.history.length > 0
  const conduct = (
    <AssemblyConductPanel
      assembly={assembly}
      agenda={agenda}
      quorumReached={quorum.reached}
    />
  )

  return (
    <ConductViewProvider initial={view}>
      <div className="flex w-full flex-col gap-3">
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
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Title className="mb-0">Conducir asamblea</Title>
              <AssemblyStatusBadge status={assembly.status} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ConductViewToggle />
              {/* F3-11: opens in another window for the projector. */}
              <a
                href={`/asambleas/${assembly.id}/proyectar`}
                target="_blank"
                rel="noopener"
                className={cn(
                  "ml-auto flex h-10 items-center gap-2 rounded-full border",
                  "border-border px-4 text-sm font-medium",
                  "hover:bg-muted"
                )}
              >
                <MonitorPlay aria-hidden="true" className="size-5" />
                Proyectar
              </a>
            </div>
            <p className="text-sm font-medium">{assemblyLabel(assembly)}</p>
            <DetailedOnly>
              <AssemblySchedule assembly={assembly} />
            </DetailedOnly>
          </div>
        </div>
        {/* Wide screens use the whole width in two columns. */}
        <div
          className={cn("grid grid-cols-1 items-start gap-3", "xl:grid-cols-2")}
        >
          <div className="flex min-w-0 flex-col gap-3">
            {showQuorum && <LiveQuorum initial={quorum} />}
            {sidePanels ? (
              <>
                <VotingPanel
                  assemblyId={assembly.id}
                  assemblyType={assembly.type}
                  status={assembly.status}
                  agenda={agenda}
                  votings={votings}
                  quorumReached={quorum.reached}
                  proposals={proposals}
                />
                <ProposalsPanel
                  assemblyId={assembly.id}
                  assemblyType={assembly.type}
                  status={assembly.status}
                  agenda={agenda}
                  votings={votings}
                  proposals={proposals}
                  quorumReached={quorum.reached}
                />
                <VerificationPanel
                  assemblyId={assembly.id}
                  status={assembly.status}
                  verifications={verifications}
                />
              </>
            ) : (
              conduct
            )}
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            {sidePanels && conduct}
            <AssemblyEventLog events={events} />
          </div>
        </div>
      </div>
    </ConductViewProvider>
  )
}
