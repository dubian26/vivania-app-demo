import type { UserInfoModel } from "@/models/user-info-model"

// Stateless signed tokens (HMAC-SHA256 via Web Crypto). The session lives in
// the cookie itself, so it survives across serverless instances even though
// the data store is in memory. Demo only: not a real JWT implementation.
const SECRET = process.env.MOCK_TOKEN_SECRET ?? "vivania-demo-secret"

export const ACCESS_TOKEN_SECONDS = 15 * 60
export const REFRESH_TOKEN_SECONDS = 2 * 24 * 60 * 60

type TokenType = "access" | "refresh"

interface TokenPayload {
  typ: TokenType
  exp: number
  user: UserInfoModel
}

const encoder = new TextEncoder()
let keyPromise: Promise<CryptoKey> | null = null

const getKey = () =>
  (keyPromise ??= crypto.subtle.importKey(
    "raw",
    encoder.encode(SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  ))

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "")

const fromBase64Url = (value: string) => {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/")
  const binary = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "="))
  return Uint8Array.from(binary, (c) => c.charCodeAt(0))
}

export async function signToken(type: TokenType, user: UserInfoModel) {
  const seconds = type === "access" ? ACCESS_TOKEN_SECONDS : REFRESH_TOKEN_SECONDS
  const payload: TokenPayload = {
    typ: type,
    exp: Math.floor(Date.now() / 1000) + seconds,
    user,
  }
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const signature = await crypto.subtle.sign("HMAC", await getKey(), encoder.encode(body))
  return { token: `${body}.${toBase64Url(new Uint8Array(signature))}`, seconds }
}

/**
 * F2-10 (D-027): personal assembly pass shown as a QR. Its own "typ", so
 * verifyToken never takes it as a session and the reverse.
 */
export async function signAssemblyPass(
  assemblyId: string,
  subject: string,
  expiresAt: Date
) {
  const payload = {
    typ: "assembly-qr",
    asm: assemblyId,
    sub: subject,
    exp: Math.floor(expiresAt.getTime() / 1000),
  }
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)))
  const signature = await crypto.subtle.sign(
    "HMAC",
    await getKey(),
    encoder.encode(body)
  )
  return `${body}.${toBase64Url(new Uint8Array(signature))}`
}

/** F3-01: the pass of a valid assembly QR, or null. */
export async function verifyAssemblyPass(
  token: string
): Promise<{ assemblyId: string; subject: string } | null> {
  const [body, signature] = token.split(".")
  if (!body || !signature) return null
  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await getKey(),
      fromBase64Url(signature),
      encoder.encode(body)
    )
    if (!valid) return null
    const payload = JSON.parse(
      new TextDecoder().decode(fromBase64Url(body))
    ) as { typ?: string; asm?: string; sub?: string; exp?: number }
    if (payload.typ !== "assembly-qr") return null
    if (!payload.exp || payload.exp < Date.now() / 1000) return null
    if (!payload.asm || !payload.sub) return null
    return { assemblyId: payload.asm, subject: payload.sub }
  } catch {
    return null
  }
}

/** Returns the user when the token is valid, unexpired and of the given type. */
export async function verifyToken(
  token: string,
  type: TokenType
): Promise<UserInfoModel | null> {
  const [body, signature] = token.split(".")
  if (!body || !signature) return null

  try {
    const valid = await crypto.subtle.verify(
      "HMAC",
      await getKey(),
      fromBase64Url(signature),
      encoder.encode(body)
    )
    if (!valid) return null

    const payload = JSON.parse(new TextDecoder().decode(fromBase64Url(body))) as TokenPayload
    if (payload.typ !== type || payload.exp < Date.now() / 1000) return null
    return payload.user
  } catch {
    return null
  }
}

/** Decodes (without verifying) the payload of a Google ID token. */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const body = token.split(".")[1]
    return JSON.parse(new TextDecoder().decode(fromBase64Url(body)))
  } catch {
    return null
  }
}
