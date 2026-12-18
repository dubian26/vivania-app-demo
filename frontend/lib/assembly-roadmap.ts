import type { AgendaItemModel } from "@/models/agenda-model"
import type { AssemblyModel, AssemblyStatus } from "@/models/assembly-model"
import { COLOMBIA_TIME_ZONE } from "./assembly-schedule"

export type RoadmapStepKey =
  "PREPARATION" | "CONVOCATION" | "REGISTRATION" | "DELIBERATION" | "CLOSING"

export type RoadmapStepState = "done" | "current" | "upcoming"

export interface RoadmapStep {
  key: RoadmapStepKey
  title: string
  description: string
  state: RoadmapStepState
  // The current step is on hold (suspended assembly).
  paused: boolean
}

export interface RoadmapTask {
  label: string
  done: boolean
}

export interface AssemblyRoadmap {
  steps: RoadmapStep[]
  // 1-based position of the current step; equals the count when finished.
  currentNumber: number
  finished: boolean
  // What is happening now and what comes next, in plain words.
  now: string
  next: string
  // Preparation checklist, only while the assembly is a draft.
  tasks: RoadmapTask[]
}

const STEPS: Omit<RoadmapStep, "state" | "paused">[] = [
  {
    key: "PREPARATION",
    title: "Preparación",
    description: "Fecha, lugar y orden del día",
  },
  {
    key: "CONVOCATION",
    title: "Convocatoria",
    description: "Aviso a los propietarios",
  },
  {
    key: "REGISTRATION",
    title: "Registro",
    description: "Asistencia y quórum",
  },
  {
    key: "DELIBERATION",
    title: "Deliberación",
    description: "Puntos y votaciones",
  },
  {
    key: "CLOSING",
    title: "Cierre",
    description: "Fin de la asamblea",
  },
]

// Index of the step each status is in; FINISHED completes every step.
const STEP_INDEX: Record<AssemblyStatus, number> = {
  DRAFT: 0,
  CONVENED: 1,
  REGISTRATION: 2,
  IN_PROGRESS: 3,
  SUSPENDED: 3,
  FINISHED: STEPS.length,
}

const dayKey = (instant: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: COLOMBIA_TIME_ZONE }).format(
    instant
  )

// Calendar days (Colombia) from `now` to the assembly date.
export function daysUntil(scheduledAt: string, now: Date) {
  const scheduled = new Date(scheduledAt)
  const from = Date.parse(dayKey(now))
  const to = Date.parse(dayKey(scheduled))
  return Math.round((to - from) / 86_400_000)
}

// "5 de marzo" in Colombia time.
const shortDate = (instant: string) =>
  new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "long",
    timeZone: COLOMBIA_TIME_ZONE,
  }).format(new Date(instant))

