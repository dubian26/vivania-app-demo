// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest"
import { handleMockRequest } from "@/mock-server/router"
import { CONDO_ALMENDROS_ID } from "@/mock-server/seed"
import { db } from "@/mock-server/store"

/**
 * F2-03/F2-04/F2-05 in demo mode: same contract as the NestJS API (see
 * the agenda tests of backend/test/assemblies.e2e-spec.ts).
 */

const PASSWORD = "Admin*123"
const DEMO_ASSEMBLY = "e0000000-0000-4000-8000-000000000001"
const JOSE = "jose.salazar1@hotmail.com"
const CARLOS = "carlos.ramirez5@gmail.com"
const NATALIA = "natalia.ortiz12@gmail.com"

interface Session {
  cookie: string
}

async function call(
  session: Session | null,
  method: string,
  path: string,
  body?: unknown
) {
  const headers = new Headers({ "content-type": "application/json" })
  if (session) headers.set("cookie", session.cookie)
  const init: RequestInit = { method, headers }
  if (body !== undefined) init.body = JSON.stringify(body)

  const request = new Request(`http://demo.test${path}`, init)
  const response = await handleMockRequest(request, path.split("?")[0])
  const text = await response.text()
  const json = text ? JSON.parse(text) : null
  return { status: response.status, body: json, headers: response.headers }
}

function sessionFrom(headers: Headers, previous?: Session): Session {
  const cookies = headers.getSetCookie()
  const pairs = cookies.map((cookie) => cookie.split(";")[0])
  const access = pairs.find((pair) => pair.startsWith("accessToken="))
  if (!access) return previous ?? { cookie: "" }
  return { cookie: access }
}

async function login(email: string, condominiumId?: string) {
  const response = await call(null, "POST", "/auth/login", {
    email,
    password: PASSWORD,
  })
  expect(response.status).toBe(201)
  const session = sessionFrom(response.headers)
  if (!condominiumId) return session

  const switched = await call(session, "POST", "/auth/switch-condominium", {
    condominiumId,
  })
  expect(switched.status).toBeLessThan(400)
  return sessionFrom(switched.headers, session)
}

const payload = {
  type: "ORDINARY",
  date: "2099-03-15",
  time: "19:00",
  location: "Salón comunal",
}

interface Item {
  id: string
  position: number
  title: string
  vote: { majority: string } | null
  options: string[]
}

describe("Orden del día en el modo demo", () => {
  let jose: Session

  beforeAll(async () => {
    jose = await login(JOSE, CONDO_ALMENDROS_ID)
  })

  const agendaOf = async (id: string) => {
    const response = await call(jose, "GET", `/assemblies/${id}/agenda`)
    expect(response.status).toBe(200)
    return response.body as {
      editable: boolean
      qualifiedMajorityPercent: number
      items: Item[]
    }
  }

  it("trae el orden del día de la asamblea de ejemplo", async () => {
    const agenda = await agendaOf(DEMO_ASSEMBLY)

    expect(agenda.editable).toBe(true)
    expect(agenda.qualifiedMajorityPercent).toBe(70)
    expect(agenda.items[0].title).toBe("Verificación del quórum")
    const reform = agenda.items.find((i) => i.vote?.majority === "QUALIFIED")
    expect(reform?.options).toEqual(["YES", "NO", "ABSTAIN"])
  })

  it("edita el orden del día hasta que la asamblea termina", async () => {
    const created = await call(jose, "POST", "/assemblies", payload)
    const id = created.body.id as string
    const url = `/assemblies/${id}/agenda`

    const varios = await call(jose, "POST", url, { title: "Varios" })
    expect(varios.status).toBe(201)
    const usual = await call(jose, "POST", `${url}/usual-items`)
    expect(usual.body.message).toBe("Se agregaron 4 puntos habituales.")
    const again = await call(jose, "POST", `${url}/usual-items`)
    expect(again.body.code).toBe("Assembly.UsualItemsPresent")

    let agenda = await agendaOf(id)
    expect(agenda.items.map((i) => i.title)).toEqual([
      "Verificación del quórum",
      "Lectura y aprobación del orden del día",
      "Elección de presidente y secretario de la asamblea",
      "Elección de la comisión verificadora del acta",
      "Varios",
    ])

    const ids = agenda.items.map((i) => i.id)
    const bad = await call(jose, "PUT", `${url}/order`, {
      itemIds: ids.slice(1),
    })
    expect(bad.body.code).toBe("Assembly.AgendaOrderMismatch")
    const order = [ids[4], ...ids.slice(0, 4)]
    const reorder = await call(jose, "PUT", `${url}/order`, { itemIds: order })
    expect(reorder.status).toBe(200)
    const removed = await call(jose, "DELETE", `${url}/${ids[0]}`)
    expect(removed.status).toBe(200)
    const voted = await call(jose, "PUT", `${url}/${ids[4]}`, {
      title: "Varios",
      vote: { question: "¿Aprueba lo propuesto?", majority: "QUALIFIED" },
    })
    expect(voted.status).toBe(200)

    agenda = await agendaOf(id)
    expect(agenda.items.map((i) => [i.position, i.title])).toEqual([
      [1, "Varios"],
      [2, "Lectura y aprobación del orden del día"],
      [3, "Elección de presidente y secretario de la asamblea"],
      [4, "Elección de la comisión verificadora del acta"],
    ])
    expect(agenda.items[0].vote?.majority).toBe("QUALIFIED")

    // Convened: still adjustable when the assembly opens.
    await call(jose, "POST", `/assemblies/${id}/convene`)
    expect((await agendaOf(id)).editable).toBe(true)
    const opening = await call(jose, "POST", url, { title: "Otro punto" })
    expect(opening.status).toBe(201)

    const assembly = db().assemblies.find((a) => a.id === id)!
    assembly.status = "FINISHED"
    expect((await agendaOf(id)).editable).toBe(false)
    const late = await call(jose, "POST", url, { title: "Tarde" })
    expect(late.body.code).toBe("Assembly.AgendaLocked")
  })

  it("valida el punto y aísla la copropiedad", async () => {
    const url = `/assemblies/${DEMO_ASSEMBLY}/agenda`
    const invalid = await call(jose, "POST", url, {
      title: "Reforma",
      vote: { question: "", majority: "OTRA" },
    })
    expect(invalid.status).toBe(422)

    const carlos = await login(CARLOS)
    const read = await call(carlos, "GET", url)
    expect(read.body.code).toBe("Assembly.NotExists")
    const natalia = await login(NATALIA, CONDO_ALMENDROS_ID)
    const write = await call(natalia, "POST", url, { title: "Varios" })
    expect(write.body.code).toBe("Auth.NoAutorizado")
  })
})
