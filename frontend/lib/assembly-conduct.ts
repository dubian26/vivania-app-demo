import type { AgendaItemModel } from "@/models/agenda-model"
import type {
  AssemblyModel,
  ConductStatus,
} from "@/models/assembly-model"
import { daysUntil } from "./assembly-roadmap"
import { formatAssemblyDate } from "./assembly-schedule"

// F3-08 (D-029): what the moderator can do with the assembly now.

export type ConductActionKey =
  | "OPEN_REGISTRATION"
  | "START"
  | "SUSPEND"
  | "RESUME"
  | "FINISH_NO_QUORUM"
  | "FINISH"

export interface ConductAction {
  key: ConductActionKey
  status: ConductStatus
  label: string
  // Text of the confirmation dialog.
  confirm: string
  // Shown as the main button; the others are secondary.
  primary: boolean
  // Ends the assembly: it cannot be undone.
  destructive: boolean
}

const finishText = (items: AgendaItemModel[]) => {
  const current = items.some((item) => item.status === "IN_PROGRESS")
  const pending = items.filter((item) => item.status === "PENDING").length
  const parts: string[] = []
  if (current) parts.push("Se termina el punto en curso.")
  if (pending === 1) parts.push("1 punto pendiente queda sin tratar.")
  if (pending > 1) {
    parts.push(`${pending} puntos pendientes quedan sin tratar.`)
  }
  parts.push("No se puede deshacer.")
  return parts.join(" ")
}

function registrationText(assembly: AssemblyModel, now: Date) {
  const base =
    "Se abre el registro de asistencia en la mesa de entrada y ya se " +
    "puede iniciar la asamblea."
  if (daysUntil(assembly.scheduledAt, now) === 0) return base
  const day = formatAssemblyDate(assembly.scheduledAt)
  return (
    `Hoy no es el día anunciado (${day}). Ábrelo antes solo para una ` +
    `prueba. ${base}`
  )
}

// F4-05 (art. 41): a failed first call convenes the second one.
function noQuorumText(assembly: AssemblyModel) {
  const end = "No se puede deshacer."
  if (assembly.secondCallOf) {
    return `La asamblea termina sin deliberar. ${end}`
  }
  return (
    "La asamblea termina sin quórum y se convoca la segunda " +
    "convocatoria: tercer día hábil, 8:00 p. m. (art. 41). " +
    end
  )
}

export function conductActions(
  assembly: AssemblyModel,
  items: AgendaItemModel[],
  now: Date
): ConductAction[] {
  switch (assembly.status) {
    case "CONVENED":
      return [
        {
          key: "OPEN_REGISTRATION",
          status: "REGISTRATION",
          label: "Abrir registro",
          confirm: registrationText(assembly, now),
          primary: true,
          destructive: false,
        },
      ]
    case "REGISTRATION":
      return [
        {
          key: "START",
          status: "IN_PROGRESS",
          label: "Iniciar asamblea",
          confirm:
            "Empieza la deliberación: los puntos del orden del día se " +
            "tratan en orden, uno a la vez.",
          primary: true,
          destructive: false,
        },
        {
          key: "FINISH_NO_QUORUM",
          status: "FINISHED",
          label: "Finalizar sin quórum",
          confirm: noQuorumText(assembly),
          primary: false,
          destructive: true,
        },
      ]
    case "IN_PROGRESS":
      return [
        {
          key: "SUSPEND",
          status: "SUSPENDED",
          label: "Suspender",
          confirm:
            "La asamblea queda en pausa. El punto en curso sigue abierto " +
            "y se retoma al reanudar.",
          primary: false,
          destructive: false,
        },
        {
          key: "FINISH",
          status: "FINISHED",
          label: "Finalizar asamblea",
          confirm: finishText(items),
          primary: false,
          destructive: true,
        },
      ]
    case "SUSPENDED":
      return [
        {
          key: "RESUME",
          status: "IN_PROGRESS",
          label: "Reanudar",
          confirm: "La asamblea continúa donde quedó.",
          primary: true,
          destructive: false,
        },
        {
          key: "FINISH",
          status: "FINISHED",
          label: "Finalizar asamblea",
          confirm: finishText(items),
          primary: false,
          destructive: true,
        },
      ]
    default:
      return []
  }
}

export interface AgendaStep {
  // The item being treated, if any.
  current: AgendaItemModel | null
  // The item that starts next (the first pending one).
  next: AgendaItemModel | null
  finished: number
}

// Items are treated in order, one at a time (D-029).
export function agendaStep(items: AgendaItemModel[]): AgendaStep {
  return {
    current: items.find((item) => item.status === "IN_PROGRESS") ?? null,
    next: items.find((item) => item.status === "PENDING") ?? null,
    finished: items.filter((item) => item.status === "FINISHED").length,
  }
}
