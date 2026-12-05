import type { IdResult } from "@/models/id-result"
import type { UserInfoModel } from "@/models/user-info-model"
import type {
  UserRegisterRequest,
  UserResendOtpRequest,
  UserUpdateProfileRequest,
  UserVerifyRequest,
  UserVerifyResult,
  VerifyPurpose,
} from "@/models/user-model"
import type { AccessibleCondominiumModel } from "@/models/condominium-model"
import {
  listAccessible,
  resolveAccess,
  withDefaultCondominium,
} from "../access"
import { Errors } from "../errors"
import {
  clearAuthCookies,
  currentUser,
  requireUser,
  setAccessTokenCookie,
  setAuthCookies,
  type MockContext,
} from "../http"
import type { MockUser } from "../seed"
import { db, findUserByEmail, permissionsOfRole, toUserInfo } from "../store"
import { decodeJwtPayload, verifyToken } from "../token"
import { rules, validate } from "../validation"

/** Demo mode never sends emails: every OTP is this fixed code. */
export const MOCK_OTP_CODE = "123456"

const RESEND_INTERVAL_SECONDS = 60
const PURPOSES: VerifyPurpose[] = ["REGISTRO", "RECUPERACION", "ALTA_ADMIN"]

const markOtpSent = (email: string, purpose: VerifyPurpose) =>
  db().otpSentAt.set(`${email.toLowerCase()}|${purpose}`, Date.now())

// POST /auth/login
export async function login(ctx: MockContext): Promise<UserInfoModel> {
  const input = validate<{ email: string; password: string }>(
    await ctx.body(),
    {
      email: rules.email(),
      password: rules.password(),
    }
  )

  const user = findUserByEmail(input.email)
  if (!user || user.password !== input.password)
    throw Errors.invalidCredentials()
  if (!user.emailVerified) throw Errors.emailNotVerified()
  // Deactivated by an administrator: no new session.
  if (!user.active) throw Errors.userInactive()

  const userInfo = withDefaultCondominium(toUserInfo(user))
  await setAuthCookies(ctx, userInfo)
  return userInfo
}

// POST /auth/google-login — the Google credential is decoded, not verified.
export async function googleLogin(ctx: MockContext): Promise<UserInfoModel> {
  const { token } = await ctx.body<{ token?: string }>()
  const payload = token ? decodeJwtPayload(token) : null
  const email = typeof payload?.email === "string" ? payload.email : null
  if (!email) throw Errors.googleTokenInvalid()

  let user = findUserByEmail(email)
  // Google proved the email: a pending (invited) account is activated with
  // its memberships. A deactivated account stays inactive.
  if (user && !user.emailVerified) {
    user.emailVerified = true
    user.active = true
    user.updatedAt = new Date().toISOString()
  }
  if (!user) {
    const ts = new Date().toISOString()
    user = {
      id: crypto.randomUUID(),
      email,
      password: crypto.randomUUID(),
      firstName: String(payload?.given_name ?? "Usuario"),
      lastName: String(payload?.family_name ?? "Google"),
      roleId: null,
      active: true,
      emailVerified: true,
      createdAt: ts,
      updatedAt: ts,
    }
    db().users.push(user)
  }

  if (!user.active) throw Errors.userInactive()

  const userInfo = withDefaultCondominium(toUserInfo(user))
  await setAuthCookies(ctx, userInfo)
  return userInfo
}

// POST /auth/logout
export function logout(ctx: MockContext): null {
  clearAuthCookies(ctx)
  return null
}

// GET /auth/refresh-token — like the backend, reads the account again: a
// deactivated user cannot renew the session.
export async function refreshToken(ctx: MockContext): Promise<UserInfoModel> {
  const token = ctx.cookies.get("refreshToken")
  if (!token) throw Errors.missingRefreshToken()

  const decoded = await verifyToken(token, "refresh")
  if (!decoded) throw Errors.invalidToken()

  const userInfo = currentUser(decoded)

  await setAccessTokenCookie(ctx, userInfo)
  return userInfo
}

const PENDING_MESSAGE =
  "Ya existía una cuenta pendiente con este email. Te enviamos un código " +
  "para verificarlo y activarla con tu contraseña. " +
  `(Demo: usa ${MOCK_OTP_CODE})`

// POST /auth/register — no platform role. A pending account (invited or
// never verified) is not changed: only a code is sent, and the password is
// applied by verify-email together with it (as in the backend).
export async function register(ctx: MockContext): Promise<IdResult> {
  const input = validate<UserRegisterRequest>(await ctx.body(), {
    email: rules.email(),
    password: rules.password(),
    firstName: rules.name("nombre"),
    lastName: rules.name("apellido"),
  })

  const existing = findUserByEmail(input.email)
  if (existing?.emailVerified) throw Errors.userAlreadyExists()
  if (existing) {
    markOtpSent(existing.email, "REGISTRO")
    return { id: existing.id, message: PENDING_MESSAGE }
  }

  const ts = new Date().toISOString()
  const user: MockUser = {
    id: crypto.randomUUID(),
    email: input.email.trim().toLowerCase(),
    password: input.password,
    firstName: input.firstName,
    lastName: input.lastName,
    roleId: null,
    active: false,
    emailVerified: false,
    createdAt: ts,
    updatedAt: ts,
  }
  db().users.push(user)
  markOtpSent(user.email, "REGISTRO")

  return {
    id: user.id,
    message:
      "Usuario creado. Por favor verifica tu email con el código OTP " +
      `enviado. (Demo: usa ${MOCK_OTP_CODE})`,
  }
}

