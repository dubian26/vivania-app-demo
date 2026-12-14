import type { Attendee } from '@/domain/assembly/desk'
import {
  absentees,
  CODE_SLOT_MS,
  codeFor,
  isOpen,
  isValidCode,
  slotOf,
  type Verification,
} from '@/domain/assembly/verification'

const OPENED = new Date('2099-01-01T15:00:00Z')

const verification: Verification = {
  id: 'v-1',
  assemblyId: 'a-1',
  number: 1,
  secret: 'secreto',
  openedBy: 'mod',
  openedByName: 'Moderadora',
  openedAt: OPENED,
  closesAt: new Date(OPENED.getTime() + 120_000),
  closedAt: null,
  result: null,
}

const attendee = (id: string, at: Date, extra: Partial<Attendee> = {}) =>
  ({
    id,
    registeredAt: at,
    leftAt: null,
    absentSince: null,
    ...extra,
  }) as Attendee

describe('presence verification (F3-06, F3-07, D-032)', () => {
  it('the code changes every 20 s and the previous one still works', () => {
    const now = new Date(OPENED.getTime() + 45_000)
    const slot = slotOf(now)
    const current = codeFor('secreto', slot)
    expect(current).toHaveLength(10)
    expect(codeFor('secreto', slot + 1)).not.toBe(current)
    expect(isValidCode(verification, current, now)).toBe(true)
    const next = new Date(now.getTime() + CODE_SLOT_MS)
    expect(isValidCode(verification, current, next)).toBe(true)
    expect(
      isValidCode(
        verification,
        current,
        new Date(now.getTime() + 2 * CODE_SLOT_MS),
      ),
    ).toBe(false)
    expect(isValidCode(verification, 'otro', now)).toBe(false)
  })

  it('stays open two minutes', () => {
    expect(isOpen(verification, new Date(OPENED.getTime() + 119_000)))
      .toBe(true)
    expect(isOpen(verification, verification.closesAt)).toBe(false)
  })

  it('who did not confirm becomes absent; late arrivals do not', () => {
    const before = new Date(OPENED.getTime() - 60_000)
    const during = new Date(OPENED.getTime() + 30_000)
    const list = [
      attendee('ana', before),
      attendee('bruno', before),
      attendee('carla', during),
      attendee('dario', before, { leftAt: before }),
    ]
    const absent = absentees(list, new Set(['ana']), OPENED)
    expect(absent.map((a) => a.id)).toEqual(['bruno'])
  })
})
