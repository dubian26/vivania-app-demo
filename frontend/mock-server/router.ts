import * as agenda from "./handlers/agenda"
import * as assemblies from "./handlers/assemblies"
import * as conduct from "./handlers/conduct"
import * as desk from "./handlers/desk"
import * as presence from "./handlers/presence"
import * as voting from "./handlers/voting"
import * as proposals from "./handlers/proposals"
import * as files from "./handlers/assembly-files"
import * as minutes from "./handlers/minutes"
import * as mine from "./handlers/my-assemblies"
import * as convocation from "./handlers/convocation"
import * as auth from "./handlers/auth"
import * as condominiums from "./handlers/condominiums"
import * as permissions from "./handlers/permissions"
import * as roles from "./handlers/roles"
import * as settings from "./handlers/settings"
import * as units from "./handlers/units"
import * as uploads from "./handlers/uploads"
import * as users from "./handlers/users"
import { setRequestUserAgent } from "./audit"
import { Errors, MockError } from "./errors"
import { parseCookies, type MockContext } from "./http"
import { publishLocal } from "./live"
import { hasLiveChanges, takeLiveChanges } from "./live-queue"
import {
  discardLocalChanges,
  isPersistent,
  runExclusive,
  saveToRedis,
  syncFromRedis,
} from "./persistence"

type Handler = (ctx: MockContext) => unknown

interface Route {
  method: string
  pattern: RegExp
  keys: string[]
  handler: Handler
}

const routes: Route[] = []

const define = (method: string, path: string, handler: Handler) => {
  const keys: string[] = []
  const source = path.replace(/:(\w+)/g, (_, key: string) => {
    keys.push(key)
    return "([^/]+)"
  })
  routes.push({ method, pattern: new RegExp(`^${source}/?$`), keys, handler })
}

// Same paths as the NestJS controllers (without the /api proxy prefix).
define("POST", "/auth/login", auth.login)
define("POST", "/auth/google-login", auth.googleLogin)
define("POST", "/auth/logout", auth.logout)
define("POST", "/auth/register", auth.register)
define("GET", "/auth/refresh-token", auth.refreshToken)
define("POST", "/auth/verify-email", auth.verifyEmail)
define("POST", "/auth/resend-otp", auth.resendOtp)
define("PATCH", "/auth/profile", auth.updateProfile)
define("GET", "/auth/condominiums", auth.listMyCondominiums)
define("POST", "/auth/switch-condominium", auth.switchCondominium)
define("GET", "/permissions/me", permissions.listMine)
define("GET", "/permissions", permissions.listAll)
define("GET", "/permissions/role/:roleId", permissions.listByRole)
define("POST", "/permissions/role/:roleId", permissions.saveRolePermissions)
define("POST", "/permissions", permissions.create)
define("PUT", "/permissions/:id", permissions.update)
define("DELETE", "/permissions/:id", permissions.remove)

define("GET", "/settings/theme", settings.getTheme)

define("GET", "/roles", roles.list)
define("GET", "/roles/search", roles.search)
define("POST", "/roles", roles.create)
define("PUT", "/roles", roles.update)
define("DELETE", "/roles/:id", roles.remove)

define("GET", "/users", users.search)
define("POST", "/users", users.create)
define("PATCH", "/users/:id", users.update)

define("GET", "/condominiums/search", condominiums.search)
define("GET", "/condominiums/current/rules", condominiums.getRules)
define("PUT", "/condominiums/current/rules", condominiums.updateRules)
define("POST", "/condominiums", condominiums.create)
define("PUT", "/condominiums", condominiums.update)
define("DELETE", "/condominiums/:id", condominiums.deactivate)
define("GET", "/condominiums/:id/members", condominiums.listMembers)
define("POST", "/condominiums/:id/members", condominiums.addMember)
define(
  "PUT",
  "/condominiums/:id/members/:membershipId",
  condominiums.updateMember
)
define(
  "DELETE",
  "/condominiums/:id/members/:membershipId",
  condominiums.removeMember
)

define("GET", "/units/search", units.search)
define("GET", "/units/summary", units.summary)
define("GET", "/units/mine", units.mine)
define("GET", "/units/coefficients/proposal", units.coefficientProposal)
define("POST", "/units/coefficients/recalculate", units.recalculateCoefficients)
define("POST", "/units/import", units.importUnits)
define("POST", "/units", units.create)
define("PUT", "/units", units.update)
define("DELETE", "/units/:id", units.deactivate)
define("GET", "/units/:id/residents", units.listResidents)
define("POST", "/units/:id/residents", units.addResident)
define("PATCH", "/units/:id/residents/:residentId/end", units.endResident)

