import { UpdateRulesCommand } from '@/application/condominium/update-rules.command'
import { UpdateRulesHandler } from '@/application/condominium/update-rules.handler'
import { Condominium } from '@/domain/condominium/condominium'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { createTestContext, permission } from '../test-context'

describe('UpdateRulesHandler', () => {
  function setup() {
    const ctx = createTestContext()
    const condominium = Condominium.create({
      id: 'condo-1',
      name: 'Los Almendros',
      taxId: '900123456-1',
      address: 'Calle 1',
      city: 'Bogotá',
      phone: null,
      email: null,
    })
    const repository = {
      findById: jest.fn().mockResolvedValue(condominium),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const handler = new UpdateRulesHandler(
      ctx.validator,
      ctx.authService,
      repository as unknown as CondominiumRepository,
    )
    const allowed = {
      permissions: [permission('/reglamento/editar')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, handler, repository, condominium, allowed }
  }

  const rules = {
    quorumPercent: 50,
    qualifiedMajorityPercent: 70,
    maxProxiesPerPerson: 2,
    votingBasis: 'COEFFICIENT' as const,
    delinquentCanVote: true,
    ordinaryNoticeDays: 15,
    extraordinaryNoticeDays: 10,
    saturdayIsBusinessDay: true,
  }

  it('updates the rules of the active condominium', async () => {
    const { handler, run, repository, condominium, allowed } = setup()

    await run(allowed, () =>
      handler.handle(
        new UpdateRulesCommand({ ...rules, quorumPercent: 33.33 }),
      ),
    )

    expect(repository.findById).toHaveBeenCalledWith('condo-1')
    expect(condominium.rules()).toEqual({ ...rules, quorumPercent: 33.33 })
    expect(repository.update).toHaveBeenCalledWith(condominium)
  })

  it('requires the qualified majority to be above 50%', async () => {
    const { handler, run, repository, allowed } = setup()

    await expect(
      run(allowed, () =>
        handler.handle(
          new UpdateRulesCommand({
            ...rules,
            qualifiedMajorityPercent: 50,
          }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Condominium.InvalidRules' })
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('rejects percentages with more than two decimals', async () => {
    const { handler, run, allowed } = setup()

    await expect(
      run(allowed, () =>
        handler.handle(
          new UpdateRulesCommand({
            ...rules,
            quorumPercent: 50.123,
          }),
        ),
      ),
    ).rejects.toThrow()
  })

  it('keeps the ordinary notice at the 15 days of art. 39', async () => {
    const { handler, run, allowed } = setup()

    await expect(
      run(allowed, () =>
        handler.handle(
          new UpdateRulesCommand({ ...rules, ordinaryNoticeDays: 10 }),
        ),
      ),
    ).rejects.toThrow(/al menos 15 días/)
  })
})
