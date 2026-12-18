"use client"

import { useAuth } from "@/hooks/use-auth"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { parseDecimal, toDecimalInput } from "@/lib/number-format"
import { cn } from "@/lib/utils"
import {
  LEGAL_ORDINARY_NOTICE_DAYS,
  VOTING_BASES,
  VOTING_BASIS_LABELS,
  type CondominiumRulesModel,
  type VotingBasis,
} from "@/models/condominium-model"
import { createCondominiumRepo } from "@/repositories/condominium-repository"
import { AlertTriangle, Info, Loader2, Save } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useState, type FormEvent } from "react"

interface Props {
  rules: CondominiumRulesModel
  condominiumName: string
}

const QUORUM_HINT =
  "Se exige superar este porcentaje de coeficientes. " +
  "Ley 675, art. 45: más de la mitad."
const MAJORITY_HINT =
  "Para las decisiones del art. 46 (reformas, expensas " +
  "extraordinarias…). Por ley: 70%."
const BASIS_HINTS: Record<VotingBasis, string> = {
  COEFFICIENT:
    "Cada voto pesa según el coeficiente de las unidades representadas.",
  UNIT: "Cada unidad cuenta igual, sin importar su coeficiente.",
}

const ORDINARY_NOTICE_HINT =
  "Días calendario entre la convocatoria y la asamblea. Ley 675, " +
  "art. 39: al menos 15."
const EXTRAORDINARY_NOTICE_HINT =
  "La ley no fija un plazo; usa el de tu reglamento."

const noticeError = (value: string, min: number) => {
  const days = Number(value)
  const valid =
    value.trim() !== "" && Number.isInteger(days) && days >= min && days <= 90
  return valid ? null : `Ingresa un número entero entre ${min} y 90.`
}

const twoDecimals = (value: number) =>
  Math.abs(Math.round(value * 100) - value * 100) < 1e-6

