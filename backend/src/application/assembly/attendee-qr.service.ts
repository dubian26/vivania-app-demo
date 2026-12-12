import { Injectable } from '@/base/util/injectable'
import type { Assembly } from '@/domain/assembly/assembly'
import jwt from 'jsonwebtoken'
import { createHmac } from 'node:crypto'

const AUDIENCE = 'vivania:assembly-qr'
/** Valid a week after the scheduled date (a suspended assembly resumes). */
const VALID_AFTER_MS = 7 * 24 * 60 * 60 * 1000

/** Person behind a QR: a Vivania user or a holder without an account. */
export type QrSubject =
  | { kind: 'user'; userId: string }
  | { kind: 'holder'; document: string }

export interface QrPass {
  assemblyId: string
  subject: QrSubject
}

/**
 * Own key, never the session one: a QR must not open a session nor a
 * session token pass as a QR. QR_SECRET if set, else derived from
 * JWT_SECRET.
 */
const secret = () =>
  process.env.QR_SECRET ||
  createHmac('sha256', process.env.JWT_SECRET || '')
    .update(AUDIENCE)
    .digest('hex')

const encodeSubject = (subject: QrSubject) =>
  subject.kind === 'user' ? `user:${subject.userId}` : `doc:${subject.document}`

const decodeSubject = (value: string): QrSubject | null => {
  if (value.startsWith('user:')) {
    return { kind: 'user', userId: value.slice(5) }
  }
  if (value.startsWith('doc:')) {
    return { kind: 'holder', document: value.slice(4) }
  }
  return null
}

/**
 * F2-10 (D-027): personal QR signed for one assembly. It carries only the
 * assembly and the person; the desk (F3-01) reads units, proxies and
 * alerts from the database when it is scanned.
 */
@Injectable()
export class AttendeeQrService {
  issue(assembly: Assembly, subject: QrSubject) {
    const expiresAt = new Date(
      assembly.scheduledAt.getTime() + VALID_AFTER_MS,
    )
    const token = jwt.sign({ asm: assembly.id }, secret(), {
      audience: AUDIENCE,
      subject: encodeSubject(subject),
      expiresIn: Math.max(
        60,
        Math.floor((expiresAt.getTime() - Date.now()) / 1000),
      ),
    })
    return { token, expiresAt }
  }

  /** The pass of a valid token, or null when forged or expired. */
  verify(token: string): QrPass | null {
    try {
      const payload = jwt.verify(token, secret(), { audience: AUDIENCE })
      if (typeof payload === 'string') return null
      const subject = decodeSubject(payload.sub ?? '')
      const assemblyId = payload['asm'] as unknown
      if (!subject || typeof assemblyId !== 'string') return null
      return { assemblyId, subject }
    } catch {
      return null
    }
  }
}
