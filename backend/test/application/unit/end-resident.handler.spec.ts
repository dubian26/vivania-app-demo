import { EndResidentCommand } from '@/application/unit/end-resident.command'
import { EndResidentHandler } from '@/application/unit/end-resident.handler'
import { Unit } from '@/domain/unit/unit'
import type { UnitRepository } from '@/domain/unit/unit-repository'
import { startOfToday, UnitResident } from '@/domain/unit/unit-resident'
import { createTestContext, permission } from '../test-context'

const UNIT_ID = '0f8b5a3c-2d4e-4f6a-8b9c-1d2e3f4a5b6c'
const RESIDENT_ID = '7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d'
const DAY = 24 * 60 * 60 * 1000

const isoDay = (date: Date) => date.toISOString().slice(0, 10)

describe('EndResidentHandler', () => {
  function setup(startDate: Date | null = new Date('2024-01-15')) {
    const ctx = createTestContext()
    const unit = Unit.create({
      id: UNIT_ID,
      condominiumId: 'condo-1',
      type: 'APARTMENT',
      tower: '',
      number: '101',
      area: null,
      coefficient: 1,
    })
    const resident = UnitResident.create({
      id: RESIDENT_ID,
      unitId: UNIT_ID,
      userId: 'user-2',
      relation: 'TENANT',
      startDate,
    })
    const unitRepo = {
      findById: jest.fn().mockResolvedValue(unit),
      findResident: jest.fn().mockResolvedValue(resident),
      updateResident: jest.fn().mockResolvedValue(undefined),
    }
    const handler = new EndResidentHandler(
      ctx.validator,
      ctx.authService,
      unitRepo as unknown as UnitRepository,
    )
    const allowed = {
      permissions: [permission('/unidades/residentes')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, handler, unitRepo, resident, allowed }
  }

  const command = (endDate: string) =>
    new EndResidentCommand({
      unitId: UNIT_ID,
      residentId: RESIDENT_ID,
      endDate,
    })

  it('ends the link and keeps it as history', async () => {
    const { handler, run, unitRepo, resident, allowed } = setup()
    const today = isoDay(startOfToday())

    const result = await run(allowed, () => handler.handle(command(today)))

    expect(unitRepo.updateResident).toHaveBeenCalledWith(resident)
    expect(isoDay(resident.endDate!)).toBe(today)
    expect(result.message).toContain('historial')
  })

  it('schedules an end date in the future', async () => {
    const { handler, run, resident, allowed } = setup()
    const tomorrow = new Date(startOfToday().getTime() + DAY)

    const result = await run(allowed, () =>
      handler.handle(command(isoDay(tomorrow))),
    )

    expect(resident.isCurrent(startOfToday())).toBe(true)
    expect(result.message).toContain('programado')
  })

  it('rejects an end date before the start date', async () => {
    const { handler, run, unitRepo, allowed } = setup()

    await expect(
      run(allowed, () => handler.handle(command('2023-12-31'))),
    ).rejects.toMatchObject({ code: 'Unit.EndBeforeStart' })
    expect(unitRepo.updateResident).not.toHaveBeenCalled()
  })

  it('rejects a link that already ended', async () => {
    const { handler, run, resident, allowed } = setup()
    resident.end(new Date('2024-06-30'))

    await expect(
      run(allowed, () => handler.handle(command('2024-07-31'))),
    ).rejects.toMatchObject({ code: 'Unit.ResidentAlreadyEnded' })
  })

  it('does not reach units of another condominium', async () => {
    const { handler, run, unitRepo, allowed } = setup()
    unitRepo.findById.mockResolvedValue(null)

    await expect(
      run(allowed, () => handler.handle(command('2024-07-31'))),
    ).rejects.toMatchObject({ code: 'Unit.NotExists' })
    expect(unitRepo.findResident).not.toHaveBeenCalled()
  })

  it('requires the active condominium before the permission', async () => {
    const { handler, run, allowed } = setup()

    await expect(
      run({ ...allowed, condominiumId: null }, () =>
        handler.handle(command('2024-07-31')),
      ),
    ).rejects.toMatchObject({ code: 'Condominium.NotSelected' })
  })
})
