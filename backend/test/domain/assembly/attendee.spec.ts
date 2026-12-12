import { AssemblyProxy } from '@/domain/assembly/assembly-proxy'
import type { RollUnit } from '@/domain/assembly/assembly-roll'
import { attendanceOf } from '@/domain/assembly/attendee'

const ANA = { userId: 'ana', email: 'ana@x.co' }
const LUIS = { userId: 'luis', email: 'luis@x.co' }
const MARTA = { userId: 'marta', email: 'marta@x.co' }

const unit = (number: string, owner: typeof ANA, coefficient = 50) =>
  ({
    id: `r-${number}`,
    assemblyId: 'a-1',
    unitId: `u-${number}`,
    type: 'APARTMENT',
    tower: '1',
    number,
    coefficient,
    owners: [{ userId: owner.userId, fullName: owner.userId, email: owner.email }],
  }) as RollUnit

const roll = [unit('101', ANA), unit('102', LUIS)]

const proxy = (grantor: typeof ANA, status: 'PENDING' | 'APPROVED') => {
  const item = AssemblyProxy.create({
    id: `p-${grantor.userId}`,
    assemblyId: 'a-1',
    grantorUserId: grantor.userId,
    grantorName: grantor.userId,
    holder: {
      userId: null,
      name: 'Marta',
      document: '52123456',
      email: 'MARTA@x.co',
    },
    origin: 'OWNER',
    file: null,
  })
  if (status === 'APPROVED') item.approve('admin')
  return item
}

describe('attendance of a person (F2-10, D-027)', () => {
  it('an owner of the roll gets a QR for their own units', () => {
    const result = attendanceOf(roll, [], ANA)
    expect(result.units.map((u) => u.number)).toEqual(['101'])
    expect(result).toMatchObject({ participates: true, enabled: true })
  })

  it('a pending proxy keeps the vote with the owner', () => {
    const result = attendanceOf(roll, [proxy(ANA, 'PENDING')], ANA)
    expect(result.enabled).toBe(true)
    expect(result.granted?.status).toBe('PENDING')
  })

  it('an approved proxy moves the QR to the holder', () => {
    const proxies = [proxy(ANA, 'APPROVED')]
    expect(attendanceOf(roll, proxies, ANA)).toMatchObject({
      enabled: false,
      reason: 'DELEGATED',
      participates: true,
    })
    // Found by e-mail, even before the holder had an account.
    const holder = attendanceOf(roll, proxies, MARTA)
    expect(holder).toMatchObject({ enabled: true, participates: true })
    expect(holder.held).toHaveLength(1)
  })

  it('a holder with only pending proxies waits for the approval', () => {
    const result = attendanceOf(roll, [proxy(ANA, 'PENDING')], MARTA)
    expect(result).toMatchObject({
      participates: true,
      enabled: false,
      reason: 'PENDING_PROXY',
    })
  })

  it('leaves out people of neither the roll nor a proxy', () => {
    const result = attendanceOf(roll, [], { userId: 'x', email: 'x@x.co' })
    expect(result.participates).toBe(false)
  })
})
