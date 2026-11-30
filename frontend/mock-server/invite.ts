import { Errors } from "./errors"
import { ROLE_CLIENT_ID, type MockUser } from "./seed"
import { db, findRoleByName, findUserByEmail } from "./store"
import { normalizeText } from "./text"

/**
 * Mirrors backend UserInvitationService: finds the user by email or creates
 * an inactive account (Cliente role) pending activation with the demo OTP.
 */
export function findOrInvite(person: {
  email: string
  firstName?: string
  lastName?: string
}): { user: MockUser; invited: boolean } {
  const email = normalizeText(person.email)
  const existing = findUserByEmail(email)
  if (existing) return { user: existing, invited: false }

  const firstName = person.firstName?.trim()
  const lastName = person.lastName?.trim()
  if (!firstName || !lastName) throw Errors.namesRequiredToInvite()

  const ts = new Date().toISOString()
  const user: MockUser = {
    id: crypto.randomUUID(),
    email,
    password: crypto.randomUUID(),
    firstName,
    lastName,
    roleId: findRoleByName("Cliente")?.id ?? ROLE_CLIENT_ID,
    active: false,
    emailVerified: false,
    createdAt: ts,
    updatedAt: ts,
  }
  db().users.push(user)
  db().otpSentAt.set(`${email}|ALTA_ADMIN`, Date.now())
  return { user, invited: true }
}

export function invitationMessage(subject: string, invited: boolean) {
  if (!invited) return `${subject} con éxito.`

  return (
    `${subject}. Se envió una invitación para activar su cuenta. ` +
    "(Demo: código 123456 en /activar-cuenta)"
  )
}
