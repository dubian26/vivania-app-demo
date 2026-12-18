import { ConveneAssemblyCommand } from '@/application/assembly/convene-assembly.command'
import { ConveneAssemblyHandler } from '@/application/assembly/convene-assembly.handler'
import { ConvocationService } from '@/application/assembly/convocation.service'
import { ResendNoticesCommand } from '@/application/assembly/resend-notices.command'
import { ResendNoticesHandler } from '@/application/assembly/resend-notices.handler'
import type { TxManager } from '@/base/contracts/tx-manager'
import type { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import type { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { Assembly, type AssemblyType } from '@/domain/assembly/assembly'
import type { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type {
  AssemblyNotice,
  RollUnit,
} from '@/domain/assembly/assembly-roll'
import {
  lastDayToConvene,
  noticeDaysUntil,
} from '@/domain/assembly/assembly-roll'
import type { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type {
  RollSource,
  UnitRepository,
} from '@/domain/unit/unit-repository'
import { createTestContext, permission } from '../test-context'

const ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const DAY = 24 * 60 * 60 * 1000

const assembly = (daysAhead = 30, type: AssemblyType = 'ORDINARY') =>
  Assembly.fromDB({
    id: ID,
    condominiumId: 'condo-1',
    type,
    modality: 'IN_PERSON',
    scheduledAt: new Date(Date.now() + daysAhead * DAY),
    location: 'Salón comunal',
    status: 'DRAFT',
    convenedAt: null,
    startedAt: null,
    finishedAt: null,
    agendaLockedAt: null,
    secondCallOf: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

const ana = { userId: 'u-ana', fullName: 'Ana Gómez', email: 'ana@x.co' }
const luis = { userId: 'u-luis', fullName: 'Luis Díaz', email: 'luis@x.co' }

const source = (
  number: string,
  coefficient: number,
  owners: RollSource['owners'],
): RollSource => ({
  unitId: `unit-${number}`,
  type: 'APARTMENT',
  tower: '1',
  number,
  coefficient,
  owners,
})

function setup(paths = ['/asambleas/convocar']) {
  const ctx = createTestContext()
  const assemblies = {
    findById: jest.fn().mockResolvedValue(assembly()),
    update: jest.fn().mockResolvedValue(undefined),
  }
  const condominiums = {
    findById: jest.fn().mockResolvedValue({
      name: 'Los Almendros',
      rules: () => ({ ordinaryNoticeDays: 15, extraordinaryNoticeDays: 5 }),
    }),
  }
  const units = {
    listRollSources: jest.fn().mockResolvedValue([
      source('101', 60, [ana]),
      source('102', 30, [ana, luis]),
      source('103', 10, []),
    ]),
  }
  const agenda = { listByAssembly: jest.fn().mockResolvedValue([]) }
  const documents = {
    listByAssembly: jest.fn().mockResolvedValue([{ title: 'Presupuesto' }]),
  }
  const roll = {
    insertRoll: jest.fn().mockResolvedValue(undefined),
    saveNotices: jest.fn().mockResolvedValue(undefined),
    listNotices: jest.fn().mockResolvedValue([]),
  }
  const email = {
    send: jest.fn().mockResolvedValue({
      accepted: true,
      messageId: 'msg-1',
      error: null,
    }),
  }
  const tx = { run: (work: () => Promise<unknown>) => work() } as TxManager
  const convocation = new ConvocationService(email)
  const handler = new ConveneAssemblyHandler(
    ctx.validator,
    ctx.authService,
    tx,
    assemblies as unknown as AssemblyRepository,
    condominiums as unknown as CondominiumRepository,
    units as unknown as UnitRepository,
    agenda as unknown as AgendaRepository,
    roll as unknown as AssemblyRollRepository,
    convocation,
    documents as unknown as AssemblyDocumentRepository,
  )
  const resend = new ResendNoticesHandler(
    ctx.validator,
    ctx.authService,
    assemblies as unknown as AssemblyRepository,
    condominiums as unknown as CondominiumRepository,
    agenda as unknown as AgendaRepository,
    roll as unknown as AssemblyRollRepository,
    convocation,
    documents as unknown as AssemblyDocumentRepository,
  )
  const allowed = {
    permissions: paths.map((path) => permission(path)),
    condominiumId: 'condo-1',
  }
  return {
    ...ctx, handler, resend, assemblies, units, roll, email, allowed,
  }
}

const convene = (s: ReturnType<typeof setup>) =>
  s.run(s.allowed, () => s.handler.handle(new ConveneAssemblyCommand(ID)))

describe('ConveneAssemblyHandler', () => {
  it('freezes the roll and e-mails each owner once', async () => {
    const s = setup()

    const result = await convene(s)

    const saved = (s.assemblies.update.mock.calls[0] as Assembly[])[0]
    expect(saved.status).toBe('CONVENED')
    const roll = (s.roll.insertRoll.mock.calls[0] as RollUnit[][])[0]
    expect(roll.map((u) => [u.number, u.coefficient, u.owners.length]))
      .toEqual([['101', 60, 1], ['102', 30, 2], ['103', 10, 0]])
    expect(roll.every((u) => u.assemblyId === ID)).toBe(true)

    expect(s.email.send).toHaveBeenCalledTimes(2)
    const html = (s.email.send.mock.calls[0] as string[])[2]
    expect(html).toContain('Presupuesto')
    const notices = (s.roll.saveNotices.mock.calls[0] as AssemblyNotice[][])[0]
    expect(notices.map((n) => [n.email, n.status, n.messageId])).toEqual([
      ['ana@x.co', 'SENT', 'msg-1'],
      ['luis@x.co', 'SENT', 'msg-1'],
    ])
    expect(result.message).toBe(
      'Asamblea convocada. Convocatoria enviada a 2 de 2 propietarios.',
    )
  })

  it('keeps the convening when an e-mail fails', async () => {
    const s = setup()
    s.email.send
      .mockResolvedValueOnce({ accepted: true, messageId: 'm', error: null })
      .mockResolvedValueOnce({
        accepted: false,
        messageId: null,
        error: 'Buzón inexistente',
      })

    const result = await convene(s)

    expect(s.assemblies.update).toHaveBeenCalled()
    const notices = (s.roll.saveNotices.mock.calls[0] as AssemblyNotice[][])[0]
    expect(notices[1]).toMatchObject({
      status: 'FAILED',
      error: 'Buzón inexistente',
      attempts: 1,
    })
    expect(result.message).toContain('1 de 2')
  })

  it('requires the notice days of the rules', async () => {
    const s = setup()
    s.assemblies.findById.mockResolvedValue(assembly(10))

    await expect(convene(s)).rejects.toMatchObject({
      code: 'Assembly.NoticeTooShort',
    })
    expect(s.assemblies.update).not.toHaveBeenCalled()
  })

  it('uses the extraordinary notice for an extraordinary one', async () => {
    const s = setup()
    s.assemblies.findById.mockResolvedValue(assembly(10, 'EXTRAORDINARY'))

    await convene(s)
    expect(s.assemblies.update).toHaveBeenCalled()
  })

  it('does not freeze a roll with pending coefficients', async () => {
    const s = setup()
    s.units.listRollSources.mockResolvedValue([
      source('101', 100, [ana]),
      source('102', 0, [luis]),
    ])

    await expect(convene(s)).rejects.toMatchObject({
      code: 'Assembly.PendingCoefficients',
    })
    expect(s.roll.insertRoll).not.toHaveBeenCalled()
  })

  it('needs at least one active unit', async () => {
    const s = setup()
    s.units.listRollSources.mockResolvedValue([])

    await expect(convene(s)).rejects.toMatchObject({
      code: 'Assembly.EmptyRoll',
    })
  })

  it('cannot convene twice', async () => {
    const s = setup()
    const convened = assembly()
    convened.transitionTo('CONVENED')
    s.assemblies.findById.mockResolvedValue(convened)

    await expect(convene(s)).rejects.toMatchObject({
      code: 'Assembly.InvalidTransition',
    })
  })

  it('cannot convene an assembly whose date passed', async () => {
    const s = setup()
    s.assemblies.findById.mockResolvedValue(assembly(-1))

    await expect(convene(s)).rejects.toMatchObject({
      code: 'Assembly.DateInPast',
    })
  })

  it('requires the convene permission', async () => {
    const s = setup(['/asambleas/editar'])

    await expect(convene(s)).rejects.toMatchObject({
      code: 'Auth.NoAutorizado',
    })
  })
})

describe('ResendNoticesHandler', () => {
  it('sends again only the failed notices', async () => {
    const s = setup()
    const convened = assembly()
    convened.transitionTo('CONVENED')
    s.assemblies.findById.mockResolvedValue(convened)
    const base = {
      assemblyId: ID,
      messageId: null,
      sentAt: new Date(),
    }
    s.roll.listNotices.mockResolvedValue([
      { ...base, id: 'n1', ...ana, status: 'SENT', error: null, attempts: 1 },
      { ...base, id: 'n2', ...luis, status: 'FAILED', error: 'x', attempts: 1 },
    ])

    await s.run(s.allowed, () =>
      s.resend.handle(new ResendNoticesCommand(ID)),
    )

    expect(s.email.send).toHaveBeenCalledTimes(1)
    expect(s.email.send).toHaveBeenCalledWith(
      'luis@x.co',
      expect.any(String),
      expect.any(String),
    )
    const saved = (s.roll.saveNotices.mock.calls[0] as AssemblyNotice[][])[0]
    expect(saved).toEqual([
      expect.objectContaining({ id: 'n2', status: 'SENT', attempts: 2 }),
    ])
  })

  it('fails when nothing failed', async () => {
    const s = setup()
    const convened = assembly()
    convened.transitionTo('CONVENED')
    s.assemblies.findById.mockResolvedValue(convened)

    await expect(
      s.run(s.allowed, () => s.resend.handle(new ResendNoticesCommand(ID))),
    ).rejects.toMatchObject({ code: 'Assembly.NoFailedNotices' })
  })
})

describe('notice days (Colombia calendar)', () => {
  it('counts calendar days in Colombia', () => {
    // 11 p. m. in Bogotá of March 1 is already March 2 in UTC.
    const now = new Date('2099-03-02T04:00:00Z')
    const scheduledAt = new Date('2099-03-16T14:00:00Z')
    expect(noticeDaysUntil(scheduledAt, now)).toBe(15)
    expect(lastDayToConvene(scheduledAt, 15)).toBe('2099-03-01')
  })
})