// POST /auth/verify-email — implicit login on success.
export async function verifyEmail(ctx: MockContext): Promise<UserVerifyResult> {
  const raw = await ctx.body<Partial<UserVerifyRequest>>()
  const purpose = raw.purpose ?? "REGISTRO"
  const input = validate<UserVerifyRequest>(raw, {
    email: rules.email(),
    code: rules.otp(),
    password: rules.optional(rules.password()),
  })

  if (!PURPOSES.includes(purpose)) throw Errors.invalidCode()
  if (purpose === "ALTA_ADMIN" && input.password === undefined) {
    throw Errors.validation([
      {
        property: "",
        message: "Debes definir una contraseña para activar esta cuenta.",
      },
    ])
  }

  const user = findUserByEmail(input.email)
  if (!user) throw Errors.userNotExists()
  if (purpose !== "RECUPERACION" && user.emailVerified)
    throw Errors.emailAlreadyVerified()
  // Recovery signs in: never for an account deactivated by an admin.
  const deactivated = user.emailVerified && !user.active
  if (purpose === "RECUPERACION" && deactivated) throw Errors.userInactive()
  if (input.code !== MOCK_OTP_CODE) throw Errors.invalidCode()

  // Activation and registration set the password together with the code.
  const setsPassword = purpose !== "RECUPERACION" && input.password
  if (setsPassword) user.password = input.password!
  if (!user.emailVerified) {
    user.emailVerified = true
    user.active = true
  }
  user.updatedAt = new Date().toISOString()

  const userInfo = withDefaultCondominium(toUserInfo(user))
  await setAuthCookies(ctx, userInfo)

  return {
    message:
      purpose === "ALTA_ADMIN"
        ? "Cuenta activada. Tu contraseña ha sido guardada correctamente."
        : purpose === "REGISTRO"
          ? "Email verificado correctamente. Ya puedes iniciar sesión."
          : "Código verificado correctamente.",
    userInfo,
  }
}

// POST /auth/resend-otp — enforces the same 60s cooldown as the backend.
export async function resendOtp(
  ctx: MockContext
): Promise<{ message: string }> {
  const input = validate<UserResendOtpRequest>(await ctx.body(), {
    email: rules.email(),
  })
  const purpose = PURPOSES.includes(input.purpose) ? input.purpose : "REGISTRO"

  const user = findUserByEmail(input.email)
  if (!user) throw Errors.userNotExists()
  if (purpose !== "RECUPERACION" && user.emailVerified)
    throw Errors.emailAlreadyVerified()
  const deactivated = user.emailVerified && !user.active
  if (purpose === "RECUPERACION" && deactivated) throw Errors.userInactive()

  const lastSent = db().otpSentAt.get(`${input.email.toLowerCase()}|${purpose}`)
  if (lastSent) {
    const elapsed = (Date.now() - lastSent) / 1000
    if (elapsed < RESEND_INTERVAL_SECONDS) {
      throw Errors.retryVerySoon(Math.ceil(RESEND_INTERVAL_SECONDS - elapsed))
    }
  }
  markOtpSent(input.email, purpose)

  return {
    message:
      "Se ha enviado un nuevo código a tu correo. " +
      `(Demo: usa ${MOCK_OTP_CODE})`,
  }
}

// PATCH /auth/profile (private)
export async function updateProfile(
  ctx: MockContext
): Promise<IdResult & { userInfo: UserInfoModel }> {
  const current = await requireUser(ctx)
  const input = validate<UserUpdateProfileRequest>(await ctx.body(), {
    firstName: rules.optional(rules.name("nombre")),
    lastName: rules.optional(rules.name("apellido")),
    password: rules.optional(rules.password()),
  })

  // The user may be missing if this instance restarted; the session (token)
  // is still valid, so fall back to updating only the token data.
  const user = db().users.find((u) => u.id === current.id)
  let userInfo: UserInfoModel = {
    ...current,
    firstName: input.firstName ?? current.firstName,
    lastName: input.lastName ?? current.lastName,
  }

  if (user) {
    if (input.firstName !== undefined) user.firstName = input.firstName
    if (input.lastName !== undefined) user.lastName = input.lastName
    if (input.password !== undefined) user.password = input.password
    user.updatedAt = new Date().toISOString()
    userInfo = toUserInfo(user)
  }

  // Keep the active condominium when the cookies are re-issued.
  userInfo = {
    ...userInfo,
    condominiumId: current.condominiumId ?? null,
    condominiumName: current.condominiumName ?? null,
  }
  await setAuthCookies(ctx, userInfo)
  return { id: current.id, message: "Perfil actualizado.", userInfo }
}

// GET /auth/condominiums (private)
export async function listMyCondominiums(
  ctx: MockContext
): Promise<AccessibleCondominiumModel[]> {
  return listAccessible(await requireUser(ctx))
}

// POST /auth/switch-condominium (private) — re-issues the auth cookies.
export async function switchCondominium(
  ctx: MockContext
): Promise<UserInfoModel> {
  const current = await requireUser(ctx)
  const { condominiumId } = await ctx.body<{ condominiumId?: string | null }>()

  const base: UserInfoModel = {
    id: current.id,
    email: current.email,
    firstName: current.firstName,
    lastName: current.lastName,
    roleId: current.roleId,
    roleName: current.roleName,
  }

  let userInfo: UserInfoModel = {
    ...base,
    condominiumId: null,
    condominiumName: null,
  }
  if (condominiumId) {
    const access = resolveAccess(
      current.id,
      condominiumId,
      permissionsOfRole(current.roleId)
    )
    if (!access) throw Errors.condominiumAccessDenied()
    userInfo = {
      ...base,
      condominiumId: access.condominium.id,
      condominiumName: access.condominium.name,
    }
  }

  await setAuthCookies(ctx, userInfo)
  ctx.status = 200
  return userInfo
}
