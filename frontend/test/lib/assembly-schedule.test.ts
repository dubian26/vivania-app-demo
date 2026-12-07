import { describe, expect, it } from "vitest"
import {
  formatAssemblyTime,
  isFutureSchedule,
  toScheduledAt,
  toScheduleInputs,
} from "@/lib/assembly-schedule"

describe("horario de la asamblea (hora de Colombia)", () => {
  it("lee la fecha y la hora en UTC-5", () => {
    const instant = toScheduledAt("2027-03-20", "19:30")

    expect(instant.toISOString()).toBe("2027-03-21T00:30:00.000Z")
  })

  it("vuelve a los campos del formulario sin cambiar de día", () => {
    const inputs = toScheduleInputs("2027-03-21T00:30:00.000Z")

    expect(inputs).toEqual({ date: "2027-03-20", time: "19:30" })
  })

  it("muestra la hora en Colombia", () => {
    const text = formatAssemblyTime("2027-03-20T14:00:00.000Z")

    expect(text).toMatch(/^9:00/)
  })

  it("solo acepta fechas futuras", () => {
    const now = new Date("2027-03-20T14:00:00.000Z")

    expect(isFutureSchedule("2027-03-20", "09:00", now)).toBe(false)
    expect(isFutureSchedule("2027-03-20", "09:01", now)).toBe(true)
    expect(isFutureSchedule("", "09:01", now)).toBe(false)
  })
})
