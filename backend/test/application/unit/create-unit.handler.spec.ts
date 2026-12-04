import { CreateUnitCommand } from '@/application/unit/create-unit.command'
import { CreateUnitHandler } from '@/application/unit/create-unit.handler'
import { Unit } from '@/domain/unit/unit'
import type { UnitRepository } from '@/domain/unit/unit-repository'
import { createTestContext, permission } from '../test-context'

describe('CreateUnitHandler', () => {
  function setup() {
    const ctx = createTestContext()
    const repository = {
      findByNumber: jest.fn().mockResolvedValue(null),
      sumCoefficients: jest.fn().mockResolvedValue(90),
      insert: jest.fn().mockResolvedValue(undefined),
    }
    const handler = new CreateUnitHandler(
      ctx.validator,
      ctx.authService,
      repository as unknown as UnitRepository,
    )
    const allowed = {
      permissions: [permission('/unidades/nuevo')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, handler, repository, allowed }
  }

  const input = {
    type: 'APARTMENT' as const,
    tower: ' Torre 1 ',
    number: '101',
    area: 60,
    coefficient: 2.5,
  }

  it('creates the unit inside the active condominium', async () => {
    const { handler, run, repository, allowed } = setup()

    const result = await run(allowed, () =>
      handler.handle(new CreateUnitCommand(input)),
    )

    expect(repository.findByNumber).toHaveBeenCalledWith(
      'condo-1',
      'Torre 1',
      '101',
    )
    const unit = (repository.insert.mock.calls[0] as Unit[])[0]
    expect(unit.condominiumId).toBe('condo-1')
    expect(unit.tower).toBe('Torre 1')
    expect(result.id).toBe(unit.id)
  })

  it('requires an active condominium', async () => {
    const { handler, run, allowed } = setup()

    await expect(
      run({ ...allowed, condominiumId: null }, () =>
        handler.handle(new CreateUnitCommand(input)),
      ),
    ).rejects.toMatchObject({ code: 'Condominium.NotSelected' })
  })

  it('requires the create permission', async () => {
    const { handler, run, repository } = setup()

    await expect(
      run({ condominiumId: 'condo-1' }, () =>
        handler.handle(new CreateUnitCommand(input)),
      ),
    ).rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
    expect(repository.insert).not.toHaveBeenCalled()
  })

  it('rejects a duplicated tower and number', async () => {
    const { handler, run, repository, allowed } = setup()
    repository.findByNumber.mockResolvedValue({ id: 'other' })

    await expect(
      run(allowed, () => handler.handle(new CreateUnitCommand(input))),
    ).rejects.toMatchObject({ code: 'Unit.AlreadyExists' })
  })

  it('rejects a coefficient that would push the total over 100%', async () => {
    const { handler, run, repository, allowed } = setup()
    repository.sumCoefficients.mockResolvedValue(98.5)

    await expect(
      run(allowed, () => handler.handle(new CreateUnitCommand(input))),
    ).rejects.toMatchObject({ code: 'Unit.CoefficientOverflow' })
    expect(repository.insert).not.toHaveBeenCalled()
  })

  it('accepts a decimal comma and allows reaching exactly 100%', async () => {
    const { handler, run, repository, allowed } = setup()
    repository.sumCoefficients.mockResolvedValue(97.264151)

    await run(allowed, () =>
      handler.handle(
        new CreateUnitCommand({
          ...input,
          coefficient: '2,735849' as unknown as number,
        }),
      ),
    )

    expect((repository.insert.mock.calls[0] as Unit[])[0].coefficient).toBe(
      2.735849,
    )
  })

  it('accepts coefficient 0 even when the total is already 100%', async () => {
    const { handler, run, repository, allowed } = setup()
    repository.sumCoefficients.mockResolvedValue(100)

    await run(allowed, () =>
      handler.handle(new CreateUnitCommand({ ...input, coefficient: 0 })),
    )

    expect((repository.insert.mock.calls[0] as Unit[])[0].coefficient).toBe(0)
  })

  it('rejects a negative coefficient', async () => {
    const { handler, run, repository, allowed } = setup()

    await expect(
      run(allowed, () =>
        handler.handle(new CreateUnitCommand({ ...input, coefficient: -1 })),
      ),
    ).rejects.toBeDefined()
    expect(repository.insert).not.toHaveBeenCalled()
  })
})
