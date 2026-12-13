import { buildAssemblyRoadmap, daysUntil } from "@/lib/assembly-roadmap"
import type { AssemblyModel, AssemblyStatus } from "@/models/assembly-model"
import { describe, expect, it } from "vitest"

// 10 Dec 2026, 9:00 a. m. in Colombia.
const NOW = new Date("2026-12-10T14:00:00Z")

const assembly = (status: AssemblyStatus): AssemblyModel => ({
  id: "a1",
  condominiumId: "c1",
  type: "ORDINARY",
  modality: "IN_PERSON",
  // 20 Dec 2026, 7:00 p. m. in Colombia (already the 21st in UTC).
  scheduledAt: "2026-12-21T00:00:00Z",
  location: "Salón social",
  status,
  convenedAt: status === "DRAFT" ? null : "2026-12-05T15:00:00Z",
  startedAt: null,
  finishedAt: null,
  agendaLockedAt: null,
  createdAt: "2026-12-01T15:00:00Z",
  updatedAt: "2026-12-01T15:00:00Z",
})

const states = (status: AssemblyStatus) => {
  const roadmap = buildAssemblyRoadmap(assembly(status), 3, NOW)
  return roadmap.steps.map((step) => step.state)
}

describe("roadmap de la asamblea", () => {
  it("un borrador está en preparación con su lista", () => {
    const roadmap = buildAssemblyRoadmap(assembly("DRAFT"), 0, NOW)
    expect(states("DRAFT")).toEqual([
      "current",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ])
    expect(roadmap.currentNumber).toBe(1)
    expect(roadmap.tasks.map((task) => task.done)).toEqual([true, false, false])
    expect(roadmap.next).toMatch(/Agrega los puntos/)
  })

  it("cuenta los puntos del orden del día", () => {
    const roadmap = buildAssemblyRoadmap(assembly("DRAFT"), 1, NOW)
    expect(roadmap.tasks[1]).toEqual({
      label: "Orden del día con 1 punto",
      done: true,
    })
    expect(roadmap.next).toMatch(/convoca la asamblea/)
  })

  it("al convocar completa la preparación y cuenta los días", () => {
    const roadmap = buildAssemblyRoadmap(assembly("CONVENED"), 3, NOW)
    expect(states("CONVENED").slice(0, 2)).toEqual(["done", "current"])
    expect(roadmap.currentNumber).toBe(2)
    expect(roadmap.tasks).toEqual([])
    expect(roadmap.now).toBe(
      "Convocada el 5 de diciembre. Faltan 10 días para la asamblea."
    )
  })

  it("pausa la deliberación si está suspendida", () => {
    const roadmap = buildAssemblyRoadmap(assembly("SUSPENDED"), 3, NOW)
    expect(states("SUSPENDED")).toEqual([
      "done",
      "done",
      "done",
      "current",
      "upcoming",
    ])
    expect(roadmap.steps[3].paused).toBe(true)
    expect(states("IN_PROGRESS")[3]).toBe("current")
  })

  it("al finalizar completa todos los pasos", () => {
    const roadmap = buildAssemblyRoadmap(assembly("FINISHED"), 3, NOW)
    expect(new Set(states("FINISHED"))).toEqual(new Set(["done"]))
    expect(roadmap.finished).toBe(true)
    expect(roadmap.next).toBe("")
  })
})

describe("daysUntil", () => {
  it("cuenta días calendario en hora de Colombia", () => {
    expect(daysUntil("2026-12-11T04:00:00Z", NOW)).toBe(0)
    expect(daysUntil("2026-12-11T05:00:00Z", NOW)).toBe(1)
  })
})
