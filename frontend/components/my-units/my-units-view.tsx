import { Title } from "@/components/common/title"
import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { formatArea, formatCoefficient } from "@/lib/number-format"
import { cn } from "@/lib/utils"
import { VOTING_BASIS_LABELS } from "@/models/condominium-model"
import {
  RESIDENT_RELATION_LABELS,
  UNIT_TYPE_LABELS,
  type MyUnitModel,
  type MyUnitsModel,
} from "@/models/unit-model"
import {
  Building2,
  DoorOpen,
  MapPin,
  Percent,
  ScrollText,
  UsersRound,
} from "lucide-react"

interface Props {
  data: MyUnitsModel
  firstName?: string
}

const EMPTY_TEXT =
  "Todavía no tienes unidades vinculadas en esta copropiedad. " +
  "Si eres propietario, arrendatario o residente, pide a la " +
  "administración que te vincule a tu unidad."
const WEIGHT_HINT =
  "Suma de los coeficientes de las unidades de las que eres " +
  "propietario. Es el peso de tu voto en las asambleas."
const TENANT_HINT =
  "Como arrendatario o residente no votas en la asamblea, " +
  "salvo que el propietario te otorgue un poder."

const dateFormatter = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
})

const formatDay = (value: string) => dateFormatter.format(new Date(value))

function unitName(unit: MyUnitModel) {
  const type = UNIT_TYPE_LABELS[unit.type]
  const name = `${type} ${unit.number}`
  return unit.tower ? `${name} · ${unit.tower}` : name
}

function UnitCard({ unit }: { unit: MyUnitModel }) {
  const owner = unit.relation === "OWNER"
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-semibold">
          <DoorOpen className="size-4 text-primary" aria-hidden="true" />
          {unitName(unit)}
        </p>
        <Badge variant={owner ? "default" : "secondary"}>
          {RESIDENT_RELATION_LABELS[unit.relation]}
        </Badge>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Coeficiente</dt>
          <dd className="font-medium tabular-nums">
            {formatCoefficient(unit.coefficient)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Área privada</dt>
          <dd className="font-medium tabular-nums">{formatArea(unit.area)}</dd>
        </div>
        {unit.startDate && (
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">Vinculado desde</dt>
            <dd className="font-medium">{formatDay(unit.startDate)}</dd>
          </div>
        )}
      </dl>
      {unit.others.length > 0 && (
        <div className="flex flex-col gap-1">
          <p
            className={cn(
              "flex items-center gap-1.5 text-xs",
              "text-muted-foreground"
            )}
          >
            <UsersRound className="size-3.5" aria-hidden="true" />
            También vinculados
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {unit.others.map((other, index) => (
              <li
                key={`${other.fullName}-${index}`}
                className={cn(
                  "rounded-full bg-muted px-2 py-0.5 text-xs",
                  "text-muted-foreground"
                )}
              >
                <span className="font-medium text-foreground">
                  {other.fullName}
                </span>{" "}
                · {RESIDENT_RELATION_LABELS[other.relation]}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}

function CondominiumCard({ data }: { data: MyUnitsModel }) {
  const { condominium, rules } = data
  const proxies =
    rules.maxProxiesPerPerson === null
      ? "Sin límite"
      : String(rules.maxProxiesPerPerson)
  const delinquent = rules.delinquentCanVote ? "Sí" : "No"
  const contactParts = [condominium.email, condominium.phone]
  const presentParts = contactParts.filter(Boolean)
  const contact = presentParts.join(" · ")
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 font-semibold">
          <Building2 className="size-4 text-primary" aria-hidden="true" />
          {condominium.name}
        </p>
        <p className="text-xs text-muted-foreground">NIT {condominium.taxId}</p>
        <p
          className={cn(
            "flex items-center gap-1.5 text-sm",
            "text-muted-foreground"
          )}
        >
          <MapPin className="size-3.5" aria-hidden="true" />
          {condominium.address}, {condominium.city}
        </p>
        {contact && (
          <p className="text-xs text-muted-foreground">
            Administración: {contact}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1.5 border-t pt-3">
        <p className="flex items-center gap-2 text-sm font-medium">
          <ScrollText className="size-4 text-primary" aria-hidden="true" />
          Reglas de la asamblea
        </p>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="text-xs text-muted-foreground">Quórum</dt>
            <dd className="font-medium">Más del {rules.quorumPercent} %</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">
              Mayoría calificada
            </dt>
            <dd className="font-medium">{rules.qualifiedMajorityPercent} %</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Votación</dt>
            <dd className="font-medium">
              {VOTING_BASIS_LABELS[rules.votingBasis]}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">
              Poderes por persona
            </dt>
            <dd className="font-medium">{proxies}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-xs text-muted-foreground">
              Propietarios en mora votan
            </dt>
            <dd className="font-medium">{delinquent}</dd>
          </div>
        </dl>
      </div>
    </Card>
  )
}

// F1-14: what owners and residents see about themselves: their units in
// the active condominium, their voting weight and the condominium rules.
export function MyUnitsView({ data, firstName }: Props) {
  const owned = data.units.filter((unit) => unit.relation === "OWNER")
  const hasOwned = owned.length > 0
  const hasUnits = data.units.length > 0
  const greeting = firstName ? `${firstName}, estas` : "Estas"

  return (
    <div className="flex w-full max-w-4xl flex-col gap-3">
      <div className="flex flex-col">
        <Title>Mis unidades</Title>
        <p className="text-sm text-muted-foreground">
          {greeting} son tus unidades en {data.condominium.name}.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <Card className="flex min-w-0 flex-col gap-2 p-3 sm:p-4">
            <p
              className={cn(
                "flex items-center gap-2 text-sm",
                "text-muted-foreground"
              )}
            >
              <Percent className="size-4 text-primary" aria-hidden="true" />
              Tu coeficiente como propietario
            </p>
            <p className="text-xl font-semibold tabular-nums sm:text-2xl">
              {formatCoefficient(data.ownedCoefficient)}
            </p>
            <p className="text-xs text-muted-foreground">
              {hasOwned || !hasUnits ? WEIGHT_HINT : TENANT_HINT}
            </p>
          </Card>

          {hasUnits ? (
            <section aria-label="Unidades" className="flex flex-col gap-3">
              {data.units.map((unit) => (
                <UnitCard key={unit.id} unit={unit} />
              ))}
            </section>
          ) : (
            <Card className="p-4 text-sm text-muted-foreground">
              {EMPTY_TEXT}
            </Card>
          )}
        </div>
        <CondominiumCard data={data} />
      </div>
    </div>
  )
}
