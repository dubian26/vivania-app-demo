import { agendaStep, conductActions } from "@/lib/assembly-conduct"
import { buildAssemblyRoadmap } from "@/lib/assembly-roadmap"
import type { AgendaItemModel, AgendaItemStatus } from "@/models/agenda-model"
import type { AssemblyModel, AssemblyStatus } from "@/models/assembly-model"
import { describe, expect, it } from "vitest"

// 20 Dec 2026, 6:00 p. m. in Colombia: the day of the assembly.
const SAME_DAY = new Date("2026-12-20T23:00:00Z")
const EARLIER = new Date("2026-12-10T14:00:00Z")

const assembly = (
  status: AssemblyStatus,
  startedAt: string | null = null
): AssemblyModel => ({
  id: "a1",
  condominiumId: "c1",
  type: "ORDINARY",
  modality: "IN_PERSON",
  scheduledAt: "2026-12-21T00:00:00Z",
  location: "Salón social",
  status,
  convenedAt: "2026-12-05T15:00:00Z",
  startedAt,
  finishedAt: null,
  agendaLockedAt: null,
  createdAt: "2026-12-01T15:00:00Z",
  updatedAt: "2026-12-01T15:00:00Z",
})

const item = (
  position: number,
  status: AgendaItemStatus = "PENDING"
): AgendaItemModel => ({
  id: `i${position}`,
  position,
  title: `Punto ${position}`,
  description: null,
  vote: null,
  options: [],
  status,
  startedAt: null,
  finishedAt: null,
})

const keys = (status: AssemblyStatus, items: AgendaItemModel[] = []) =>
  conductActions(assembly(status), items, SAME_DAY).map((a) => a.key)

describe("acciones del moderador (F3-08)", () => {
  it("ofrece la acción de cada estado", () => {
    expect(keys("DRAFT")).toEqual([])
    expect(keys("CONVENED")).toEqual(["OPEN_REGISTRATION"])
    expect(keys("REGISTRATION")).toEqual(["START", "FINISH_NO_QUORUM"])
    expect(keys("IN_PROGRESS")).toEqual(["SUSPEND", "FINISH"])
    expect(keys("SUSPENDED")).toEqual(["RESUME", "FINISH"])
    expect(keys("FINISHED")).toEqual([])
  })

  it("advierte si el registro se abre antes del día anunciado", () => {
    const [today] = conductActions(assembly("CONVENED"), [], SAME_DAY)
    const [early] = conductActions(assembly("CONVENED"), [], EARLIER)
    expect(today.confirm).not.toContain("Hoy no es el día")
    expect(early.confirm).toContain("Hoy no es el día anunciado")
  })

  it("al finalizar cuenta los puntos sin tratar", () => {
    const items = [item(1, "FINISHED"), item(2, "IN_PROGRESS"), item(3)]
    const finish = conductActions(assembly("IN_PROGRESS"), items, SAME_DAY)
      .find((a) => a.key === "FINISH")
    expect(finish?.destructive).toBe(true)
    expect(finish?.confirm).toBe(
      "Se termina el punto en curso. 1 punto pendiente queda sin tratar. " +
        "No se puede deshacer."
    )
  })

  it("el siguiente punto es el primero pendiente", () => {
    const step = agendaStep([item(1, "FINISHED"), item(2), item(3)])
    expect(step.current).toBeNull()
    expect(step.next?.position).toBe(2)
    expect(step.finished).toBe(1)
  })
})

describe("roadmap durante la asamblea", () => {
  it("dice qué punto se está tratando", () => {
    const items = [item(1, "FINISHED"), item(2, "IN_PROGRESS")]
    const roadmap = buildAssemblyRoadmap(
      assembly("IN_PROGRESS", "2026-12-21T00:10:00Z"),
      2,
      SAME_DAY,
      items
    )
    expect(roadmap.now).toBe("En curso: punto 2, «Punto 2».")
  })

  it("propone finalizar cuando no quedan puntos", () => {
    const items = [item(1, "FINISHED"), item(2, "FINISHED")]
    const roadmap = buildAssemblyRoadmap(
      assembly("IN_PROGRESS", "2026-12-21T00:10:00Z"),
      2,
      SAME_DAY,
      items
    )
    expect(roadmap.next).toContain("puede finalizar")
  })

  it("una asamblea que no inició finalizó sin quórum", () => {
    const roadmap = buildAssemblyRoadmap(assembly("FINISHED"), 2, SAME_DAY)
    expect(roadmap.now).toBe("La asamblea finalizó sin quórum.")
  })
})
