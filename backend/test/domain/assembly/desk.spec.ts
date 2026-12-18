import {
  ownersOf,
  quorumOf,
  quorumSummary,
} from '@/domain/assembly/quorum'
import { AssemblyProxy } from '@/domain/assembly/assembly-proxy'
import type { RollUnit } from '@/domain/assembly/assembly-roll'
import {
  deskEntitlement,
  deskPreview,
  deskTotals,
  type Attendee,
  type DeskPerson,
} from '@/domain/assembly/desk'

const owner = (userId: string) => ({
  userId,
  fullName: userId.toUpperCase(),
  email: `${userId}@x.co`,
})

const unit = (number: string, owners: string[], coefficient = 25) =>
  ({
    id: `r-${number}`,
    assemblyId: 'a-1',
    unitId: `u-${number}`,
    type: 'APARTMENT',
    tower: '1',
    number,
    coefficient,
    owners: owners.map(owner),
  }) as RollUnit

const roll = [
  unit('101', ['ana']),
  unit('102', ['luis', 'sara']),
  unit('103', ['pedro']),
]

const proxy = (grantor: string, approved = true) => {
  const item = AssemblyProxy.create({
    id: `p-${grantor}`,
    assemblyId: 'a-1',
    grantorUserId: grantor,
    grantorName: grantor.toUpperCase(),
    holder: {
      userId: null,
      name: 'Marta',
      document: '52123456',
      email: 'marta@x.co',
    },
    origin: 'OWNER',
    file: null,
  })
  if (approved) item.approve('admin')
  return item
}

const user = (userId: string): DeskPerson => ({
  subject: { kind: 'user', userId },
  userId,
  email: `${userId}@x.co`,
  document: null,
  fullName: userId.toUpperCase(),
})

const MARTA: DeskPerson = {
  subject: { kind: 'holder', document: '52123456' },
  userId: null,
  email: null,
  document: '52123456',
  fullName: 'Marta',
}

const attendee = (subject: string, units: string[]): Attendee => ({
  id: subject,
  assemblyId: 'a-1',
  subject,
  userId: null,
  document: null,
  fullName: subject.slice(5).toUpperCase(),
  method: 'QR',
  registeredBy: 'op',
  registeredName: 'Operador',
  registeredAt: new Date(),
  leftAt: null,
  absentSince: null,
  deviceHash: null,
  units: roll
    .filter((u) => units.includes(u.number))
    .map((u) => ({
      rollUnitId: u.id,
      tower: u.tower,
      number: u.number,
      coefficient: u.coefficient,
      proxyId: null,
      grantorName: null,
    })),
})

