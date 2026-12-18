import type { Attendee } from '@/domain/assembly/desk'
import {
  cannotVote,
  tally,
  validChoice,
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

const ballot = (
  a: Attendee,
  choice: Ballot['choice'],
  option: number | null = null,
): Ballot => ({
  id: `b-${a.id}`,
  votingId: 'v-1',
  attendeeId: a.id,
  choice,
  option,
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
      quorumReached: true,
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

  it('F5-02: a secret voting counts the answers kept apart', () => {
    const marks = [ana, luis, eva].map((a) => ballot(a, null))
    const vote = (a: Attendee, choice: 'YES' | 'NO' | 'ABSTAIN') => ({
      choice,
      option: null,
      coefficient: weightOf('COEFFICIENT', a.units),
      units: a.units.length,
    })
    const result = tally({
      majority: 'SIMPLE',
      basis: 'COEFFICIENT',
      ballots: marks,
      votes: [vote(ana, 'YES'), vote(luis, 'YES'), vote(eva, 'NO')],
      attendees: [ana, luis, eva],
      rollWeight: 100,
      qualifiedPercent: 70,
      quorumReached: true,
    })
    expect(result).toMatchObject({
      yes: 45,
      no: 15,
      base: 60,
      voters: 3,
      approved: true,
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
      quorumReached: true,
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
      quorumReached: true,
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
      quorumReached: true,
    })
    expect(result).toMatchObject({ yes: 2, no: 1, base: 4, approved: false })
  })
})

describe('multiple choice (D-034) and no quorum (D-035)', () => {
  const ana = attendee('ana', [30])
  const luis = attendee('luis', [15])
  const eva = attendee('eva', [10])
  const input = {
    majority: 'SIMPLE' as const,
    basis: 'COEFFICIENT' as const,
    options: ['Cotización A', 'Cotización B', 'Cotización C'],
    attendees: [ana, luis, eva],
    rollWeight: 100,
    qualifiedPercent: 70,
    quorumReached: true,
  }

  it('the answer with most weight wins if it reaches the majority', () => {
    const result = tally({
      ...input,
      ballots: [
        ballot(ana, 'OPTION', 1),
        ballot(luis, 'OPTION', 0),
        ballot(eva, 'ABSTAIN'),
      ],
    })
    expect(result).toMatchObject({
      options: [15, 30, 0],
      abstain: 10,
      base: 55,
      required: 27.5,
      winner: 1,
      approved: true,
      noQuorum: false,
    })
  })

  it('no decision when the leader stays below the majority', () => {
    const result = tally({
      ...input,
      ballots: [
        ballot(luis, 'OPTION', 0),
        ballot(eva, 'OPTION', 2),
        ballot(ana, 'ABSTAIN'),
      ],
    })
    expect(result).toMatchObject({ winner: null, approved: false })
  })

  it('a tie at the top is no decision', () => {
    const twin = attendee('twin', [30])
    const result = tally({
      ...input,
      attendees: [ana, twin],
      ballots: [ballot(ana, 'OPTION', 0), ballot(twin, 'OPTION', 1)],
    })
    expect(result).toMatchObject({ options: [30, 30, 0], winner: null })
  })

  it('without quorum when it closes nothing is approved', () => {
    const result = tally({
      majority: 'SIMPLE',
      basis: 'COEFFICIENT',
      ballots: [ballot(ana, 'YES')],
      attendees: [ana],
      rollWeight: 100,
      qualifiedPercent: 70,
      quorumReached: false,
    })
    expect(result).toMatchObject({
      yes: 30,
      approved: false,
      noQuorum: true,
    })
  })

  it('checks the answer against the question', () => {
    const yesNo = { options: [] }
    const multiple = { options: ['A', 'B'] }
    expect(validChoice(yesNo, 'YES', null)).toBe(true)
    expect(validChoice(yesNo, 'OPTION', 0)).toBe(false)
    expect(validChoice(multiple, 'YES', null)).toBe(false)
    expect(validChoice(multiple, 'OPTION', 1)).toBe(true)
    expect(validChoice(multiple, 'OPTION', 2)).toBe(false)
    expect(validChoice(multiple, 'ABSTAIN', null)).toBe(true)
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
