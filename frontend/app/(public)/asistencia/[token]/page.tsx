import { AttendeeQr } from "@/components/my-assemblies/attendee-qr"
import { PassPanel } from "@/components/presence/pass-panel"
import { Title } from "@/components/common/title"
import { Card } from "@/components/ui/card"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Mi código de asistencia | Vivania",
  robots: { index: false, follow: false },
}

interface Props {
  params: Promise<{ token: string }>
}

// F2-10: link e-mailed to a proxy holder who may not have an account.
// The token is the signed pass; the registration desk verifies it.
// F3-13 (D-032): on the phone it is also the pass to confirm presence.
export default async function AsistenciaPage({ params }: Props) {
  const { token: raw } = await params
  const token = decodeURIComponent(raw)
  return (
    <Card className="flex w-full max-w-sm flex-col items-center gap-3 p-5">
      <Title as="h1">Mi código de asistencia</Title>
      <PassPanel token={token} />
      <AttendeeQr token={token} />
      <p className="text-center text-sm text-muted-foreground">
        Muestra este código en la mesa de registro el día de la asamblea. Es
        personal: no lo compartas.
      </p>
    </Card>
  )
}
