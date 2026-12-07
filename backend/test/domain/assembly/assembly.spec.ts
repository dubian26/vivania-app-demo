import {
  Assembly,
  ASSEMBLY_STATUSES,
  canTransition,
} from '@/domain/assembly/assembly'

describe('Assembly', () => {
  const create = () =>
    Assembly.create({
      id: 'assembly-1',
      condominiumId: 'condo-1',
      type: 'ORDINARY',
      modality: 'IN_PERSON',
      scheduledAt: new Date('2030-03-15T00:00:00Z'),
      location: '  Salón comunal ',
    })

  it('starts as a draft with the location trimmed', () => {
    const assembly = create()

    expect(assembly.status).toBe('DRAFT')
    expect(assembly.isDraft).toBe(true)
    expect(assembly.location).toBe('Salón comunal')
    expect(assembly.convenedAt).toBeNull()
  })

  it('records when it was convened', () => {
    const assembly = create()
    const at = new Date('2030-02-20T15:00:00Z')

    assembly.transitionTo('CONVENED', at)

    expect(assembly.status).toBe('CONVENED')
    expect(assembly.convenedAt).toEqual(at)
    expect(assembly.isDraft).toBe(false)
  })

  it.each([
    ['DRAFT', 'CONVENED'],
    ['CONVENED', 'REGISTRATION'],
    ['REGISTRATION', 'IN_PROGRESS'],
    ['REGISTRATION', 'FINISHED'],
    ['IN_PROGRESS', 'SUSPENDED'],
    ['IN_PROGRESS', 'FINISHED'],
    ['SUSPENDED', 'IN_PROGRESS'],
    ['SUSPENDED', 'FINISHED'],
  ] as const)('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true)
  })

  it.each([
    ['DRAFT', 'IN_PROGRESS'],
    ['CONVENED', 'DRAFT'],
    ['CONVENED', 'IN_PROGRESS'],
    ['IN_PROGRESS', 'REGISTRATION'],
    ['SUSPENDED', 'REGISTRATION'],
  ] as const)('rejects %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false)
  })

  it('cannot leave the finished status', () => {
    for (const status of ASSEMBLY_STATUSES) {
      expect(canTransition('FINISHED', status)).toBe(false)
    }
  })
})
