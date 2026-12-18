import { describe, expect, it } from "vitest"
import {
  freeAttendees,
  minutesFileName,
  reportFileName,
  reviewInput,
  reviewStatusText,
  signersForm,
  signerState,
} from "@/lib/minutes-review"
import type { MinutesReviewModel } from "@/models/minutes-model"

const review = (
  over: Partial<MinutesReviewModel> = {}
): MinutesReviewModel => ({
  assemblyId: "a",
  status: "DRAFT",
  observations: null,
  summaries: {},
  signers: [
    {
      attendeeId: "p",
      role: "PRESIDENT",
      fullName: "Ana",
      hasAccount: true,
      approvedAt: null,
    },
    {
      attendeeId: "c1",
      role: "COMMISSION",
      fullName: "Carlos",
      hasAccount: false,
      approvedAt: null,
    },
  ],
  attendees: [
    { id: "p", fullName: "Ana", hasAccount: true },
    { id: "s", fullName: "Bruno", hasAccount: true },
    { id: "c1", fullName: "Carlos", hasAccount: false },
  ],
  items: [],
  onlineApproval: false,
  submittedAt: null,
  approvedAt: null,
  approvedVia: null,
  pdfHash: null,
  signedFileName: null,
  ...over,
})

describe("revisión del acta", () => {
  it("lee los firmantes del acta por papel", () => {
    expect(signersForm(review())).toEqual({
      presidentId: "p",
      secretaryId: null,
      commissionIds: ["c1"],
    })
  })

  it("ofrece solo asistentes sin otro papel", () => {
    const form = signersForm(review())
    const free = freeAttendees(review(), form).map((a) => a.id)
    expect(free).toEqual(["s"])
    const keep = freeAttendees(review(), form, "p").map((a) => a.id)
    expect(keep).toEqual(["p", "s"])
  })

  it("arma lo que se guarda sin textos vacíos", () => {
    const form = signersForm(review())
    const input = reviewInput(form, { a: "  Resumen ", b: "   " }, "  ")
    expect(input.summaries).toEqual({ a: "Resumen" })
    expect(input.observations).toBeNull()
  })

  it("describe el estado de cada firmante", () => {
    const [president, commission] = review().signers
    expect(signerState(president)).toBe("Pendiente")
    expect(signerState(commission)).toBe("Sin cuenta: firma en papel")
    const approved = { ...president, approvedAt: "2026-12-14T15:00:00Z" }
    expect(signerState(approved)).toMatch(/^Aprobó el 14\/12\/2026/)
  })

  it("resume el estado del acta", () => {
    expect(reviewStatusText(review({ status: "IN_REVIEW" }))).toMatch(
      /sube el acta firmada/
    )
    const approved = review({
      status: "APPROVED",
      approvedVia: "ONLINE",
      approvedAt: "2026-12-14T15:00:00Z",
    })
    expect(reviewStatusText(approved)).toMatch(/^Aprobada en línea/)
  })

  it("nombra el archivo con el día en Colombia", () => {
    expect(minutesFileName("2027-03-21T02:00:00Z")).toBe("Acta 2027-03-20.pdf")
    expect(reportFileName("2027-03-21T02:00:00Z")).toBe(
      "Asamblea 2027-03-20.xlsx"
    )
  })
})
