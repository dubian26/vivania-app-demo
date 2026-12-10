import {
  GrantProxyCommand,
  GrantProxyHandler,
  ProxyRegistrar,
  RegisterProxyCommand,
  RegisterProxyHandler,
  ReviewProxyCommand,
  ReviewProxyHandler,
  RevokeProxyCommand,
  RevokeProxyHandler,
} from '@/application/assembly/assembly-proxy.handlers'
import type { FileStorage } from '@/base/contracts/file-storage'
import { Assembly, type AssemblyStatus } from '@/domain/assembly/assembly'
import {
  AssemblyProxy,
  type AssemblyProxyRepository,
} from '@/domain/assembly/assembly-proxy'
import type { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { RollUnit } from '@/domain/assembly/assembly-roll'
import type { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import type { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import type { UserRepository } from '@/domain/user/user-repository'
import { createTestContext, permission } from '../test-context'

const ASSEMBLY = '7c9e6679-7425-40de-944b-e07fc1f90ae7'
const ANA = '11111111-1111-4111-8111-111111111111'
const LUIS = '22222222-2222-4222-8222-222222222222'

const assembly = (status: AssemblyStatus = 'CONVENED') =>
  Assembly.fromDB({
    id: ASSEMBLY,
    condominiumId: 'condo-1',
    type: 'ORDINARY',
    modality: 'IN_PERSON',
    scheduledAt: new Date('2099-03-15T00:00:00Z'),
    location: 'Salón comunal',
    status,
    convenedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  })

const roll: RollUnit[] = [
  {
    id: 'r1',
    assemblyId: ASSEMBLY,
    unitId: 'u1',
    type: 'APARTMENT',
    tower: '1',
    number: '101',
    coefficient: 60,
    owners: [{ userId: ANA, fullName: 'Ana Gómez', email: 'ana@x.co' }],
  },
  {
    id: 'r2',
    assemblyId: ASSEMBLY,
    unitId: 'u2',
    type: 'APARTMENT',
    tower: '1',
    number: '102',
    coefficient: 40,
    owners: [{ userId: LUIS, fullName: 'Luis Díaz', email: 'luis@x.co' }],
  },
]

const holder = {
  holderName: 'Marta Ruiz',
  holderDocument: '52123456',
  holderEmail: 'Marta@X.co',
}

class FakeProxies {
  items: AssemblyProxy[] = []
  listByAssembly = jest.fn(() => Promise.resolve([...this.items]))
  findById = jest.fn((_: string, id: string) =>
    Promise.resolve(this.items.find((p) => p.id === id) ?? null),
  )
  insert = jest.fn((proxy: AssemblyProxy) => {
    this.items.push(proxy)
    return Promise.resolve()
  })
  update = jest.fn(() => Promise.resolve())
}

function setup(
  paths = ['/asambleas/editar'],
  status: AssemblyStatus = 'CONVENED',
  userId = 'admin-1',
) {
  const ctx = createTestContext()
  const proxies = new FakeProxies()
  const put = jest.fn().mockResolvedValue(undefined)
  const storage = { put } as unknown as FileStorage
  const assemblies = {
    findById: jest.fn().mockResolvedValue(assembly(status)),
  } as unknown as AssemblyRepository
  const rolls = {
    listRoll: jest.fn().mockResolvedValue(roll),
  } as unknown as AssemblyRollRepository
  const users = {
    findByEmail: jest.fn().mockResolvedValue(null),
  } as unknown as UserRepository
  const condominiums = {
    findById: jest.fn().mockResolvedValue({
      rules: () => ({ maxProxiesPerPerson: 1 }),
    }),
  } as unknown as CondominiumRepository
  const repo = proxies as unknown as AssemblyProxyRepository
  const registrar = new ProxyRegistrar(storage, rolls, repo, users)
  const allowed = {
    permissions: paths.map((path) => permission(path)),
    condominiumId: 'condo-1',
    userInfo: {
      id: userId,
      email: 'x@x.co',
      firstName: 'X',
      lastName: 'Y',
      roleId: null,
    },
  }
  const register = new RegisterProxyHandler(
    ctx.validator,
    ctx.authService,
    assemblies,
    registrar,
  )
  const grant = new GrantProxyHandler(
    ctx.validator,
    ctx.authService,
    assemblies,
    registrar,
  )
  const review = new ReviewProxyHandler(
    ctx.validator,
    ctx.authService,
    assemblies,
    condominiums,
    repo,
  )
  const revoke = new RevokeProxyHandler(
    ctx.validator,
    ctx.authService,
    assemblies,
    repo,
  )
  return { ...ctx, proxies, put, register, grant, review, revoke, allowed }
}

const registerFor = (s: ReturnType<typeof setup>, grantorUserId: string) =>
  s.run(s.allowed, () =>
    s.register.handle(
      new RegisterProxyCommand({
        assemblyId: ASSEMBLY,
        grantorUserId,
        ...holder,
        file: null,
      }),
    ),
  )

describe('proxies (F2-08)', () => {
  it('registers a pending proxy for an owner of the roll', async () => {
    const s = setup()

    const result = await registerFor(s, ANA)

    const proxy = s.proxies.items[0].toDB()
    expect(proxy).toMatchObject({
      grantorUserId: ANA,
      grantorName: 'Ana Gómez',
      status: 'PENDING',
      origin: 'ADMIN',
      holder: { email: 'marta@x.co', document: '52123456', userId: null },
    })
    expect(result.message).toContain('pendiente')
  })

  it('stores the signed document in the private storage', async () => {
    const s = setup()
    const pdf = Buffer.concat([Buffer.from('%PDF'), Buffer.alloc(20)])

    await s.run(s.allowed, () =>
      s.register.handle(
        new RegisterProxyCommand({
          assemblyId: ASSEMBLY,
          grantorUserId: ANA,
          ...holder,
          file: {
            fileName: 'poder firmado.pdf',
            contentType: 'application/pdf',
            data: pdf,
            truncated: false,
          },
        }),
      ),
    )

    expect(s.put).toHaveBeenCalledWith(
      expect.stringMatching(
        /^condominiums\/condo-1\/assemblies\/.+\/proxies\//,
      ),
      pdf,
      'application/pdf',
    )
    expect(s.proxies.items[0].file?.name).toBe('poder firmado.pdf')
  })

  it('rejects a grantor outside the roll and a second active proxy', async () => {
    const s = setup()
    await expect(
      registerFor(s, '33333333-3333-4333-8333-333333333333'),
    ).rejects.toMatchObject({ code: 'Proxy.NotOwner' })

    await registerFor(s, ANA)
    await expect(registerFor(s, ANA)).rejects.toMatchObject({
      code: 'Proxy.AlreadyGranted',
    })
  })

  it('does not let the owner be their own holder', async () => {
    const s = setup()
    await expect(
      s.run(s.allowed, () =>
        s.register.handle(
          new RegisterProxyCommand({
            assemblyId: ASSEMBLY,
            grantorUserId: ANA,
            ...holder,
            holderEmail: 'ANA@x.co',
            file: null,
          }),
        ),
      ),
    ).rejects.toMatchObject({ code: 'Proxy.SelfGrant' })
  })

  it('only works while the assembly is convened or in registration', async () => {
    const s = setup(['/asambleas/editar'], 'DRAFT')
    await expect(registerFor(s, ANA)).rejects.toMatchObject({
      code: 'Proxy.Closed',
    })
  })

  it('lets an owner grant and revoke their own proxy', async () => {
    const s = setup([], 'CONVENED', LUIS)

    await s.run(s.allowed, () =>
      s.grant.handle(
        new GrantProxyCommand({ assemblyId: ASSEMBLY, ...holder, file: null }),
      ),
    )
    expect(s.proxies.items[0].toDB()).toMatchObject({
      grantorUserId: LUIS,
      origin: 'OWNER',
    })

    await s.run(s.allowed, () =>
      s.revoke.handle(new RevokeProxyCommand(ASSEMBLY)),
    )
    expect(s.proxies.items[0].status).toBe('REVOKED')
  })

  it('applies the limit of the rules when approving', async () => {
    const s = setup()
    await registerFor(s, ANA)
    await registerFor(s, LUIS)
    const [first, second] = s.proxies.items

    const review = (id: string) =>
      s.run(s.allowed, () =>
        s.review.handle(
          new ReviewProxyCommand({
            assemblyId: ASSEMBLY,
            id,
            decision: 'APPROVE',
          }),
        ),
      )
    await review(first.id)
    expect(first.status).toBe('APPROVED')
    // Same holder (same identity document): the rules allow only one.
    await expect(review(second.id)).rejects.toMatchObject({
      code: 'Proxy.LimitReached',
    })
    await expect(review(first.id)).rejects.toMatchObject({
      code: 'Proxy.NotPending',
    })
  })

  it('records the reason of a rejection', async () => {
    const s = setup()
    await registerFor(s, ANA)
    const proxy = s.proxies.items[0]

    await s.run(s.allowed, () =>
      s.review.handle(
        new ReviewProxyCommand({
          assemblyId: ASSEMBLY,
          id: proxy.id,
          decision: 'REJECT',
          reason: ' Firma ilegible ',
        }),
      ),
    )
    expect(proxy.toDB()).toMatchObject({
      status: 'REJECTED',
      rejectReason: 'Firma ilegible',
      reviewedBy: 'admin-1',
    })
  })

  it('requires the edit permission to register', async () => {
    const s = setup(['/asambleas/acceso'])
    await expect(registerFor(s, ANA)).rejects.toMatchObject({
      code: 'Auth.NoAutorizado',
    })
  })
})
