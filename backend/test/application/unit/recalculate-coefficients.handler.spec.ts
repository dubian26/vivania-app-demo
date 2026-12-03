import type { TxManager } from '@/base/contracts/tx-manager'
import { RecalculateCoefficientsCommand } from '@/application/unit/recalculate-coefficients.command'
import { RecalculateCoefficientsHandler } from '@/application/unit/recalculate-coefficients.handler'
import { Unit } from '@/domain/unit/unit'
import type { UnitRepository } from '@/domain/unit/unit-repository'
import { createTestContext, permission } from '../test-context'

describe('RecalculateCoefficientsHandler', () => {
  function setup(existing: Unit[]) {
    const ctx = createTestContext()
    const repository = {
      listAll: jest.fn().mockResolvedValue(existing),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const txManager = { run: jest.fn((work: () => Promise<unknown>) => work()) }
    const handler = new RecalculateCoefficientsHandler(
      ctx.authService,
      repository as unknown as UnitRepository,
      txManager as unknown as TxManager,
    )
    const allowed = {
      permissions: [permission('/unidades/editar')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, handler, repository, allowed }
  }

  const unit = (number: string, area: number | null, coefficient: number) =>
    Unit.create({
      id: `id-${number}`,
      condominiumId: 'condo-1',
      type: 'APARTMENT',
      tower: '',
      number,
      area,
      coefficient,
    })

  it('sets coefficients proportional to the area', async () => {
    const a = unit('101', 75, 50)
    const b = unit('102', 25, 50)
    const { handler, run, repository, allowed } = setup([a, b])

    const result = await run(allowed, () =>
      handler.handle(new RecalculateCoefficientsCommand()),
    )

    expect(result.updated).toBe(2)
    expect(a.coefficient).toBe(75)
    expect(b.coefficient).toBe(25)
    expect(repository.update).toHaveBeenCalledTimes(2)
  })

  it('ignores inactive units and keeps unchanged ones', async () => {
    const a = unit('101', 50, 50)
    const b = unit('102', 50, 50)
    const inactive = unit('103', 100, 10)
    inactive.deactivate()
    const { handler, run, repository, allowed } = setup([a, b, inactive])

    const result = await run(allowed, () =>
      handler.handle(new RecalculateCoefficientsCommand()),
    )

    expect(result.updated).toBe(0)
    expect(inactive.coefficient).toBe(10)
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('rejects when an active unit has no area', async () => {
    const { handler, run, repository, allowed } = setup([
      unit('101', 50, 50),
      unit('102', null, 50),
    ])

    await expect(
      run(allowed, () => handler.handle(new RecalculateCoefficientsCommand())),
    ).rejects.toMatchObject({ code: 'Unit.MissingArea' })
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('requires the edit permission', async () => {
    const { handler, run } = setup([unit('101', 50, 100)])

    await expect(
      run({ permissions: [], condominiumId: 'condo-1' }, () =>
        handler.handle(new RecalculateCoefficientsCommand()),
      ),
    ).rejects.toBeDefined()
  })
})
