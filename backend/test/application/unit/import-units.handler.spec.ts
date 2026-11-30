import type { TxManager } from '@/base/contracts/tx-manager'
import { ImportUnitsCommand } from '@/application/unit/import-units.command'
import { ImportUnitsHandler } from '@/application/unit/import-units.handler'
import { Unit } from '@/domain/unit/unit'
import type { UnitRepository } from '@/domain/unit/unit-repository'
import { createTestContext, permission } from '../test-context'

describe('ImportUnitsHandler', () => {
  function setup(existing: Unit[] = []) {
    const ctx = createTestContext()
    const repository = {
      listAll: jest.fn().mockResolvedValue(existing),
      insert: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const txManager = { run: jest.fn((work: () => Promise<unknown>) => work()) }
    const handler = new ImportUnitsHandler(
      ctx.validator,
      ctx.authService,
      repository as unknown as UnitRepository,
      txManager as unknown as TxManager,
    )
    const allowed = {
      permissions: [permission('/unidades/importar')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, handler, repository, txManager, allowed }
  }

  const unit = (number: string, coefficient: number) =>
    Unit.create({
      id: `id-${number}`,
      condominiumId: 'condo-1',
      type: 'APARTMENT',
      tower: 'Torre 1',
      number,
      area: null,
      coefficient,
    })

  it('upserts units by tower and number', async () => {
    const existing = unit('101', 10)
    const { handler, run, repository, allowed } = setup([
      existing,
      unit('102', 20),
    ])

    const result = await run(allowed, () =>
      handler.handle(
        new ImportUnitsCommand({
          rows: [
            {
              type: 'APARTMENT',
              tower: 'torre 1',
              number: '101',
              coefficient: '15,5',
            },
            {
              type: 'OFFICE',
              tower: '',
              number: '201',
              area: '45',
              coefficient: 30,
            },
          ],
        }),
      ),
    )

    expect(result).toEqual(
      expect.objectContaining({
        created: 1,
        updated: 1,
        totalCoefficient: 65.5,
      }),
    )
    expect(existing.coefficient).toBe(15.5)
    expect(repository.update).toHaveBeenCalledWith(existing)
    expect(repository.insert).toHaveBeenCalledTimes(1)
  })

  it('reports invalid and duplicated rows by line', async () => {
    const { handler, run, repository, allowed } = setup()

    const error = await run(allowed, () =>
      handler.handle(
        new ImportUnitsCommand({
          rows: [
            { type: 'APARTMENT', number: '101', coefficient: 10 },
            { type: 'CASTLE', number: '102', coefficient: 10 } as never,
            { type: 'APARTMENT', number: '101', coefficient: 5 },
          ],
        }),
      ),
    ).catch((e: unknown) => e)

    expect(error).toMatchObject({
      code: 'Unit.InvalidImport',
      details: [
        { property: 'fila 3', message: 'El tipo de unidad no es válido' },
        {
          property: 'fila 4',
          message: 'La unidad está repetida (ya aparece en la fila 2).',
        },
      ],
    })
    expect(repository.insert).not.toHaveBeenCalled()
  })

  it('rejects the file when the total exceeds 100%', async () => {
    const { handler, run, txManager, allowed } = setup([unit('101', 60)])

    await expect(
      run(allowed, () =>
        handler.handle(
          new ImportUnitsCommand({
            rows: [
              {
                type: 'APARTMENT',
                tower: 'Torre 1',
                number: '102',
                coefficient: 50,
              },
            ],
          }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Unit.CoefficientOverflow' })
    expect(txManager.run).not.toHaveBeenCalled()
  })

  it('ignores inactive units when computing the final sum', async () => {
    const inactive = unit('101', 60)
    inactive.deactivate()
    const { handler, run, allowed } = setup([inactive])

    const result = await run(allowed, () =>
      handler.handle(
        new ImportUnitsCommand({
          rows: [
            {
              type: 'APARTMENT',
              tower: 'Torre 1',
              number: '102',
              coefficient: 100,
            },
          ],
        }),
      ),
    )

    expect(result.totalCoefficient).toBe(100)
  })
})
