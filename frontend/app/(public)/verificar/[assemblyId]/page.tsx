import { Title } from "@/components/common/title"
import { ConfirmFromLink } from "@/components/presence/confirm-from-link"
import { Card } from "@/components/ui/card"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Confirmar presencia | Vivania",
  robots: { index: false, follow: false },
}

interface Props {
  params: Promise<{ assemblyId: string }>
  searchParams: Promise<{ c?: string | string[] }>
}

// F3-06 (D-032): link of the room QR, for whoever scans it with the
// phone camera instead of from the pass.
export default async function VerificarPage({ params, searchParams }: Props) {
  const { assemblyId } = await params
  const { c } = await searchParams
  const code = typeof c === "string" ? c : ""
  return (
    <Card className="flex w-full max-w-sm flex-col items-center gap-3 p-5">
      <Title as="h1">Confirmar presencia</Title>
      <ConfirmFromLink assemblyId={assemblyId} code={code} />
    </Card>
  )
}