define("GET", "/assemblies/search", assemblies.search)
define("GET", "/assemblies/mine", mine.listMine)
define("GET", "/assemblies/:id/mine", mine.getMine)
define(
  "GET",
  "/assemblies/:id/mine/documents/:docId/file",
  mine.downloadMyDocument
)
define("GET", "/assemblies/:id", assemblies.get)
define("POST", "/assemblies", assemblies.create)
define("PUT", "/assemblies", assemblies.update)
define("POST", "/assemblies/:id/convene", assemblies.convene)
define("POST", "/assemblies/:id/transition", conduct.transition)
define("GET", "/assemblies/:id/events", conduct.events)
define("GET", "/assemblies/:id/audit", conduct.audit)
define("GET", "/assemblies/:id/minutes", minutes.minutes)
define("GET", "/assemblies/:id/report", minutes.report)
define("GET", "/assemblies/:id/minutes/review", minutes.review)
define("PUT", "/assemblies/:id/minutes/review", minutes.saveReview)
define("POST", "/assemblies/:id/minutes/submit", minutes.submit)
define("POST", "/assemblies/:id/minutes/signed", minutes.signed)
define("GET", "/assemblies/:id/minutes/signed", minutes.signedFile)
define("GET", "/assemblies/:id/mine/minutes", minutes.myMinutesFile)
define("POST", "/assemblies/:id/mine/minutes/approve", minutes.approveMine)
define("POST", "/assemblies/:id/desk/preview", desk.previewCheckIn)
define("POST", "/assemblies/:id/desk/attendees", desk.register)
define("GET", "/assemblies/:id/desk/attendees", desk.list)
define("GET", "/assemblies/:id/desk/search", desk.search)
define(
  "POST",
  "/assemblies/:id/desk/attendees/:attendeeId/leave",
  desk.leave
)
define(
  "POST",
  "/assemblies/:id/desk/attendees/:attendeeId/return",
  desk.comeBack
)
define(
  "POST",
  "/assemblies/:id/desk/attendees/:attendeeId/release-device",
  desk.releaseDevice
)
define("GET", "/assemblies/:id/quorum", desk.quorum)
define("GET", "/assemblies/:id/verifications", presence.list)
define("POST", "/assemblies/:id/verifications", presence.open)
define(
  "GET",
  "/assemblies/:id/verifications/current/code",
  presence.code
)
define(
  "POST",
  "/assemblies/:id/verifications/:verificationId/close",
  presence.closeNow
)
define("POST", "/attendance/pass", presence.pass)
define("POST", "/attendance/confirm", presence.confirm)
define("POST", "/attendance/leave", presence.leave)
define("POST", "/attendance/vote", presence.vote)
define("GET", "/assemblies/:id/votings", voting.list)
define("GET", "/assemblies/:id/proposals", proposals.list)
define("POST", "/assemblies/:id/proposals", proposals.create)
define(
  "POST",
  "/assemblies/:id/proposals/:proposalId/withdraw",
  proposals.withdraw
)
define("POST", "/assemblies/:id/agenda/:itemId/voting", voting.open)
define(
  "POST",
  "/assemblies/:id/agenda/:itemId/voting/close",
  voting.closeNow
)
define("GET", "/assemblies/:id/roll", convocation.roll)
define("GET", "/assemblies/:id/notices", convocation.notices)
define("POST", "/assemblies/:id/notices/resend", convocation.resend)
define("GET", "/assemblies/:id/agenda", agenda.get)
define("POST", "/assemblies/:id/agenda", agenda.create)
define("PUT", "/assemblies/:id/agenda/order", agenda.reorder)
define("POST", "/assemblies/:id/agenda/usual-items", agenda.addUsualItems)
define(
  "POST",
  "/assemblies/:id/agenda/:itemId/start",
  conduct.startItem
)
define(
  "POST",
  "/assemblies/:id/agenda/:itemId/finish",
  conduct.finishItemEndpoint
)
define("PUT", "/assemblies/:id/agenda/:itemId", agenda.update)
define("DELETE", "/assemblies/:id/agenda/:itemId", agenda.remove)
define("POST", "/uploads", uploads.chunk)
define("GET", "/uploads/status", uploads.status)
define("POST", "/uploads/finalize", uploads.finalize)
define("DELETE", "/uploads", uploads.cancel)

