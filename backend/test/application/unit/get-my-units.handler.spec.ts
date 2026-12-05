import { GetMyUnitsHandler } from '@/application/unit/get-my-units.handler'
import { GetMyUnitsQuery } from '@/application/unit/get-my-units.query'
import { Condominium } from '@/domain/condominium/condominium'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { MyUnit, UnitRepository } from '@/domain/unit/unit-repository'
import { createTestContext, permission, userInfo } from '../test-context'

const myUnit = (
  number: string,
  relation: MyUnit['relation'],
  coefficient: number,
): MyUnit => ({
  id: `unit-${number}`,
  type: 'APARTMENT',
  tower: 'Torre 1',
  number,
  area: 60,
  coefficient,
  relation,
  startDate: null,
  others: [],
})

describe('GetMyUnitsHandler', () => {
  function setup() {
    const ctx = createTestContext()
    const condominium = Condominium.create({
      id: 'condo-1',
      name: 'Los Almendros',
      taxId: '900123456-1',
      address: 'Calle 45 # 12-30',
      city: 'Bogotá',
      phone: null,
      email: null,
    })
    const unitRepo = {
      listByUser: jest
        .fn()
        .mockResolvedValue([
          myUnit('101', 'OWNER', 2.735849),
          myUnit('102', 'OWNER', 2.264151),
          myUnit('103', 'TENANT', 2.264151),
        ]),
    }
    const condominiumRepo = {
      findById: jest.fn().mockResolvedValue(condominium),
    }
    const handler = new GetMyUnitsHandler(
      ctx.authService,
      unitRepo as unknown as UnitRepository,
      condominiumRepo as unknown as CondominiumRepository,
    )
    const allowed = {
      permissions: [permission('/mis-unidades/acceso')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, handler, unitRepo, allowed }
  }

  it('lists the units of the current user', async () => {
    const { handler, run, unitRepo, allowed } = setup()

    const result = await run(allowed, () =>
      handler.handle(new GetMyUnitsQuery()),
    )

    expect(unitRepo.listByUser).toHaveBeenCalledWith('condo-1', userInfo.id)
    expect(result.units).toHaveLength(3)
    expect(result.condominium.name).toBe('Los Almendros')
    expect(result.rules.quorumPercent).toBe(50)
  })

  it('adds up only the coefficients of the owned units', async () => {
    const { handler, run, allowed } = setup()

    const result = await run(allowed, () =>
      handler.handle(new GetMyUnitsQuery()),
    )

    expect(result.ownedCoefficient).toBe(5)
  })

  it('asks for the condominium before checking the permission', async () => {
    const { handler, run, allowed } = setup()

    const work = run({ ...allowed, condominiumId: null }, () =>
      handler.handle(new GetMyUnitsQuery()),
    )

    await expect(work).rejects.toMatchObject({
      code: 'Condominium.NotSelected',
    })
  })

  it('rejects members without the permission', async () => {
    const { handler, run, unitRepo, allowed } = setup()

    const work = run({ ...allowed, permissions: [] }, () =>
      handler.handle(new GetMyUnitsQuery()),
    )

    await expect(work).rejects.toThrow()
    expect(unitRepo.listByUser).not.toHaveBeenCalled()
  })
})
