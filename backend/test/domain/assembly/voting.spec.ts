import type { Attendee } from '@/domain/assembly/desk'
import {
  cannotVote,
  tally,
  weightOf,
  type Ballot,
} from '@/domain/assembly/voting'

const OPENED = new Date('2099-01-01T15:00:00Z')

const attendee = (id: string, coefficients: number[], extra = {}) =>
  ({
    id,
    registeredAt: new Date(OPENED.getTime() - 60_000),
    leftAt: null,
    absentSince: null,
    units: coefficients.map((coefficient) => ({ coefficient })),
    ...extra,
  }) as unknown as Attendee

const ballot = (a: Attendee, choice: Ballot['choice']): Ballot => ({
  id: `b-${a.id}`,
  votingId: 'v-1',
  attendeeId: a.id,
  choice,
  coefficient: weightOf('COEFFICIENT', a.units),
  units: a.units.length,
  at: OPENED,
})

describe('voting tally (F3-09, D-033)', () => {
  const ana = attendee('ana', [20, 10])
  const luis = attendee('luis', [15])
  const eva = attendee('eva', [15])

  it('simple: «Sí» strictly above half of the weight present', () => {
    const result = tally({
      majority: 'SIMPLE',
      basis: 'COEFFICIENT',
      ballots: [ballot(ana, 'YES'), ballot(luis, 'NO'), ballot(eva, 'ABSTAIN')],
      attendees: [ana, luis, eva],
      rollWeight: 100,
      qualifiedPercent: 70,
    })
    expect(result).toMatchObject({
      yes: 30,
      no: 15,
      abstain: 15,
      base: 60,
      required: 30,
      voters: 3,
      approved: false,
    })
  })

  it('counts whoever voted and left in the base', () => {
    const gone = { ...luis, leftAt: OPENED } as Attendee
    const result = tally({
      majority: 'SIMPLE',
      basis: 'COEFFICIENT',
      ballots: [ballot(ana, 'YES'), ballot(gone, 'NO')],
      attendees: [ana, gone, { ...eva, absentSince: OPENED }],
      rollWeight: 100,
      qualifiedPercent: 70,
    })
    expect(result).toMatchObject({ base: 45, approved: true })
  })

  it('qualified: at least the % of the rules over the whole roll', () => {
    const big = attendee('big', [70])
    const input = {
      majority: 'QUALIFIED' as const,
      basis: 'COEFFICIENT' as const,
      attendees: [big, ana],
      rollWeight: 100,
      qualifiedPercent: 70,
    }
    expect(tally({ ...input, ballots: [ballot(big, 'YES')] })).toMatchObject(
      { base: 100, required: 70, approved: true },
    )
    expect(tally({ ...input, ballots: [ballot(ana, 'YES')] }).approved).toBe(
      false,
    )
  })

  it('by unit, each unit weighs one', () => {
    const result = tally({
      majority: 'SIMPLE',
      basis: 'UNIT',
      ballots: [ballot(ana, 'YES'), ballot(luis, 'NO')],
      attendees: [ana, luis, eva],
      rollWeight: 10,
      qualifiedPercent: 70,
    })
    expect(result).toMatchObject({ yes: 2, no: 1, base: 4, approved: false })
  })
})

describe('who may vote (D-005, D-033)', () => {
  const base = {
    attendee: attendee('ana', [10]),
    deviceIsThis: true,
    voted: false,
    checkOpenedAt: OPENED,
    confirmedCheck: false,
  }

  it('asks to confirm the check of the voting first', () => {
    expect(cannotVote(base)).toBe('CONFIRM_FIRST')
    expect(cannotVote({ ...base, confirmedCheck: true })).toBeNull()
    expect(cannotVote({ ...base, checkOpenedAt: null })).toBeNull()
  })

  it('lets in who registered at the desk during the check', () => {
    const late = attendee('late', [10], {
      registeredAt: new Date(OPENED.getTime() + 1000),
    })
    expect(cannotVote({ ...base, attendee: late })).toBeNull()
  })

  it('refuses absent people, other phones and a second vote', () => {
    const absent = attendee('ana', [10], { absentSince: OPENED })
    expect(cannotVote({ ...base, attendee: absent })).toBe('NOT_PRESENT')
    expect(cannotVote({ ...base, deviceIsThis: false })).toBe('OTHER_DEVICE')
    expect(cannotVote({ ...base, voted: true })).toBe('ALREADY_VOTED')
  })
})