function countdown(scheduledAt: string, now: Date) {
  const days = daysUntil(scheduledAt, now)
  if (days > 1) return `Faltan ${days} días para la asamblea.`
  if (days === 1) return "La asamblea es mañana."
  if (days === 0) return "La asamblea es hoy."
  return "La fecha de la asamblea ya llegó."
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`

const DRAFT_NOW = "La asamblea está en preparación. Aún puedes cambiar todo."
const DRAFT_NEXT_EMPTY =
  "Agrega los puntos del orden del día y luego convoca la asamblea " +
  "con el botón Convocar, junto al título."
const DRAFT_NEXT_READY =
  "Cuando el orden del día esté listo, convoca la asamblea con el " +
  "botón Convocar, junto al título. Después no podrás cambiar la " +
  "fecha, la hora ni el lugar."
const CONVENED_NEXT =
  "El día de la asamblea, el moderador abre el registro de asistencia " +
  "desde «Conducir»."
const REGISTRATION_NOW =
  "Se está registrando la asistencia de los propietarios."
const REGISTRATION_NEXT =
  "Con quórum (más del 50 % de los coeficientes) el moderador inicia " +
  "la asamblea. Si no se alcanza, se finaliza sin quórum y queda " +
  "convocada la segunda convocatoria (art. 41)."
const SECOND_CALL_NEXT =
  "Con dos o más propietarios presentes o representados el moderador " +
  "inicia la asamblea (art. 41)."
const IN_PROGRESS_NEXT =
  "Desarrolla los puntos del orden del día y sus votaciones; al " +
  "terminar, se cierra la asamblea."
const ALL_TREATED_NEXT =
  "Ya se trataron todos los puntos: el moderador puede finalizar la " +
  "asamblea."
const FINISHED_NOW = "La asamblea terminó. Todos los pasos están completos."
const NO_QUORUM_NOW = "La asamblea finalizó sin quórum."

// F3-08: what the assembly is treating now (D-029).
function inProgressTexts(
  items: AgendaItemModel[]
): Pick<AssemblyRoadmap, "now" | "next"> {
  const current = items.find((item) => item.status === "IN_PROGRESS")
  const finished = items.filter((item) => item.status === "FINISHED")
  const pending = items.some((item) => item.status === "PENDING")
  let now = "La asamblea está en curso."
  if (current) {
    now = `En curso: punto ${current.position}, «${current.title}».`
  } else if (finished.length > 0) {
    const done = `${finished.length} de ${items.length}`
    now = `La asamblea está en curso: ${done} puntos terminados.`
  }
  const next = pending || current ? IN_PROGRESS_NEXT : ALL_TREATED_NEXT
  return { now, next: items.length === 0 ? IN_PROGRESS_NEXT : next }
}

function texts(
  assembly: AssemblyModel,
  agendaCount: number,
  today: Date,
  items: AgendaItemModel[]
): Pick<AssemblyRoadmap, "now" | "next"> {
  switch (assembly.status) {
    case "DRAFT": {
      const empty = agendaCount === 0
      const next = empty ? DRAFT_NEXT_EMPTY : DRAFT_NEXT_READY
      return { now: DRAFT_NOW, next }
    }
    case "CONVENED": {
      const convened = assembly.convenedAt
        ? `Convocada el ${shortDate(assembly.convenedAt)}. `
        : "Convocada. "
      const now = convened + countdown(assembly.scheduledAt, today)
      return { now, next: CONVENED_NEXT }
    }
    case "REGISTRATION":
      return {
        now: REGISTRATION_NOW,
        next: assembly.secondCallOf ? SECOND_CALL_NEXT : REGISTRATION_NEXT,
      }
    case "IN_PROGRESS":
      return inProgressTexts(items)
    case "SUSPENDED":
      return {
        now: "La asamblea está suspendida.",
        next: "Puede reanudarse o darse por finalizada.",
      }
    case "FINISHED": {
      const now = assembly.startedAt ? FINISHED_NOW : NO_QUORUM_NOW
      return { now, next: "" }
    }
  }
}

function stepState(position: number, current: number): RoadmapStepState {
  if (position < current) return "done"
  if (position === current) return "current"
  return "upcoming"
}

function agendaTask(agendaCount: number): RoadmapTask {
  if (agendaCount === 0) {
    return { label: "Orden del día sin puntos", done: false }
  }
  const points = plural(agendaCount, "punto", "puntos")
  return { label: `Orden del día con ${points}`, done: true }
}

/**
 * Roadmap of an assembly's life cycle (D-022) for the detail page: which
 * steps are done, which one is current and which are still ahead.
 */
export function buildAssemblyRoadmap(
  assembly: AssemblyModel,
  agendaCount: number,
  now: Date,
  // F3-08: the agenda with the status of each item, when known.
  items: AgendaItemModel[] = []
): AssemblyRoadmap {
  const index = STEP_INDEX[assembly.status]
  const steps = STEPS.map((step, i) => ({
    ...step,
    state: stepState(i, index),
    paused: i === index && assembly.status === "SUSPENDED",
  }))
  const tasks =
    assembly.status === "DRAFT"
      ? [
          { label: "Fecha, hora y lugar definidos", done: true },
          agendaTask(agendaCount),
          { label: "Convocar a los propietarios", done: false },
        ]
      : []
  const finished = assembly.status === "FINISHED"
  return {
    steps,
    currentNumber: Math.min(index + 1, STEPS.length),
    finished,
    tasks,
    ...texts(assembly, agendaCount, now, items),
  }
}
