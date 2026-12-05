import type { UserInfoModel } from "@/models/user-info-model"
import { Errors } from "./errors"
import { findUserById, toUserInfo } from "./store"
import { signToken, verifyToken } from "./token"

export interface MockContext {
  request: Request
  method: string
  path: string
  params: Record<string, string>
  query: URLSearchParams
  cookies: Map<string, string>
  /** Set-Cookie headers to attach to the response. */
  setCookies: string[]
  /** Overrides the default status (201 for POST, 200 otherwise). */
  status?: number
  body<T>(): Promise<T>
}

export function parseCookies(header: string | null): Map<string, string> {
  const jar = new Map<string, string>()
  for (const part of (header ?? "").split(";")) {
    const separator = part.indexOf("=")
    if (separator === -1) continue
    jar.set(
      part.slice(0, separator).trim(),
      decodeURIComponent(part.slice(separator + 1).trim())
    )
  }
  return jar
}

// Same attributes as backend cookie-helper (httpOnly, sameSite strict, path /).
const cookieAttributes = (maxAge: number) =>
  [
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
    process.env.NODE_ENV === "production" ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ")

export async function setAccessTokenCookie(
  ctx: MockContext,
  user: UserInfoModel
) {
  const { token, seconds } = await signToken("access", user)
  ctx.setCookies.push(`accessToken=${token}; ${cookieAttributes(seconds)}`)
}

export async function setAuthCookies(ctx: MockContext, user: UserInfoModel) {
  await setAccessTokenCookie(ctx, user)
  const { token, seconds } = await signToken("refresh", user)
  ctx.setCookies.push(`refreshToken=${token}; ${cookieAttributes(seconds)}`)
}

export function clearAuthCookies(ctx: MockContext) {
  ctx.setCookies.push(`accessToken=; ${cookieAttributes(0)}`)
  ctx.setCookies.push(`refreshToken=; ${cookieAttributes(0)}`)
}

/**
 * Equivalent of the backend JwtAuthGuard: accepts the accessToken cookie or
 * an "Authorization: Bearer" header.
 */
export async function requireUser(ctx: MockContext): Promise<UserInfoModel> {
  const bearer = ctx.request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "")
  const token = bearer || ctx.cookies.get("accessToken")
  if (!token) throw Errors.tokenNotFound()

  const user = await verifyToken(token, "access")
  if (!user) throw Errors.invalidToken()
  return currentUser(user)
}

/**
 * Mirrors backend CondominiumAccessService.currentUser: the account behind a
 * valid token is read again, so a deactivated or deleted user loses the
 * session right away and the platform role is the current one. The active
 * condominium still comes from the token (validated by resolveContext).
 */
export function currentUser(token: UserInfoModel): UserInfoModel {
  const user = findUserById(token.id)
  if (!user || !user.active) throw Errors.authUserInactive()

  return {
    ...toUserInfo(user),
    condominiumId: token.condominiumId ?? null,
    condominiumName: token.condominiumName ?? null,
  }
}
