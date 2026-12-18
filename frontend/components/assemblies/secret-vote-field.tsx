"use client"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

// F5-02 (D-044): only who voted is kept, never what.
const HINT =
  "Nadie, ni la administración, puede ver qué votó cada persona: solo " +
  "quién votó y los totales."

interface Props {
  idPrefix: string
  secret: boolean
  disabled?: boolean
  onChange: (secret: boolean) => void
}

/** F5-02: secret or nominal (the default) for one voting. */
export function SecretVoteField({
  idPrefix,
  secret,
  disabled,
  onChange,
}: Props) {
  const id = `${idPrefix}-secret`
  return (
    <div className="flex items-start gap-3">
      <Checkbox
        id={id}
        checked={secret}
        onCheckedChange={(checked) => onChange(checked === true)}
        disabled={disabled}
      />
      <div className="flex flex-col gap-1">
        <Label htmlFor={id}>Votación secreta</Label>
        <p className="text-xs text-muted-foreground">{HINT}</p>
      </div>
    </div>
  )
}
