import {
  buildAssemblyRoadmap,
  type RoadmapStep,
  type RoadmapTask,
} from "@/lib/assembly-roadmap"

import { cn } from "@/lib/utils"
import type { AgendaItemModel } from "@/models/agenda-model"
import type { AssemblyModel } from "@/models/assembly-model"
import { ArrowRight, Check, CheckCircle2, Circle, Pause } from "lucide-react"

const STATE_LABELS: Record<RoadmapStep["state"], string> = {
  done: "completado",
  current: "paso actual",
  upcoming: "pendiente",
}

interface Props {
  assembly: AssemblyModel
  agendaCount: number
  // F3-08: items with their status, to say what is being treated.
  items?: AgendaItemModel[]
  // Injected by tests; the page uses the request time.
  now?: Date
}

/**
 * Roadmap of the assembly's life cycle: done, current and pending steps,
 * what is happening now and what comes next. Vertical on phones,
 * horizontal from `sm` up.
 */
export function AssemblyRoadmap({
  assembly,
  agendaCount,
  items,
  now,
}: Props) {
  const today = now ?? new Date()
  const roadmap = buildAssemblyRoadmap(assembly, agendaCount, today, items)
  const total = roadmap.steps.length
  const progress = roadmap.finished
    ? "Completada"
    : `Paso ${roadmap.currentNumber} de ${total}`

  return (
    <section
      aria-labelledby="assembly-roadmap-title"
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-border bg-card p-3",
        "sm:p-4"
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="assembly-roadmap-title" className="text-sm font-medium">
          Avance de la asamblea
        </h2>
        <span
          className={cn(
            "rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary"
          )}
        >
          {progress}
        </span>
      </div>

      <ol className="flex flex-col sm:grid sm:grid-cols-5">
        {roadmap.steps.map((step, i) => (
          <StepItem key={step.key} step={step} number={i + 1} total={total} />
        ))}
      </ol>

      <div
        className={cn(
          "flex flex-col gap-2 rounded-lg bg-muted/50 p-3 text-sm",
          roadmap.steps.some((step) => step.paused) &&
            "bg-amber-500/10 text-amber-800 dark:text-amber-300"
        )}
      >
        <p>{roadmap.now}</p>
        {roadmap.tasks.length > 0 && <TaskList tasks={roadmap.tasks} />}
        {roadmap.next && (
          <p className="flex items-start gap-2 text-muted-foreground">
            <ArrowRight
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-primary"
            />
            <span>
              <span className="text-foreground">Siguiente: </span>
              {roadmap.next}
            </span>
          </p>
        )}
      </div>
    </section>
  )
}

interface StepItemProps {
  step: RoadmapStep
  number: number
  total: number
}

function StepItem({ step, number, total }: StepItemProps) {
  const last = number === total
  const current = step.state === "current"
  return (
    <li
      aria-current={current ? "step" : undefined}
      className={cn(
        "relative flex gap-3 pb-4 last:pb-0",
        "sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center"
      )}
    >
      {!last && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-9 bottom-1 left-[15px] w-0.5 rounded-full",
            "sm:top-4 sm:bottom-auto sm:left-[calc(50%+22px)]",
            "sm:right-[calc(-50%+22px)] sm:h-0.5 sm:w-auto",
            step.state === "done" ? "bg-primary" : "bg-border"
          )}
        />
      )}
      <StepMarker step={step} number={number} />
      <div className="flex min-w-0 flex-col pt-1 sm:px-1 sm:pt-0">
        <span
          className={cn(
            "text-sm",
            step.state === "upcoming" && "text-muted-foreground",
            current && "font-medium text-primary",
            step.paused && "text-amber-700 dark:text-amber-400"
          )}
        >
          {step.title}
          {step.paused && " (suspendida)"}
          <span className="sr-only">, {STATE_LABELS[step.state]}</span>
        </span>
        <span className="text-xs text-muted-foreground">
          {step.description}
        </span>
      </div>
    </li>
  )
}

function StepMarker({ step, number }: { step: RoadmapStep; number: number }) {
  const base = cn(
    "relative z-10 flex size-8 shrink-0 items-center justify-center",
    "rounded-full text-sm"
  )
  if (step.state === "done") {
    return (
      <span
        aria-hidden="true"
        className={cn(base, "bg-primary text-primary-foreground")}
      >
        <Check className="size-4" />
      </span>
    )
  }
  if (step.paused) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          base,
          "border-2 border-amber-500 bg-amber-500/10 text-amber-700",
          "ring-4 ring-amber-500/15 dark:text-amber-400"
        )}
      >
        <Pause className="size-4" />
      </span>
    )
  }
  if (step.state === "current") {
    return (
      <span
        aria-hidden="true"
        className={cn(
          base,
          "border-2 border-primary bg-card font-medium text-primary",
          "ring-4 ring-primary/15"
        )}
      >
        {number}
      </span>
    )
  }
  return (
    <span
      aria-hidden="true"
      className={cn(base, "border border-border bg-card text-muted-foreground")}
    >
      {number}
    </span>
  )
}

function TaskList({ tasks }: { tasks: RoadmapTask[] }) {
  return (
    <ul className="flex flex-col gap-1">
      {tasks.map((task) => (
        <li key={task.label} className="flex items-center gap-2">
          {task.done ? (
            <CheckCircle2
              aria-hidden="true"
              className="size-4 shrink-0 text-primary"
            />
          ) : (
            <Circle
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          )}
          <span className={cn(!task.done && "text-muted-foreground")}>
            {task.label}
            <span className="sr-only">
              {task.done ? ", hecho" : ", pendiente"}
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}
