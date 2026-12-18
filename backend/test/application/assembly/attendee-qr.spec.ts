import { AttendeeQrService } from '@/application/assembly/attendee-qr.service'
import { Assembly } from '@/domain/assembly/assembly'
import jwt from 'jsonwebtoken'

const assembly = Assembly.fromDB({
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  condominiumId: 'condo-1',
  type: 'ORDINARY',
  modality: 'IN_PERSON',
  scheduledAt: new Date('2099-03-15T14:00:00Z'),
  location: 'Salón comunal',
  status: 'CONVENED',
  convenedAt: new Date(),
  startedAt: null,
  finishedAt: null,
  agendaLockedAt: null,
  secondCallOf: null,
  createdAt: new Date(),
  updatedAt: new Date(),
})

describe('personal QR (F2-10, D-027)', () => {
  const service = new AttendeeQrService()
  const previous = process.env.JWT_SECRET
  beforeAll(() => {
    process.env.JWT_SECRET = 'session-secret'
  })
  afterAll(() => {
    process.env.JWT_SECRET = previous
  })

  it('carries only the assembly and the person', () => {
    const { token, expiresAt } = service.issue(assembly, {
      kind: 'user',
      userId: 'ana',
    })
    expect(service.verify(token)).toEqual({
      assemblyId: assembly.id,
      subject: { kind: 'user', userId: 'ana' },
    })
    // A week after the scheduled date.
    expect(expiresAt.toISOString()).toBe('2099-03-22T14:00:00.000Z')
  })

  it('rejects forged tokens and session tokens', () => {
    const { token } = service.issue(assembly, {
      kind: 'holder',
      document: '52123456',
    })
    const [head, , sign] = token.split('.')
    const body = Buffer.from(
      JSON.stringify({ asm: 'otra', sub: 'user:x', aud: 'vivania:assembly-qr' }),
    ).toString('base64url')
    expect(service.verify(`${head}.${body}.${sign}`)).toBeNull()

    // Signed with the session key: never a QR.
    const session = jwt.sign(
      { asm: assembly.id, sub: 'user:ana', aud: 'vivania:assembly-qr' },
      'session-secret',
    )
    expect(service.verify(session)).toBeNull()
  })
})
