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
    expect(deskTotals(attendees)).toEqual({
      attendees: 1,
      units: 1,
      coefficient: 25,
    })
  })
})