define("GET", "/assemblies/:id/documents", files.listDocuments)
define("POST", "/assemblies/:id/documents", files.addDocument)
define("GET", "/assemblies/:id/documents/:docId/file", files.downloadDocument)
define("DELETE", "/assemblies/:id/documents/:docId", files.deleteDocument)
define("GET", "/assemblies/:id/proxies", files.listProxies)
define("POST", "/assemblies/:id/proxies", files.registerProxy)
define("POST", "/assemblies/:id/proxies/mine", files.grantProxy)
define("DELETE", "/assemblies/:id/proxies/mine", files.revokeProxy)
define("PUT", "/assemblies/:id/proxies/:proxyId/review", files.reviewProxy)
define(
  "GET",
  "/assemblies/:id/proxies/:proxyId/file",
  files.downloadProxyFile
)

const LATENCY_MS = Number(process.env.MOCK_LATENCY_MS ?? 250)

/**
 * Emulates the backend API. Used by the /mock-api route handler (browser
 * requests) and in-process by HttpClient on the server (Server Components),
 * so both sides share the same store and contract.
 *
 * @param pathname Backend path (e.g. "/auth/login"). Defaults to the URL path.
 */
export async function handleMockRequest(
  request: Request,
  pathname?: string
): Promise<Response> {
  const url = new URL(request.url)
  const path = pathname ?? url.pathname
  const method = request.method.toUpperCase()

  if (LATENCY_MS > 0) await new Promise((r) => setTimeout(r, LATENCY_MS))

  const work = () => handleSynced(request, url, path, method)
  return runExclusive(work)
}

const WRITE_METHODS = ["POST", "PUT", "PATCH", "DELETE"]

/** Loads the shared store, runs the route and saves it after a write. */
async function handleSynced(
  request: Request,
  url: URL,
  path: string,
  method: string
): Promise<Response> {
  try {
    await syncFromRedis()
    const response = await handleRoute(request, url, path, method)

    const succeeded = response.status < 400
    if (!succeeded) {
      takeLiveChanges()
      discardLocalChanges()
      return response
    }

    // A read may change the store too (a presence check that expired).
    const isWrite = WRITE_METHODS.includes(method)
    if (isWrite || hasLiveChanges()) await saveToRedis()
    // Without Redis the changes go to the sockets of this instance.
    if (!isPersistent) publishLocal(takeLiveChanges())
    return response
  } catch (error) {
    console.error("[mock-api] persistence", error)
    takeLiveChanges()
    discardLocalChanges()
    return new MockError(
      "No se pudo acceder al almacenamiento del modo demo.",
      "uncontrolled",
      "Mock.StorageUnavailable"
    ).toResponse()
  }
}

async function handleRoute(
  request: Request,
  url: URL,
  path: string,
  method: string
): Promise<Response> {
  const setCookies: string[] = []

  try {
    const route = routes.find(
      (r) => r.method === method && r.pattern.test(path)
    )
    if (!route) throw Errors.notImplemented(method, path)

    setRequestUserAgent(request.headers.get("user-agent"))
    const match = path.match(route.pattern)!
    const params = Object.fromEntries(
      route.keys.map((key, i) => [key, decodeURIComponent(match[i + 1])])
    )

    let bodyCache: unknown
    const ctx: MockContext = {
      request,
      method,
      path,
      params,
      query: url.searchParams,
      cookies: parseCookies(request.headers.get("cookie")),
      setCookies,
      body: async <T>() => {
        if (bodyCache === undefined) {
          const text = await request.text()
          bodyCache = text ? JSON.parse(text) : {}
        }
        return bodyCache as T
      },
    }

    const result = await route.handler(ctx)
    // A file download answers with its own Response.
    const response =
      result instanceof Response
        ? result
        : result === null || result === undefined
          ? new Response(null, { status: 204 })
          : Response.json(result, {
              status: ctx.status ?? (method === "POST" ? 201 : 200),
            })

    for (const cookie of setCookies)
      response.headers.append("set-cookie", cookie)
    return response
  } catch (error) {
    if (error instanceof MockError) return error.toResponse()
    console.error("[mock-api]", error)
    return new MockError(
      "Ha ocurrido un error inesperado en el servidor.",
      "uncontrolled",
      "InternalServerError"
    ).toResponse()
  }
}