// Rules (reglamento) of the condominium. Defaults follow Ley 675 de 2001:
// quorum of more than half the coefficients (art. 45) and a qualified
// majority of 70% for the decisions listed in art. 46.
export function RulesForm({ rules, condominiumName }: Props) {
  const { refresh } = useRouteTransition()
  const { authorizedTo } = useAuth()
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const canEdit = authorizedTo("/reglamento/editar")

  const [quorum, setQuorum] = useState(toDecimalInput(rules.quorumPercent))
  const [majority, setMajority] = useState(
    toDecimalInput(rules.qualifiedMajorityPercent)
  )
  const [limitProxies, setLimitProxies] = useState(
    rules.maxProxiesPerPerson !== null
  )
  const [maxProxies, setMaxProxies] = useState(
    String(rules.maxProxiesPerPerson ?? 2)
  )
  const [votingBasis, setVotingBasis] = useState<VotingBasis>(rules.votingBasis)
  const [delinquentCanVote, setDelinquentCanVote] = useState(
    rules.delinquentCanVote
  )

  const [ordinaryDays, setOrdinaryDays] = useState(
    String(rules.ordinaryNoticeDays)
  )
  const [extraordinaryDays, setExtraordinaryDays] = useState(
    String(rules.extraordinaryNoticeDays)
  )
  // F4-05 (D-043): older demo data has no value: Saturday counts.
  const [saturdayCounts, setSaturdayCounts] = useState(
    rules.saturdayIsBusinessDay !== false
  )
  const ordinaryError = noticeError(ordinaryDays, LEGAL_ORDINARY_NOTICE_DAYS)
  const extraordinaryError = noticeError(extraordinaryDays, 1)

  const quorumValue = parseDecimal(quorum)
  const majorityValue = parseDecimal(majority)
  const proxiesValue = Number(maxProxies)

  const quorumError =
    quorumValue === null ||
    quorumValue < 1 ||
    quorumValue > 100 ||
    !twoDecimals(quorumValue)
      ? "Ingresa un porcentaje entre 1 y 100 (máximo 2 decimales)."
      : null
  const majorityError =
    majorityValue === null ||
    majorityValue <= 50 ||
    majorityValue > 100 ||
    !twoDecimals(majorityValue)
      ? "Debe ser mayor a 50% y hasta 100% (máximo 2 decimales)."
      : null
  const proxiesError =
    limitProxies &&
    (!Number.isInteger(proxiesValue) || proxiesValue < 1 || proxiesValue > 50)
      ? "Ingresa un número entero entre 1 y 50."
      : null

  const payload: CondominiumRulesModel | null =
    quorumError ||
    majorityError ||
    proxiesError ||
    ordinaryError ||
    extraordinaryError ||
    quorumValue === null ||
    majorityValue === null
      ? null
      : {
          quorumPercent: quorumValue,
          qualifiedMajorityPercent: majorityValue,
          maxProxiesPerPerson: limitProxies ? proxiesValue : null,
          votingBasis,
          delinquentCanVote,
          ordinaryNoticeDays: Number(ordinaryDays),
          extraordinaryNoticeDays: Number(extraordinaryDays),
          saturdayIsBusinessDay: saturdayCounts,
        }

  const isDirty =
    payload !== null && JSON.stringify(payload) !== JSON.stringify(rules)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!payload || !isDirty || loading) return
    const condominiumRepo = createCondominiumRepo()
    const result = await run(condominiumRepo.updateRules(payload))
    if (!result) return
    showMessage(result.message)
    refresh()
  }

  const disabled = loading || !canEdit

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full max-w-3xl flex-col gap-3"
    >
      <p className="text-sm text-muted-foreground">
        Reglas que usará {condominiumName} para calcular quórum y mayorías en
        sus asambleas. Ajústalas según el reglamento de propiedad horizontal.
      </p>

      <Card className="flex flex-col gap-5 p-4 md:p-6">
        <h2 className="text-base font-semibold">Quórum y mayorías</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="rules-quorum">Quórum para deliberar (%)</Label>
            <Input
              id="rules-quorum"
              value={quorum}
              onChange={(e) => setQuorum(e.target.value)}
              inputMode="decimal"
              aria-invalid={quorumError ? true : undefined}
              aria-describedby="rules-quorum-hint"
              disabled={disabled}
            />
            <p
              id="rules-quorum-hint"
              className={cn(
                "text-xs",
                quorumError ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {quorumError ?? QUORUM_HINT}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="rules-majority">Mayoría calificada (%)</Label>
            <Input
              id="rules-majority"
              value={majority}
              onChange={(e) => setMajority(e.target.value)}
              inputMode="decimal"
              aria-invalid={majorityError ? true : undefined}
              aria-describedby="rules-majority-hint"
              disabled={disabled}
            />
            <p
              id="rules-majority-hint"
              className={cn(
                "text-xs",
                majorityError ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {majorityError ?? MAJORITY_HINT}
            </p>
          </div>
        </div>

        <fieldset className="flex flex-col gap-2" disabled={disabled}>
          <legend className="mb-2 text-sm font-medium">Base de votación</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {VOTING_BASES.map((basis) => (
              <label
                key={basis}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg",
                  "border p-3 text-sm transition-colors",
                  "has-disabled:cursor-not-allowed",
                  "has-disabled:opacity-70",
                  votingBasis === basis
                    ? "border-primary bg-primary/5"
                    : "border-border hover:bg-muted/40"
                )}
              >
                <input
                  type="radio"
                  name="voting-basis"
                  value={basis}
                  checked={votingBasis === basis}
                  onChange={() => setVotingBasis(basis)}
                  className="mt-0.5 accent-primary"
                />
                <span className="grid gap-0.5">
                  <span className="font-medium">
                    {VOTING_BASIS_LABELS[basis]}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {BASIS_HINTS[basis]}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="flex flex-col gap-5 p-4 md:p-6">
        <h2 className="text-base font-semibold">Convocatoria</h2>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="rules-ordinary-notice">
              Antelación de la ordinaria (días)
            </Label>
            <Input
              id="rules-ordinary-notice"
              type="number"
              min={LEGAL_ORDINARY_NOTICE_DAYS}
              max={90}
              step={1}
              value={ordinaryDays}
              onChange={(e) => setOrdinaryDays(e.target.value)}
              aria-invalid={ordinaryError ? true : undefined}
              aria-describedby="rules-ordinary-notice-hint"
              disabled={disabled}
            />
            <p
              id="rules-ordinary-notice-hint"
              className={cn(
                "text-xs",
                ordinaryError ? "text-destructive" : "text-muted-foreground"
              )}
            >
              {ordinaryError ?? ORDINARY_NOTICE_HINT}
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="rules-extraordinary-notice">
              Antelación de la extraordinaria (días)
            </Label>
            <Input
              id="rules-extraordinary-notice"
              type="number"
              min={1}
              max={90}
              step={1}
              value={extraordinaryDays}
              onChange={(e) => setExtraordinaryDays(e.target.value)}
              aria-invalid={extraordinaryError ? true : undefined}
              aria-describedby="rules-extraordinary-notice-hint"
              disabled={disabled}
            />
            <p
              id="rules-extraordinary-notice-hint"
              className={cn(
                "text-xs",
                extraordinaryError
                  ? "text-destructive"
                  : "text-muted-foreground"
              )}
            >
              {extraordinaryError ?? EXTRAORDINARY_NOTICE_HINT}
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox
            id="rules-saturday"
            checked={saturdayCounts}
            onCheckedChange={(checked) => setSaturdayCounts(checked === true)}
            disabled={disabled}
          />
          <div className="flex flex-col gap-1">
            <Label htmlFor="rules-saturday">
              El sábado cuenta como día hábil
            </Label>
            <p className="text-sm text-muted-foreground">
              Para fijar la segunda convocatoria: tercer día hábil, 8:00 p. m.
              (art. 41).
            </p>
          </div>
        </div>
      </Card>

      <Card className="flex flex-col gap-5 p-4 md:p-6">
        <h2 className="text-base font-semibold">Participación</h2>

        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <Checkbox
              id="rules-limit-proxies"
              checked={limitProxies}
              onCheckedChange={(checked) => setLimitProxies(checked === true)}
              disabled={disabled}
            />
            <div className="flex flex-col gap-1">
              <Label htmlFor="rules-limit-proxies">
                Limitar los poderes por asistente
              </Label>
              <p className="text-sm text-muted-foreground">
                La ley no fija un límite; algunos reglamentos sí lo hacen.
              </p>
            </div>
          </div>
          {limitProxies && (
            <div className="flex max-w-xs flex-col gap-2 pl-7">
              <Label htmlFor="rules-max-proxies">
                Máximo de poderes por persona
              </Label>
              <Input
                id="rules-max-proxies"
                type="number"
                min={1}
                max={50}
                step={1}
                value={maxProxies}
                onChange={(e) => setMaxProxies(e.target.value)}
                aria-invalid={proxiesError ? true : undefined}
                disabled={disabled}
              />
              {proxiesError && (
                <p className="text-xs text-destructive">{proxiesError}</p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3">
            <Checkbox
              id="rules-delinquent"
              checked={delinquentCanVote}
              onCheckedChange={(checked) =>
                setDelinquentCanVote(checked === true)
              }
              disabled={disabled}
            />
            <div className="flex flex-col gap-1">
              <Label htmlFor="rules-delinquent">
                Los propietarios en mora pueden votar
              </Label>
              <p className="text-sm text-muted-foreground">
                Recomendado dejarlo activo.
              </p>
            </div>
          </div>
          {!delinquentCanVote && (
            <p
              className={cn(
                "flex items-start gap-2 rounded-lg border",
                "border-amber-500/40 bg-amber-500/10 p-3 text-sm",
                "text-amber-800",
                "dark:text-amber-300"
              )}
              role="note"
            >
              <AlertTriangle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              Restringir el voto a los morosos es jurídicamente discutido y
              puede llevar a la impugnación de decisiones. Valídalo con un
              asesor.
            </p>
          )}
        </div>
      </Card>

      <div
        className={cn(
          "flex flex-col-reverse items-stretch gap-3",
          "sm:flex-row sm:items-center sm:justify-between"
        )}
      >
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <Info className="size-3.5 shrink-0" aria-hidden="true" />
          {canEdit
            ? "Los cambios aplican a las próximas asambleas."
            : "Solo lectura: no tienes permiso para editar el reglamento."}
        </p>
        {canEdit && (
          <Button type="submit" disabled={!payload || !isDirty || loading}>
            {loading ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Save data-icon="inline-start" />
            )}
            Guardar reglamento
          </Button>
        )}
      </div>
    </form>
  )
}
