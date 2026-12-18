import { AddUsualAgendaItemsCommand } from '@/application/assembly/add-usual-agenda-items.command'
import { AddUsualAgendaItemsHandler } from '@/application/assembly/add-usual-agenda-items.handler'
import { DeleteAgendaItemCommand } from '@/application/assembly/delete-agenda-item.command'
import { DeleteAgendaItemHandler } from '@/application/assembly/delete-agenda-item.handler'
import { FinishAgendaItemCommand } from '@/application/assembly/finish-agenda-item.command'
import { FinishAgendaItemHandler } from '@/application/assembly/finish-agenda-item.handler'
import { ReorderAgendaCommand } from '@/application/assembly/reorder-agenda.command'
import { ReorderAgendaHandler } from '@/application/assembly/reorder-agenda.handler'
import { StartAgendaItemCommand } from '@/application/assembly/start-agenda-item.command'
import { StartAgendaItemHandler } from '@/application/assembly/start-agenda-item.handler'
import { TransitionAssemblyCommand } from '@/application/assembly/transition-assembly.command'
import { TransitionAssemblyHandler } from '@/application/assembly/transition-assembly.handler'
import type { AssemblyLiveService } from '@/application/assembly/assembly-live.service'
import type { AuditService } from '@/application/assembly/audit.service'
import type { QuorumService } from '@/application/assembly/quorum.service'
import type { VerificationService } from '@/application/assembly/verification.service'
import type { VotingService } from '@/application/assembly/voting.service'
import type { VotingRepository } from '@/domain/assembly/voting-repository'
import type { TxManager } from '@/base/contracts/tx-manager'
import {
  AgendaItem,
  type AgendaItemStatus,
} from '@/domain/assembly/agenda-item'
import type { AgendaRepository } from '@/domain/assembly/agenda-repository'
import {
  Assembly,
  type AssemblyStatus,
  type ConductStatus,
} from '@/domain/assembly/assembly'
import type { AssemblyEvent } from '@/domain/assembly/assembly-event'
import type { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { SecondCallService } from '@/application/assembly/second-call.service'
import { createTestContext, permission } from '../test-context'

const ASSEMBLY = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`

const makeAssembly = (status: AssemblyStatus, locked = false) =>
  Assembly.fromDB({
    id: ASSEMBLY,
    condominiumId: 'condo-1',
    type: 'ORDINARY',
    modality: 'IN_PERSON',
    scheduledAt: new Date('2099-03-15T00:00:00Z'),
    location: 'Salón comunal',
    status,
    convenedAt: new Date(),
    startedAt: null,
    finishedAt: null,
    agendaLockedAt: locked ? new Date() : null,
    secondCallOf: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

const item = (n: number, status: AgendaItemStatus = 'PENDING') =>
  AgendaItem.fromDB({
    id: uuid(n),
    assemblyId: ASSEMBLY,
    position: n,
    title: `Punto ${n}`,
    description: null,
    vote: null,
    status,
    startedAt: status === 'PENDING' ? null : new Date(),
    finishedAt: status === 'FINISHED' ? new Date() : null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

function setup(status: AssemblyStatus, items: AgendaItem[], locked = false) {
  const ctx = createTestContext()
  const assembly = makeAssembly(status, locked)
  const assemblies = {
    findById: jest.fn().mockResolvedValue(assembly),
    update: jest.fn().mockResolvedValue(undefined),
  }
  const agenda = {
    items,
    listByAssembly: jest.fn(() =>
      Promise.resolve([...items].sort((a, b) => a.position - b.position)),
    ),
    findById: jest.fn((_: string, id: string) =>
      Promise.resolve(items.find((i) => i.id === id) ?? null),
    ),
    update: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn().mockResolvedValue(undefined),
    savePositions: jest.fn().mockResolvedValue(undefined),
    insertMany: jest.fn().mockResolvedValue(undefined),
  }
  const logged: AssemblyEvent[] = []
  const events = {
    listByAssembly: jest.fn(() => Promise.resolve(logged)),
    insertMany: jest.fn((added: AssemblyEvent[]) => {
      logged.push(...added)
      return Promise.resolve()
    }),
  }
  // F4-04: the audit trail saves the log events and mirrors them.
  const audit = {
    events: jest.fn((added: AssemblyEvent[]) => events.insertMany(added)),
    record: jest.fn().mockResolvedValue(undefined),
  }
  const live = { notify: jest.fn() }
  const tx = { run: (work: () => Promise<unknown>) => work() } as TxManager
  const deps = [
    ctx.validator,
    ctx.authService,
    tx,
    assemblies as unknown as AssemblyRepository,
    agenda as unknown as AgendaRepository,
    audit as unknown as AuditService,
    live as unknown as AssemblyLiveService,
  ] as const
  const verifications = {
    current: jest.fn().mockResolvedValue(null),
    close: jest.fn(),
  }
  const quorum = {
    of: jest.fn().mockResolvedValue({
      presentPercent: 60,
      requiredPercent: 50,
      reached: true,
    }),
  }
  const votingService = { open: jest.fn().mockResolvedValue(null) }
  const votingRepository = {
    listByAssembly: jest.fn().mockResolvedValue([]),
  }
  const condominiums = { findById: jest.fn().mockResolvedValue(null) }
  const secondCalls = {
    prepare: jest.fn(),
    save: jest.fn(),
    announce: jest.fn(),
  }
  const transitionDeps = [
    ...deps,
    quorum as unknown as QuorumService,
    verifications as unknown as VerificationService,
    votingService as unknown as VotingService,
    condominiums as unknown as CondominiumRepository,
    secondCalls as unknown as SecondCallService,
  ] as const
  const finishDeps = [
    ...deps,
    votingRepository as unknown as VotingRepository,
  ] as const
  const as = <T>(paths: string[], work: () => Promise<T>) =>
    ctx.run(
      {
        permissions: paths.map((path) => permission(path)),
        condominiumId: 'condo-1',
      },
      work,
    )
  return {
    ...ctx,
    assembly,
    assemblies,
    agenda,
    logged,
    deps,
    transitionDeps,
    finishDeps,
    live,
    quorum,
    as,
  }
}

const CONDUCT = ['/asambleas/conducir']

describe('TransitionAssemblyHandler', () => {
  const transition = (s: ReturnType<typeof setup>, status: ConductStatus) =>
    s.as(CONDUCT, () =>
      new TransitionAssemblyHandler(...s.transitionDeps).handle(
        new TransitionAssemblyCommand({ id: ASSEMBLY, status }),
      ),
    )

  it('opens the registration and logs who did it', async () => {
    const s = setup('CONVENED', [])
    const result = await transition(s, 'REGISTRATION')

    expect(s.assembly.status).toBe('REGISTRATION')
    expect(result.message).toBe('Registro de asistencia abierto.')
    expect(s.logged).toEqual([
      expect.objectContaining({
        type: 'REGISTRATION_OPENED',
        userId: 'user-id',
        userName: 'Ana Pérez',
      }),
    ])
  })

  it('keeps the first start time when resuming', async () => {
    const s = setup('REGISTRATION', [])
    await transition(s, 'IN_PROGRESS')
    const started = s.assembly.startedAt
    await transition(s, 'SUSPENDED')
    await transition(s, 'IN_PROGRESS')

    expect(s.assembly.startedAt).toBe(started)
    expect(s.logged.map((e) => e.type)).toEqual([
      'STARTED',
      'SUSPENDED',
      'RESUMED',
    ])
  })

  it('does not start without quorum (F3-04, art. 45)', async () => {
    const s = setup('REGISTRATION', [])
    s.quorum.of.mockResolvedValue({
      presentPercent: 50,
      requiredPercent: 50,
      reached: false,
    })
    await expect(transition(s, 'IN_PROGRESS')).rejects.toMatchObject({
      code: 'Assembly.NoQuorum',
    })
    expect(s.assembly.status).toBe('REGISTRATION')
    expect(s.live.notify).not.toHaveBeenCalled()
  })

  it('starts with quorum and tells the open screens', async () => {
    const s = setup('REGISTRATION', [])
    await transition(s, 'IN_PROGRESS')
    expect(s.assembly.status).toBe('IN_PROGRESS')
    expect(s.live.notify).toHaveBeenCalledWith(s.assembly.id, 'assembly')
  })

  it('finishes without quorum from the registration', async () => {
    const s = setup('REGISTRATION', [])
    const result = await transition(s, 'FINISHED')

    expect(result.message).toBe('Asamblea finalizada sin quórum.')
    expect(s.assembly.finishedAt).not.toBeNull()
  })

  it('finishing ends the item in progress and keeps the rest', async () => {
    const items = [item(1, 'IN_PROGRESS'), item(2)]
    const s = setup('IN_PROGRESS', items)
    await transition(s, 'FINISHED')

    expect(items.map((i) => i.status)).toEqual(['FINISHED', 'PENDING'])
    expect(s.assembly.agendaLockedAt).not.toBeNull()
    expect(s.logged.map((e) => e.type)).toEqual(['ITEM_FINISHED', 'FINISHED'])
  })

  it('rejects a transition the life cycle does not allow', async () => {
    const s = setup('CONVENED', [])
    await expect(transition(s, 'IN_PROGRESS')).rejects.toMatchObject({
      code: 'Assembly.InvalidTransition',
    })
    expect(s.assemblies.update).not.toHaveBeenCalled()
  })

  it('requires the conduct permission', async () => {
    const s = setup('CONVENED', [])
    await expect(
      s.as(['/asambleas/editar'], () =>
        new TransitionAssemblyHandler(...s.transitionDeps).handle(
          new TransitionAssemblyCommand({
            id: ASSEMBLY,
            status: 'REGISTRATION',
          }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
  })
})

describe('Start and finish agenda items', () => {
  const start = (s: ReturnType<typeof setup>, n: number) =>
    s.as(CONDUCT, () =>
      new StartAgendaItemHandler(...s.deps).handle(
        new StartAgendaItemCommand({ assemblyId: ASSEMBLY, id: uuid(n) }),
      ),
    )
  const finish = (s: ReturnType<typeof setup>, n: number) =>
    s.as(CONDUCT, () =>
      new FinishAgendaItemHandler(...s.finishDeps).handle(
        new FinishAgendaItemCommand({ assemblyId: ASSEMBLY, id: uuid(n) }),
      ),
    )

  it('starts the first pending item and logs it', async () => {
    const items = [item(1), item(2)]
    const s = setup('IN_PROGRESS', items)
    await start(s, 1)

    expect(items[0].status).toBe('IN_PROGRESS')
    expect(s.logged[0]).toMatchObject({
      type: 'ITEM_STARTED',
      itemId: uuid(1),
      itemTitle: 'Punto 1',
    })
  })

  it('treats the items in order', async () => {
    const s = setup('IN_PROGRESS', [item(1), item(2)])
    await expect(start(s, 2)).rejects.toMatchObject({
      code: 'Assembly.AgendaItemOutOfOrder',
    })
  })

  it('treats one item at a time', async () => {
    const s = setup('IN_PROGRESS', [item(1, 'IN_PROGRESS'), item(2)])
    await expect(start(s, 2)).rejects.toMatchObject({
      code: 'Assembly.AgendaItemInProgress',
    })
  })

  it('needs the assembly in progress', async () => {
    const s = setup('SUSPENDED', [item(1)])
    await expect(start(s, 1)).rejects.toMatchObject({
      code: 'Assembly.NotInProgress',
    })
  })

  it('finishing the first item fixes the agenda (D-024)', async () => {
    const items = [item(1, 'IN_PROGRESS'), item(2)]
    const s = setup('IN_PROGRESS', items)
    const result = await finish(s, 1)

    expect(items[0].status).toBe('FINISHED')
    expect(s.assembly.agendaLockedAt).not.toBeNull()
    expect(s.assembly.agendaEditable).toBe(false)
    expect(result.message).toContain('queda fijo')
  })

  it('only finishes the item in progress', async () => {
    const s = setup('IN_PROGRESS', [item(1)])
    await expect(finish(s, 1)).rejects.toMatchObject({
      code: 'Assembly.AgendaItemNotInProgress',
    })
  })
})

describe('Agenda changes while the first item is in progress', () => {
  const EDIT = ['/asambleas/editar']

  it('cannot delete the item in progress', async () => {
    const s = setup('IN_PROGRESS', [item(1, 'IN_PROGRESS'), item(2)])
    const [validator, auth, tx, assemblies, agenda] = s.deps
    const handler = new DeleteAgendaItemHandler(
      validator, auth, tx, assemblies, agenda,
    )
    await expect(
      s.as(EDIT, () =>
        handler.handle(
          new DeleteAgendaItemCommand({ assemblyId: ASSEMBLY, id: uuid(1) }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.AgendaItemStarted' })
  })

  it('cannot move the item in progress', async () => {
    const s = setup('IN_PROGRESS', [item(1, 'IN_PROGRESS'), item(2)])
    const [validator, auth, tx, assemblies, agenda] = s.deps
    const handler = new ReorderAgendaHandler(
      validator, auth, tx, assemblies, agenda,
    )
    await expect(
      s.as(EDIT, () =>
        handler.handle(
          new ReorderAgendaCommand({
            assemblyId: ASSEMBLY,
            itemIds: [uuid(2), uuid(1)],
          }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.AgendaItemStarted' })
  })

  it('adds the usual items after the item in progress', async () => {
    const items = [item(1, 'IN_PROGRESS'), item(2)]
    const s = setup('IN_PROGRESS', items)
    const [validator, auth, tx, assemblies, agenda] = s.deps
    const handler = new AddUsualAgendaItemsHandler(
      validator, auth, tx, assemblies, agenda,
    )
    await s.as(EDIT, () =>
      handler.handle(new AddUsualAgendaItemsCommand(ASSEMBLY)),
    )

    const calls = s.agenda.insertMany.mock.calls as AgendaItem[][][]
    const added = calls[0][0]
    expect(items[0].position).toBe(1)
    expect(added[0].position).toBe(2)
    expect(items[1].position).toBe(added.length + 2)
  })

  it('locks every change once the first item finished', async () => {
    const s = setup('IN_PROGRESS', [item(1, 'FINISHED'), item(2)], true)
    const [validator, auth, tx, assemblies, agenda] = s.deps
    const handler = new DeleteAgendaItemHandler(
      validator, auth, tx, assemblies, agenda,
    )
    await expect(
      s.as(EDIT, () =>
        handler.handle(
          new DeleteAgendaItemCommand({ assemblyId: ASSEMBLY, id: uuid(2) }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.AgendaLocked' })
  })
})
