import { ConveneAssemblyCommand } from '@/application/assembly/convene-assembly.command'
import { ConveneAssemblyHandler } from '@/application/assembly/convene-assembly.handler'
import { CreateAssemblyCommand } from '@/application/assembly/create-assembly.command'
import { CreateAssemblyHandler } from '@/application/assembly/create-assembly.handler'
import { UpdateAssemblyCommand } from '@/application/assembly/update-assembly.command'
import { UpdateAssemblyHandler } from '@/application/assembly/update-assembly.handler'
import { Assembly } from '@/domain/assembly/assembly'
import type { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { createTestContext, permission } from '../test-context'

const ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7'

const draft = (scheduledAt = new Date('2099-03-15T00:00:00Z')) =>
  Assembly.fromDB({
    id: ID,
    condominiumId: 'condo-1',
    type: 'ORDINARY',
    modality: 'IN_PERSON',
    scheduledAt,
    location: 'Salón comunal',
    status: 'DRAFT',
    convenedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  })

function setup(paths: string[]) {
  const ctx = createTestContext()
  const repository = {
    findById: jest.fn().mockResolvedValue(draft()),
    insert: jest.fn().mockResolvedValue(undefined),
    update: jest.fn().mockResolvedValue(undefined),
  }
  const repo = repository as unknown as AssemblyRepository
  const allowed = {
    permissions: paths.map((path) => permission(path)),
    condominiumId: 'condo-1',
  }
  return { ...ctx, repository, repo, allowed }
}

const input = {
  type: 'EXTRAORDINARY' as const,
  date: '2099-03-15',
  time: '19:30',
  location: ' Salón comunal ',
}

describe('CreateAssemblyHandler', () => {
  it('creates a draft in Colombia time in the active condominium', async () => {
    const { run, repository, repo, allowed, validator, authService } = setup([
      '/asambleas/nuevo',
    ])
    const handler = new CreateAssemblyHandler(validator, authService, repo)

    await run(allowed, () => handler.handle(new CreateAssemblyCommand(input)))

    const saved = (repository.insert.mock.calls[0] as Assembly[])[0]
    expect(saved.condominiumId).toBe('condo-1')
    expect(saved.status).toBe('DRAFT')
    expect(saved.modality).toBe('IN_PERSON')
    expect(saved.location).toBe('Salón comunal')
    // 19:30 in Bogotá (UTC-5) is 00:30 UTC of the next day.
    expect(saved.scheduledAt.toISOString()).toBe('2099-03-16T00:30:00.000Z')
  })

  it('requires the create permission', async () => {
    const { run, repository, repo, validator, authService } = setup([])
    const handler = new CreateAssemblyHandler(validator, authService, repo)

    await expect(
      run({ condominiumId: 'condo-1' }, () =>
        handler.handle(new CreateAssemblyCommand(input)),
      ),
    ).rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
    expect(repository.insert).not.toHaveBeenCalled()
  })

  it('requires an active condominium', async () => {
    const { run, allowed, repo, validator, authService } = setup([
      '/asambleas/nuevo',
    ])
    const handler = new CreateAssemblyHandler(validator, authService, repo)

    await expect(
      run({ ...allowed, condominiumId: null }, () =>
        handler.handle(new CreateAssemblyCommand(input)),
      ),
    ).rejects.toMatchObject({ code: 'Condominium.NotSelected' })
  })

  it('rejects a date that already passed', async () => {
    const { run, allowed, repo, validator, authService } = setup([
      '/asambleas/nuevo',
    ])
    const handler = new CreateAssemblyHandler(validator, authService, repo)
    const past = { ...input, date: '2020-01-10' }

    await expect(
      run(allowed, () => handler.handle(new CreateAssemblyCommand(past))),
    ).rejects.toMatchObject({ code: 'Assembly.DateInPast' })
  })
})

describe('UpdateAssemblyHandler', () => {
  it('edits a draft', async () => {
    const { run, repository, repo, allowed, validator, authService } = setup([
      '/asambleas/editar',
    ])
    const handler = new UpdateAssemblyHandler(validator, authService, repo)

    await run(allowed, () =>
      handler.handle(new UpdateAssemblyCommand({ ...input, id: ID })),
    )

    expect(repository.findById).toHaveBeenCalledWith('condo-1', ID)
    const saved = (repository.update.mock.calls[0] as Assembly[])[0]
    expect(saved.type).toBe('EXTRAORDINARY')
  })

  it('refuses to edit a convened assembly', async () => {
    const { run, repository, repo, allowed, validator, authService } = setup([
      '/asambleas/editar',
    ])
    const convened = draft()
    convened.transitionTo('CONVENED')
    repository.findById.mockResolvedValue(convened)
    const handler = new UpdateAssemblyHandler(validator, authService, repo)

    await expect(
      run(allowed, () =>
        handler.handle(new UpdateAssemblyCommand({ ...input, id: ID })),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.NotDraft' })
    expect(repository.update).not.toHaveBeenCalled()
  })

  it('answers NotExists for an assembly of another condominium', async () => {
    const { run, repository, repo, allowed, validator, authService } = setup([
      '/asambleas/editar',
    ])
    repository.findById.mockResolvedValue(null)
    const handler = new UpdateAssemblyHandler(validator, authService, repo)

    await expect(
      run(allowed, () =>
        handler.handle(new UpdateAssemblyCommand({ ...input, id: ID })),
      ),
    ).rejects.toMatchObject({ code: 'Assembly.NotExists' })
  })
})

describe('ConveneAssemblyHandler', () => {
  it('moves a draft to convened', async () => {
    const { run, repository, repo, allowed, validator, authService } = setup([
      '/asambleas/convocar',
    ])
    const handler = new ConveneAssemblyHandler(validator, authService, repo)

    await run(allowed, () => handler.handle(new ConveneAssemblyCommand(ID)))

    const saved = (repository.update.mock.calls[0] as Assembly[])[0]
    expect(saved.status).toBe('CONVENED')
    expect(saved.convenedAt).toBeInstanceOf(Date)
  })

  it('cannot convene twice', async () => {
    const { run, repository, repo, allowed, validator, authService } = setup([
      '/asambleas/convocar',
    ])
    const convened = draft()
    convened.transitionTo('CONVENED')
    repository.findById.mockResolvedValue(convened)
    const handler = new ConveneAssemblyHandler(validator, authService, repo)

    await expect(
      run(allowed, () => handler.handle(new ConveneAssemblyCommand(ID))),
    ).rejects.toMatchObject({ code: 'Assembly.InvalidTransition' })
  })

  it('cannot convene an assembly whose date passed', async () => {
    const { run, repository, repo, allowed, validator, authService } = setup([
      '/asambleas/convocar',
    ])
    repository.findById.mockResolvedValue(draft(new Date('2020-01-01')))
    const handler = new ConveneAssemblyHandler(validator, authService, repo)

    await expect(
      run(allowed, () => handler.handle(new ConveneAssemblyCommand(ID))),
    ).rejects.toMatchObject({ code: 'Assembly.DateInPast' })
  })

  it('requires the convene permission', async () => {
    const { run, repo, validator, authService } = setup(['/asambleas/editar'])
    const handler = new ConveneAssemblyHandler(validator, authService, repo)

    await expect(
      run({ condominiumId: 'condo-1' }, () =>
        handler.handle(new ConveneAssemblyCommand(ID)),
      ),
    ).rejects.toMatchObject({ code: 'Auth.NoAutorizado' })
  })
})