describe('desk entitlement and preview (F3-01, D-030)', () => {
  it('an owner brings their own units', () => {
    const entitlement = deskEntitlement(roll, [], user('ana'))
    const preview = deskPreview(user('ana'), entitlement, [])
    expect(preview.units.map((u) => u.number)).toEqual(['101'])
    expect(preview.coefficient).toBe(25)
    expect(preview.canRegister).toBe(true)
    expect(preview.alerts).toEqual([])
  })

  it('a holder without account brings the grantor units', () => {
    const proxies = [proxy('pedro'), proxy('ana', false)]
    const entitlement = deskEntitlement(roll, proxies, MARTA)
    const preview = deskPreview(MARTA, entitlement, [])
    expect(preview.units).toEqual([
      expect.objectContaining({ number: '103', grantorName: 'PEDRO' }),
    ])
    expect(preview.alerts).toEqual([
      'El poder de ANA está pendiente de aprobación: no cuenta.',
    ])
  })

  it('whoever delegated brings nothing', () => {
    const entitlement = deskEntitlement(roll, [proxy('pedro')], user('pedro'))
    const preview = deskPreview(user('pedro'), entitlement, [])
    expect(preview.canRegister).toBe(false)
    expect(preview.alerts).toEqual(['Delegó su voto en Marta.'])
  })

  it('a unit already registered by a co-owner counts once', () => {
    const attendees = [attendee('user:luis', ['102'])]
    const entitlement = deskEntitlement(roll, [], user('sara'))
    const preview = deskPreview(user('sara'), entitlement, attendees)
    expect(preview.units[0].takenBy).toBe('LUIS')
    expect(preview.coefficient).toBe(0)
    expect(preview.canRegister).toBe(false)
    expect(preview.alerts).toEqual(['La unidad 1 - 102 ya la registró LUIS.'])
  })

  it('a registered person cannot register again', () => {
    const attendees = [attendee('user:ana', ['101'])]
    const entitlement = deskEntitlement(roll, [], user('ana'))
    const preview = deskPreview(user('ana'), entitlement, attendees)
    expect(preview.registered?.registeredName).toBe('Operador')
    expect(preview.canRegister).toBe(false)
    expect(preview.canLeave).toBe(true)
    expect(deskTotals(attendees)).toEqual({
      attendees: 1,
      units: 1,
      coefficient: 25,
      left: 0,
      absent: 0,
    })
  })

  it('who left does not count and may come back (F3-05)', () => {
    const left = { ...attendee('user:ana', ['101']), leftAt: new Date() }
    const attendees = [left, attendee('user:luis', ['102'])]
    const entitlement = deskEntitlement(roll, [], user('ana'))
    const preview = deskPreview(user('ana'), entitlement, attendees)
    expect(preview).toMatchObject({ canLeave: false, canReturn: true })
    expect(preview.alerts).toContain(
      'Se retiró de la asamblea: su coeficiente no cuenta.',
    )
    expect(deskTotals(attendees)).toMatchObject({ attendees: 1, left: 1 })
  })

  it('who did not confirm a check is absent, not gone (F3-07)', () => {
    const absent = {
      ...attendee('user:ana', ['101']),
      absentSince: new Date(),
    }
    const attendees = [absent, attendee('user:luis', ['102'])]
    const entitlement = deskEntitlement(roll, [], user('ana'))
    const preview = deskPreview(user('ana'), entitlement, attendees)
    expect(preview).toMatchObject({ canLeave: false, canReturn: true })
    expect(deskTotals(attendees)).toMatchObject({
      attendees: 1,
      left: 0,
      absent: 1,
    })
  })

  it('quorum needs more than the threshold (F3-04)', () => {
    // Three units of 25 % plus a fourth nobody attends: total 100 %.
    const full = [...roll, { coefficient: 25 }]
    const half = [attendee('user:ana', ['101']), attendee('user:luis', ['102'])]
    expect(quorumOf(full, half, 50)).toMatchObject({
      presentPercent: 50,
      reached: false,
    })
    const more = [...half, attendee('user:sara', ['103'])]
    expect(quorumOf(full, more, 50)).toMatchObject({
      presentPercent: 75,
      reached: true,
      attendees: 3,
    })
    expect(quorumOf([], [], 50)).toMatchObject({ presentPercent: 0 })
  })

  it('a second call needs a plural number of owners (F4-05)', () => {
    const full = [...roll, { coefficient: 25 }]
    const one = [attendee('user:ana', ['101'])]
    expect(quorumOf(full, one, 50, true)).toMatchObject({
      presentPercent: 25,
      owners: 1,
      reached: false,
      secondCall: true,
    })
    // One person with a proxy stands for two owners.
    const proxied = attendee('user:ana', ['101', '103'])
    proxied.units[1] = {
      ...proxied.units[1],
      proxyId: 'p-pedro',
      grantorName: 'PEDRO',
    }
    expect(ownersOf(proxied)).toBe(2)
    expect(quorumOf(full, [proxied], 50, true)).toMatchObject({
      owners: 2,
      reached: true,
    })
    expect(quorumSummary(quorumOf(full, one, 50, true))).toMatch(
      /1 propietario presente; en segunda convocatoria/,
    )
  })
})
