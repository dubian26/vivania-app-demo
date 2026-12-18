import {
  colombianHolidays,
  isBusinessDay,
  secondCallAt,
} from '@/domain/assembly/second-call'

const bogota = (text: string) => new Date(`${text}-05:00`)

describe('segunda convocatoria (F4-05, art. 41)', () => {
  it('conoce los festivos de Colombia, con los trasladados a lunes', () => {
    expect([...colombianHolidays(2026)].sort()).toEqual([
      '2026-01-01',
      '2026-01-12',
      '2026-03-23',
      '2026-04-02',
      '2026-04-03',
      '2026-05-01',
      '2026-05-18',
      '2026-06-08',
      '2026-06-15',
      '2026-06-29',
      '2026-07-20',
      '2026-08-07',
      '2026-08-17',
      '2026-10-12',
      '2026-11-02',
      '2026-11-16',
      '2026-12-08',
      '2026-12-25',
    ])
  })

  it('el domingo nunca es hábil; el sábado según el reglamento', () => {
    const sunday = new Date(Date.UTC(2027, 2, 21))
    const saturday = new Date(Date.UTC(2027, 2, 20))
    expect(isBusinessDay(sunday, true)).toBe(false)
    expect(isBusinessDay(saturday, true)).toBe(true)
    expect(isBusinessDay(saturday, false)).toBe(false)
  })

  it('tercer día hábil a las 8:00 p. m., saltando el festivo', () => {
    // Thursday 18 March 2027; Monday 22 is San José.
    const meeting = bogota('2027-03-18T19:00:00')
    const night = bogota('2027-03-18T22:00:00')
    expect(secondCallAt(meeting, true, night)).toEqual(
      bogota('2027-03-23T20:00:00'),
    )
    expect(secondCallAt(meeting, false, night)).toEqual(
      bogota('2027-03-24T20:00:00'),
    )
  })

  it('si la reunión se cierra tarde, cuenta desde ese día', () => {
    const meeting = bogota('2027-03-18T19:00:00')
    // From Wednesday 24: Holy Thursday and Good Friday are holidays,
    // so Saturday 27, Monday 29 and Tuesday 30.
    const later = bogota('2027-03-24T09:00:00')
    expect(secondCallAt(meeting, true, later)).toEqual(
      bogota('2027-03-30T20:00:00'),
    )
  })
})
