import { AddUsualAgendaItemsCommand } from '@/application/assembly/add-usual-agenda-items.command'
import { AddUsualAgendaItemsHandler } from '@/application/assembly/add-usual-agenda-items.handler'
import { CreateAgendaItemCommand } from '@/application/assembly/create-agenda-item.command'
import { CreateAgendaItemHandler } from '@/application/assembly/create-agenda-item.handler'
import { DeleteAgendaItemCommand } from '@/application/assembly/delete-agenda-item.command'
import { DeleteAgendaItemHandler } from '@/application/assembly/delete-agenda-item.handler'
import { GetAgendaHandler } from '@/application/assembly/get-agenda.handler'
import { GetAgendaQuery } from '@/application/assembly/get-agenda.query'
import { ReorderAgendaCommand } from '@/application/assembly/reorder-agenda.command'
import { ReorderAgendaHandler } from '@/application/assembly/reorder-agenda.handler'
import { UpdateAgendaItemCommand } from '@/application/assembly/update-agenda-item.command'
import { UpdateAgendaItemHandler } from '@/application/assembly/update-agenda-item.handler'
import type { TxManager } from '@/base/contracts/tx-manager'
import { AgendaItem } from '@/domain/assembly/agenda-item'
import type { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { Assembly, type AssemblyStatus } from '@/domain/assembly/assembly'
import type { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { createTestContext, permission } from '../test-context'

const ASSEMBLY = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`

const assembly = (status: AssemblyStatus = 'DRAFT') =>
  Assembly.fromDB({
    id: ASSEMBLY,
    condominiumId: 'condo-1',
    type: 'ORDINARY',
    modality: 'IN_PERSON',
    scheduledAt: new Date('2099-03-15T00:00:00Z'),
    location: 'Salón comunal',
    status,
    convenedAt: null,
    startedAt: null,
    finishedAt: null,
    agendaLockedAt: null,
    secondCallOf: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

const item = (n: number, title = `Punto ${n}`) =>
  AgendaItem.fromDB({
    id: uuid(n),
    assemblyId: ASSEMBLY,
    position: n,
    title,
    description: null,
    vote: null,
    status: 'PENDING' as const,
    startedAt: null,
    finishedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

/** In-memory agenda so handlers can be checked by the final state. */
class FakeAgenda {
  items: AgendaItem[] = []
  listByAssembly = jest.fn(() =>
    Promise.resolve([...this.items].sort((a, b) => a.position - b.position)),
  )
  findById = jest.fn((_: string, id: string) =>
    Promise.resolve(this.items.find((i) => i.id === id) ?? null),
  )
  insert = jest.fn((i: AgendaItem) => {
    this.items.push(i)
    return Promise.resolve()
  })
  update = jest.fn(() => Promise.resolve())
  delete = jest.fn((_: string, id: string) => {
    this.items = this.items.filter((i) => i.id !== id)
    return Promise.resolve()
  })
  savePositions = jest.fn(() => Promise.resolve())
  insertMany = jest.fn((added: AgendaItem[]) => {
    this.items.push(...added)
    return Promise.resolve()
  })
  titles = async () =>
    (await this.listByAssembly()).map((i) => `${i.position}. ${i.title}`)
}

function setup(paths: string[], status: AssemblyStatus = 'DRAFT') {
  const ctx = createTestContext()
  const agenda = new FakeAgenda()
  const assemblies = {
    findById: jest.fn().mockResolvedValue(assembly(status)),
  } as unknown as AssemblyRepository
  const condominiums = {
    findById: jest.fn().mockResolvedValue({
      rules: () => ({ qualifiedMajorityPercent: 70 }),
    }),
  } as unknown as CondominiumRepository
  const tx = { run: (work: () => Promise<unknown>) => work() } as TxManager
  const repo = agenda as unknown as AgendaRepository
  const allowed = {
    permissions: paths.map((path) => permission(path)),
    condominiumId: 'condo-1',
  }
  return { ...ctx, agenda, assemblies, condominiums, tx, repo, allowed }
}

describe('CreateAgendaItemHandler', () => {
  it('adds a voted item at the end of the agenda', async () => {
    const s = setup(['/asambleas/editar'])
    s.agenda.items = [item(1)]
    const handler = new CreateAgendaItemHandler(
      s.validator, s.authService, s.assemblies, s.repo,
    )

    await s.run(s.allowed, () =>
      handler.handle(new CreateAgendaItemCommand({
        assemblyId: ASSEMBLY,
        title: ' Reforma del reglamento ',
        description: '  ',
        vote: { question: '¿Aprueba la reforma?', majority: 'QUALIFIED' },
      })),
    )

    const added = s.agenda.items[1]
    expect(added.position).toBe(2)
    expect(added.title).toBe('Reforma del reglamento')
    expect(added.description).toBeNull()
    expect(added.vote).toEqual({
      question: '¿Aprueba la reforma?',
      majority: 'QUALIFIED',
      options: [],
      secret: false,
    })
    expect(added.toResult().options).toEqual(['YES', 'NO', 'ABSTAIN'])
  })

  it('still adds items after convening, at the opening', async () => {
    const s = setup(['/asambleas/editar'], 'CONVENED')
    const handler = new CreateAgendaItemHandler(
      s.validator, s.authService, s.assemblies, s.repo,
    )

    await s.run(s.allowed, () =>
      handler.handle(new CreateAgendaItemCommand({
        assemblyId: ASSEMBLY,
        title: 'Varios',
      })),
    )
    expect(s.agenda.items).toHaveLength(1)
  })

  it('rejects changes once the assembly is finished', async () => {
    const s = setup(['/asambleas/editar'], 'FINISHED')
    const handler = new CreateAgendaItemHandler(
      s.validator, s.authService, s.assemblies, s.repo,
    )

    await expect(
      s.run(s.allowed, () =>
        handler.handle(new CreateAgendaItemCommand({
          assemblyId: ASSEMBLY,
          title: 'Varios',
        })),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.AgendaLocked' })
    expect(s.agenda.insert).not.toHaveBeenCalled()
  })

  it('requires the edit permission', async () => {
    const s = setup(['/asambleas/acceso'])
    const handler = new CreateAgendaItemHandler(
      s.validator, s.authService, s.assemblies, s.repo,
    )

    await expect(
      s.run(s.allowed, () =>
        handler.handle(new CreateAgendaItemCommand({
          assemblyId: ASSEMBLY,
          title: 'Varios',
        })),
      ),
    ).rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
  })
})

describe('GetAgendaHandler', () => {
  it('returns the ordered items, the edit flag and the rules', async () => {
    const s = setup(['/asambleas/acceso'], 'FINISHED')
    s.agenda.items = [item(2), item(1)]
    const handler = new GetAgendaHandler(
      s.validator, s.authService, s.assemblies, s.repo, s.condominiums,
    )

    const result = await s.run(s.allowed, () =>
      handler.handle(new GetAgendaQuery(ASSEMBLY)),
    )

    expect(result.editable).toBe(false)
    expect(result.qualifiedMajorityPercent).toBe(70)
    expect(result.items.map((i) => i.position)).toEqual([1, 2])
    expect(result.items[0].options).toEqual([])
  })
})

describe('UpdateAgendaItemHandler', () => {
  it('rejects an item of another assembly', async () => {
    const s = setup(['/asambleas/editar'])
    const handler = new UpdateAgendaItemHandler(
      s.validator, s.authService, s.assemblies, s.repo,
    )

    await expect(
      s.run(s.allowed, () =>
        handler.handle(new UpdateAgendaItemCommand({
          assemblyId: ASSEMBLY,
          id: uuid(9),
          title: 'Varios',
        })),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.AgendaItemNotExists' })
  })
})

describe('DeleteAgendaItemHandler', () => {
  it('removes the item and renumbers the rest', async () => {
    const s = setup(['/asambleas/editar'])
    s.agenda.items = [item(1), item(2), item(3)]
    const handler = new DeleteAgendaItemHandler(
      s.validator, s.authService, s.tx, s.assemblies, s.repo,
    )

    await s.run(s.allowed, () =>
      handler.handle(new DeleteAgendaItemCommand({
        assemblyId: ASSEMBLY,
        id: uuid(2),
      })),
    )

    expect(await s.agenda.titles()).toEqual(['1. Punto 1', '2. Punto 3'])
  })
})

describe('ReorderAgendaHandler', () => {
  it('saves the new order', async () => {
    const s = setup(['/asambleas/editar'])
    s.agenda.items = [item(1), item(2), item(3)]
    const handler = new ReorderAgendaHandler(
      s.validator, s.authService, s.tx, s.assemblies, s.repo,
    )

    await s.run(s.allowed, () =>
      handler.handle(new ReorderAgendaCommand({
        assemblyId: ASSEMBLY,
        itemIds: [uuid(3), uuid(1), uuid(2)],
      })),
    )

    expect(await s.agenda.titles()).toEqual([
      '1. Punto 3',
      '2. Punto 1',
      '3. Punto 2',
    ])
  })

  it.each([
    ['a missing item', [uuid(1), uuid(2)]],
    ['a repeated item', [uuid(1), uuid(1), uuid(2)]],
    ['a foreign item', [uuid(1), uuid(2), uuid(9)]],
  ])('rejects an order with %s', async (_, itemIds) => {
    const s = setup(['/asambleas/editar'])
    s.agenda.items = [item(1), item(2), item(3)]
    const handler = new ReorderAgendaHandler(
      s.validator, s.authService, s.tx, s.assemblies, s.repo,
    )

    await expect(
      s.run(s.allowed, () =>
        handler.handle(new ReorderAgendaCommand({
          assemblyId: ASSEMBLY,
          itemIds,
        })),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.AgendaOrderMismatch' })
  })
})

describe('AddUsualAgendaItemsHandler', () => {
  it('puts the missing usual items first', async () => {
    const s = setup(['/asambleas/editar'])
    s.agenda.items = [
      item(1, 'Informe de gestión'),
      item(2, 'VERIFICACION DEL QUORUM'),
    ]
    const handler = new AddUsualAgendaItemsHandler(
      s.validator, s.authService, s.tx, s.assemblies, s.repo,
    )

    const result = await s.run(s.allowed, () =>
      handler.handle(new AddUsualAgendaItemsCommand(ASSEMBLY)),
    )

    expect(result.message).toBe('Se agregaron 3 puntos habituales.')
    expect(await s.agenda.titles()).toEqual([
      '1. Lectura y aprobación del orden del día',
      '2. Elección de presidente y secretario de la asamblea',
      '3. Elección de la comisión verificadora del acta',
      '4. Informe de gestión',
      '5. VERIFICACION DEL QUORUM',
    ])
    const approval = s.agenda.items.find((i) => i.position === 1)!
    expect(approval.vote?.majority).toBe('SIMPLE')
  })

  it('fails when every usual item is present', async () => {
    const s = setup(['/asambleas/editar'])
    const handler = new AddUsualAgendaItemsHandler(
      s.validator, s.authService, s.tx, s.assemblies, s.repo,
    )
    await s.run(s.allowed, () =>
      handler.handle(new AddUsualAgendaItemsCommand(ASSEMBLY)),
    )

    await expect(
      s.run(s.allowed, () =>
        handler.handle(new AddUsualAgendaItemsCommand(ASSEMBLY)),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.UsualItemsPresent' })
  })
})
