// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import ExcelJS from "exceljs"
import { minutesData } from "@/mock-server/handlers/minutes"
import { quorumAtStart, votingOutcome } from "@/mock-server/minutes"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { putFile } from "@/mock-server/files"
import { db, findUserByEmail } from "@/mock-server/store"
import { createHash } from "node:crypto"

/**
 * F4-01/F4-07 (D-040) in demo mode: same contract as the NestJS API (see
 * backend/test/audit.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const JOSE = "jose.salazar1@hotmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"

async function raw(
  cookie: string,
  method: string,
  path: string,
  body?: object
) {
  const headers = new Headers({ "content-type": "application/json" })
  if (cookie) headers.set("cookie", cookie)
  const init: RequestInit = { method, headers }
  if (body !== undefined) init.body = JSON.stringify(body)
  const request = new Request(`http://demo.test${path}`, init)
  return handleMockRequest(request, path)
}

async function call(
  cookie: string,
  method: string,
  path: string,
  body?: object
) {
  const response = await raw(cookie, method, path, body)
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

const accessOf = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .find((pair) => pair.startsWith("accessToken=")) ?? ""

async function login(email: string) {
  const logged = await raw("", "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  const switched = await raw(
    accessOf(logged),
    "POST",
    "/auth/switch-condominium",
    {
      condominiumId: CONDO_ALMENDROS_ID,
    }
  )
  return accessOf(switched)
}

describe("Acta en el modo demo", () => {
  let jose: string
  let natalia: string
  let id: string

  beforeAll(async () => {
    jose = await login(JOSE)
    natalia = await login(NATALIA)
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-09-15",
      time: "19:00",
      location: "Salón comunal",
    })
    id = created.body.id
  })

  it("genera el PDF solo cuando la asamblea terminó", async () => {
    const base = `/assemblies/${id}`
    const item = await call(jose, "POST", `${base}/agenda`, {
      title: "Presupuesto",
      vote: { question: "¿Aprueba el presupuesto?", majority: "SIMPLE" },
    })
    await call(jose, "POST", `${base}/convene`)
    await call(jose, "POST", `${base}/transition`, { status: "REGISTRATION" })
    const token = (await call(natalia, "GET", `${base}/mine`)).body.qr.token
    const roll = (await call(jose, "GET", `${base}/roll`)).body
    const owners = new Set<string>(
      roll.units.flatMap((unit: { owners: { userId: string }[] }) =>
        unit.owners.map((owner) => owner.userId)
      )
    )
    for (const userId of owners) {
      await call(jose, "POST", `${base}/desk/attendees`, {
        subject: `user:${userId}`,
      })
    }
    const phone = { token, deviceKey: "telefono-de-natalia-02" }
    await call("", "POST", "/attendance/pass", phone)
    await call(jose, "POST", `${base}/transition`, { status: "IN_PROGRESS" })
    const agenda = `${base}/agenda/${item.body.id}`
    await call(jose, "POST", `${agenda}/start`)
    const votingId = (await call(jose, "POST", `${agenda}/voting`)).body.id
    const code = (await call(jose, "GET", `${base}/verifications/current/code`))
      .body.code
    await call("", "POST", "/attendance/confirm", { ...phone, code })
    await call("", "POST", "/attendance/vote", {
      ...phone,
      votingId,
      choice: "YES",
    })
    await call(jose, "POST", `${agenda}/voting/close`)

    const early = await call(jose, "GET", `${base}/minutes`)
    expect(early.body.code).toBe("Assembly.NotFinished")
    const earlyReport = await call(jose, "GET", `${base}/report`)
    expect(earlyReport.body.code).toBe("Assembly.NotFinished")

    await call(jose, "POST", `${agenda}/finish`)
    await call(jose, "POST", `${base}/transition`, { status: "FINISHED" })
    const response = await raw(natalia, "GET", `${base}/minutes`)
    expect(response.status).toBe(200)
    expect(response.headers.get("content-type")).toBe("application/pdf")
    expect(response.headers.get("content-disposition")).toMatch(/Acta/)
    const pdf = new Uint8Array(await response.arrayBuffer())
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe("%PDF-")

    // F4-06 (D-042): the same assembly as an Excel workbook.
    const report = await raw(natalia, "GET", `${base}/report`)
    expect(report.status).toBe(200)
    expect(report.headers.get("content-disposition")).toMatch(/\.xlsx/)
    const book = new ExcelJS.Workbook()
    await book.xlsx.load(await report.arrayBuffer())
    const votings = book.getWorksheet("Votaciones")!
    const outcome = votingOutcome(minutesData(id).agenda[0].votings[0])
    expect(votings.getRow(2).getCell(14).value).toBe(outcome)
    const attendance = book.getWorksheet("Asistencia")!
    expect(attendance.rowCount).toBeGreaterThan(owners.size)

    const data = minutesData(id)
    expect(data.attendees).toHaveLength(owners.size)
    expect(quorumAtStart(data)?.reached).toBe(true)
    const voting = data.agenda[0].votings[0]
    expect(voting.voters).toBe(1)
    // Only Natalia confirmed: the others were absent when it closed.
    expect(votingOutcome(voting)).toBe("Sin quórum: sin efecto")
    expect(data.seal.intact).toBe(true)
    expect(data.seal.lastHash).toMatch(/^[0-9a-f]{64}$/)
  })
})

const ADRIANA = "adriana.romero2@outlook.com"

describe("Revisión y aprobación del acta en el modo demo", () => {
  let jose: string
  let natalia: string
  let adriana: string

  // A finished assembly with all the owners of the roll registered.
  async function finishedAssembly() {
    const created = await call(jose, "POST", "/assemblies", {
      type: "ORDINARY",
      date: "2099-10-15",
      time: "19:00",
      location: "Salón comunal",
    })
    const base = `/assemblies/${created.body.id}`
    const item = await call(jose, "POST", `${base}/agenda`, {
      title: "Informe de gestión",
    })
    await call(jose, "POST", `${base}/convene`)
    await call(jose, "POST", `${base}/transition`, { status: "REGISTRATION" })
    const roll = (await call(jose, "GET", `${base}/roll`)).body
    const owners = new Set<string>(
      roll.units.flatMap((unit: { owners: { userId: string }[] }) =>
        unit.owners.map((owner) => owner.userId)
      )
    )
    for (const userId of owners) {
      await call(jose, "POST", `${base}/desk/attendees`, {
        subject: `user:${userId}`,
      })
    }
    await call(jose, "POST", `${base}/transition`, { status: "IN_PROGRESS" })
    await call(jose, "POST", `${base}/agenda/${item.body.id}/start`)
    await call(jose, "POST", `${base}/agenda/${item.body.id}/finish`)
    await call(jose, "POST", `${base}/transition`, { status: "FINISHED" })
    const review = (await call(jose, "GET", `${base}/minutes/review`)).body
    const attendee = (name: string) =>
      review.attendees.find((a: { fullName: string }) => a.fullName === name)
        .id as string
    return {
      base,
      itemId: item.body.id as string,
      natalia: attendee("Natalia Ortiz"),
      adriana: attendee("Adriana Romero"),
    }
  }

  beforeAll(async () => {
    jose = await login(JOSE)
    natalia = await login(NATALIA)
    adriana = await login(ADRIANA)
  })

  it("aprueba en línea y publica el acta congelada", async () => {
    const { base, itemId, ...ids } = await finishedAssembly()
    const repeated = await call(jose, "PUT", `${base}/minutes/review`, {
      presidentId: ids.natalia,
      secretaryId: ids.natalia,
      commissionIds: [],
      summaries: {},
      observations: null,
    })
    expect(repeated.body.code).toBe("Minutes.SignerRepeated")
    const saved = await call(jose, "PUT", `${base}/minutes/review`, {
      presidentId: ids.natalia,
      secretaryId: ids.adriana,
      commissionIds: [],
      summaries: { [itemId]: "La administradora presentó el informe." },
      observations: "Sin observaciones.",
    })
    expect(saved.body.message).toBe("Acta guardada.")
    const hidden = await call(natalia, "GET", `${base}/mine/minutes`)
    expect(hidden.body.code).toBe("Minutes.NotPublished")

    const sent = await call(jose, "POST", `${base}/minutes/submit`)
    expect(sent.body.message).toBe("Acta enviada a los firmantes.")
    const mine = (await call(natalia, "GET", `${base}/mine`)).body
    expect(mine.minutes).toMatchObject({ inReview: true, role: "PRESIDENT" })
    const draft = await raw(natalia, "GET", `${base}/mine/minutes`)
    expect(draft.status).toBe(200)

    const first = await call(natalia, "POST", `${base}/mine/minutes/approve`)
    expect(first.body.message).toBe("Aprobaste el acta.")
    const again = await call(natalia, "POST", `${base}/mine/minutes/approve`)
    expect(again.body.code).toBe("Minutes.AlreadyApproved")
    const last = await call(adriana, "POST", `${base}/mine/minutes/approve`)
    expect(last.body.message).toMatch(/publicada/)

    const review = (await call(jose, "GET", `${base}/minutes/review`)).body
    expect(review).toMatchObject({ status: "APPROVED", approvedVia: "ONLINE" })
    const frozen = await raw(natalia, "GET", `${base}/mine/minutes`)
    const bytes = new Uint8Array(await frozen.arrayBuffer())
    const hash = createHash("sha256").update(bytes).digest("hex")
    expect(hash).toBe(review.pdfHash)
    const locked = await call(jose, "PUT", `${base}/minutes/review`, {
      presidentId: ids.natalia,
      secretaryId: ids.adriana,
      commissionIds: [],
      summaries: {},
      observations: null,
    })
    expect(locked.body.code).toBe("Minutes.Approved")
    const audit = (await call(jose, "GET", `${base}/audit`)).body
    expect(audit.intact).toBe(true)
    expect(audit.entries.map((e: { kind: string }) => e.kind)).toEqual(
      expect.arrayContaining(["MINUTES_SUBMITTED", "MINUTES_APPROVED"])
    )
  })

  it("aprueba con el acta firmada en papel", async () => {
    const { base, ...ids } = await finishedAssembly()
    await call(jose, "PUT", `${base}/minutes/review`, {
      presidentId: ids.natalia,
      secretaryId: ids.adriana,
      commissionIds: [],
      summaries: {},
      observations: null,
    })
    await call(jose, "POST", `${base}/minutes/submit`)
    // A completed FileUpload of José with the scan.
    const key = crypto.randomUUID()
    await putFile(`uploads/${key}`, {
      data: new TextEncoder().encode("%PDF-1.4 firmada"),
      contentType: "application/pdf",
    })
    const now = new Date().toISOString()
    db().uploads.push({
      id: key,
      condominiumId: CONDO_ALMENDROS_ID,
      userId: findUserByEmail(JOSE)!.id,
      fileName: "acta-firmada.pdf",
      size: 16,
      receivedBytes: 16,
      parts: [0],
      status: "COMPLETED",
      contentType: "application/pdf",
      storageKey: `uploads/${key}`,
      createdAt: now,
      updatedAt: now,
    })
    const approved = await call(jose, "POST", `${base}/minutes/signed`, {
      uploadKey: key,
    })
    expect(approved.body.message).toBe("Acta aprobada y publicada.")
    const review = (await call(jose, "GET", `${base}/minutes/review`)).body
    expect(review).toMatchObject({
      status: "APPROVED",
      approvedVia: "SIGNED",
      signedFileName: "acta-firmada.pdf",
    })
    const scan = await raw(jose, "GET", `${base}/minutes/signed`)
    expect(scan.status).toBe(200)
  })
})
