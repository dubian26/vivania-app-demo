import { Title } from "@/components/common/title"
import { Card } from "@/components/ui/card"
import { ShieldAlert } from "lucide-react"

interface Props {
  message?: string
}

// Shown by server pages when the backend rejects the request (missing
// permission or another validation error) instead of crashing the page.
export function AccessDeniedCard({ message }: Props) {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-3 py-4 md:py-8">
      <Title as="h1">Sin acceso</Title>
      <Card className="flex items-start gap-3 p-4 md:p-6">
        <ShieldAlert
          className="mt-0.5 size-5 shrink-0 text-destructive"
          aria-hidden="true"
        />
        <p className="text-sm text-muted-foreground">
          {message ?? "No cuenta con el permiso para ver esta sección."}
        </p>
      </Card>
    </div>
  )
}
