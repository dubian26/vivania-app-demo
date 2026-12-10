import { FileStorage } from '@/base/contracts/file-storage'
import { Validator } from '@/base/contracts/validator'
import { Command, Query, RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import {
  checkUpload,
  cleanFileName,
  type UploadedFile,
} from '@/base/models/upload'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import {
  AssemblyProxy,
  AssemblyProxyRepository,
  type ProxyHolder,
  type ProxyOrigin,
  type ProxyStatus,
} from '@/domain/assembly/assembly-proxy'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { totalCoefficient } from '@/domain/assembly/assembly-roll'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { ProxyError } from '@/domain/assembly/proxy-error'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { UserRepository } from '@/domain/user/user-repository'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import type { DownloadResult } from './assembly-document.handlers'

// F2-08: proxies (poderes), D-026. The owner grants one in the app or the
// administration registers the signed document; the administration
// approves or rejects it, within the limit of the rules.

/** Proxies are registered once convened and until the assembly starts. */
const PROXY_STATUSES_OPEN = ['CONVENED', 'REGISTRATION']

const holderSchema = {
  holderName: z
    .string()
    .trim()
    .min(5, 'El nombre del apoderado es obligatorio')
    .max(101, 'El nombre del apoderado es demasiado largo'),
  holderDocument: z
    .string()
    .trim()
    .regex(/^\d{5,12}$/, 'La cédula debe tener entre 5 y 12 dígitos'),
  holderEmail: z.email({ message: 'El correo del apoderado no es válido' }),
}

const grantSchema = z.object({ assemblyId: uuidCheck(), ...holderSchema })
const registerSchema = grantSchema.extend({ grantorUserId: uuidCheck() })
const refSchema = z.object({ assemblyId: uuidCheck(), id: uuidCheck() })
const reviewSchema = refSchema.extend({
  decision: z.enum(['APPROVE', 'REJECT'], {
    message: 'La decisión no es válida',
  }),
  reason: z
    .string()
    .trim()
    .max(300, 'El motivo es demasiado largo')
    .nullable()
    .default(null),
})

interface RollOwnerUnits {
  userId: string
  fullName: string
  email: string
  units: string[]
  coefficient: number
}

/** Owners of the frozen roll with their units and coefficient. */
async function rollOwners(
  rollRepository: AssemblyRollRepository,
  assemblyId: string,
) {
  const units = await rollRepository.listRoll(assemblyId)
  const owners = new Map<string, RollOwnerUnits & { raw: number[] }>()
  for (const unit of units) {
    const name = unit.tower ? `${unit.tower} - ${unit.number}` : unit.number
    for (const owner of unit.owners) {
      const entry = owners.get(owner.userId) ?? {
        ...owner,
        units: [],
        coefficient: 0,
        raw: [],
      }
      entry.units.push(name)
      entry.raw.push(unit.coefficient)
      owners.set(owner.userId, entry)
    }
  }
  return new Map(
    [...owners].map(([id, { raw, ...owner }]) => [
      id,
      {
        ...owner,
        coefficient: totalCoefficient(raw.map((c) => ({ coefficient: c }))),
      },
    ]),
  )
}

async function loadAssembly(
  authService: AuthService,
  repository: AssemblyRepository,
  assemblyId: string,
  path?: '/asambleas/acceso' | '/asambleas/editar',
) {
  const condominiumId = authService.requireCondominiumId()
  if (path) authService.authorizedTo(path)
  const assembly = await repository.findById(condominiumId, assemblyId)
  if (!assembly) throw AssemblyError.NotExists()
  return assembly
}

// --- Register (shared by the owner and the administration) ----------------

interface RegisterInput {
  assembly: Assembly
  grantorUserId: string
  holderName: string
  holderDocument: string
  holderEmail: string
  origin: ProxyOrigin
  file: UploadedFile | null
}

@Injectable()
export class ProxyRegistrar {
  constructor(
    private readonly fileStorage: FileStorage,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly userRepository: UserRepository,
  ) {}

  async register(input: RegisterInput): Promise<IdResult> {
    const { assembly } = input
    if (!PROXY_STATUSES_OPEN.includes(assembly.status)) {
      throw ProxyError.Closed()
    }

    const owners = await rollOwners(this.rollRepository, assembly.id)
    const grantor = owners.get(input.grantorUserId)
    if (!grantor) throw ProxyError.NotOwner()

    const email = input.holderEmail.trim().toLowerCase()
    if (email === grantor.email.toLowerCase()) throw ProxyError.SelfGrant()
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const active = proxies.some(
      (proxy) => proxy.grantorUserId === grantor.userId && proxy.isActive,
    )
    if (active) throw ProxyError.AlreadyGranted()

    const id = randomUUID()
    let file: AssemblyProxy['file'] = null
    if (input.file) {
      const type = checkUpload(input.file)
      const key =
        `condominiums/${assembly.condominiumId}/assemblies/${assembly.id}/` +
        `proxies/${id}`
      await this.fileStorage.put(key, input.file.data, type)
      file = {
        key,
        name: cleanFileName(input.file.fileName, type),
        contentType: type,
      }
    }

    const holderUser = await this.userRepository.findByEmail(email)
    if (holderUser?.id === grantor.userId) throw ProxyError.SelfGrant()
    const proxy = AssemblyProxy.create({
      id,
      assemblyId: assembly.id,
      grantorUserId: grantor.userId,
      grantorName: grantor.fullName,
      holder: {
        userId: holderUser?.id ?? null,
        name: input.holderName,
        document: input.holderDocument,
        email,
      },
      origin: input.origin,
      file,
    })
    await this.proxyRepository.insert(proxy)

    return {
      id,
      message: 'Poder registrado. Queda pendiente de aprobación.',
    }
  }
}

// --- List -----------------------------------------------------------------

export interface ProxyResult {
  id: string
  grantorUserId: string
  grantorName: string
  grantorUnits: string[]
  grantorCoefficient: number
  holder: ProxyHolder
  status: ProxyStatus
  origin: ProxyOrigin
  file: { name: string; contentType: string } | null
  reviewedAt: Date | null
  rejectReason: string | null
  createdAt: Date
}

export interface ProxiesResult {
  assemblyId: string
  /** False outside Convened / In registration. */
  open: boolean
  maxProxiesPerPerson: number | null
  proxies: ProxyResult[]
  /** Owners of the roll without a pending or approved proxy. */
  availableGrantors: Omit<RollOwnerUnits, 'email'>[]
}

export class ListProxiesQuery extends Query<ProxiesResult> {
  readonly handlerType = ListProxiesHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly assemblyId: string) {
    super()
  }
}

@Injectable()
export class ListProxiesHandler implements RequestHandler<
  ListProxiesQuery,
  ProxiesResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) {}

  async handle(request: ListProxiesQuery): Promise<ProxiesResult> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      id,
      '/asambleas/acceso',
    )
    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()

    const owners = await rollOwners(this.rollRepository, assembly.id)
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const withProxy = new Set(
      proxies.filter((p) => p.isActive).map((p) => p.grantorUserId),
    )

    return {
      assemblyId: assembly.id,
      open: PROXY_STATUSES_OPEN.includes(assembly.status),
      maxProxiesPerPerson: condominium.rules().maxProxiesPerPerson,
      proxies: proxies.map((proxy) => {
        const props = proxy.toDB()
        const owner = owners.get(props.grantorUserId)
        return {
          id: props.id,
          grantorUserId: props.grantorUserId,
          grantorName: props.grantorName,
          grantorUnits: owner?.units ?? [],
          grantorCoefficient: owner?.coefficient ?? 0,
          holder: props.holder,
          status: props.status,
          origin: props.origin,
          file: props.file
            ? { name: props.file.name, contentType: props.file.contentType }
            : null,
          reviewedAt: props.reviewedAt,
          rejectReason: props.rejectReason,
          createdAt: props.createdAt,
        }
      }),
      availableGrantors: [...owners.values()]
        .filter((owner) => !withProxy.has(owner.userId))
        .map(({ userId, fullName, units, coefficient }) => ({
          userId,
          fullName,
          units,
          coefficient,
        }))
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'es')),
    }
  }
}

// --- Register by the administration ---------------------------------------

export interface RegisterProxyDTO {
  assemblyId: string
  grantorUserId: string
  holderName: string
  holderDocument: string
  holderEmail: string
  file: UploadedFile | null
}

export class RegisterProxyCommand extends Command<IdResult> {
  readonly handlerType = RegisterProxyHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly input: RegisterProxyDTO) {
    super()
  }
}

@Injectable()
export class RegisterProxyHandler implements RequestHandler<
  RegisterProxyCommand,
  IdResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly registrar: ProxyRegistrar,
  ) {}

  async handle(request: RegisterProxyCommand): Promise<IdResult> {
    const input = this.validator.parse(registerSchema, request.input)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      input.assemblyId,
      '/asambleas/editar',
    )
    return this.registrar.register({
      ...input,
      assembly,
      origin: 'ADMIN',
      file: request.input.file,
    })
  }
}

// --- Granted by the owner -------------------------------------------------

export type GrantProxyDTO = Omit<RegisterProxyDTO, 'grantorUserId'>

export class GrantProxyCommand extends Command<IdResult> {
  readonly handlerType = GrantProxyHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly input: GrantProxyDTO) {
    super()
  }
}

/** Any owner of the roll may grant their own proxy; no permission path. */
@Injectable()
export class GrantProxyHandler implements RequestHandler<
  GrantProxyCommand,
  IdResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly registrar: ProxyRegistrar,
  ) {}

  async handle(request: GrantProxyCommand): Promise<IdResult> {
    const input = this.validator.parse(grantSchema, request.input)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      input.assemblyId,
    )
    return this.registrar.register({
      ...input,
      assembly,
      grantorUserId: this.authService.currentUser().id,
      origin: 'OWNER',
      file: request.input.file,
    })
  }
}

// --- Revoked by the owner -------------------------------------------------

export class RevokeProxyCommand extends Command<IdResult> {
  readonly handlerType = RevokeProxyHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly assemblyId: string) {
    super()
  }
}

@Injectable()
export class RevokeProxyHandler implements RequestHandler<
  RevokeProxyCommand,
  IdResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) {}

  async handle(request: RevokeProxyCommand): Promise<IdResult> {
    const id = this.validator.parse(uuidCheck(), request.assemblyId)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      id,
    )
    if (!PROXY_STATUSES_OPEN.includes(assembly.status)) {
      throw ProxyError.Closed()
    }
    const userId = this.authService.currentUser().id
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const mine = proxies.find(
      (proxy) => proxy.grantorUserId === userId && proxy.isActive,
    )
    if (!mine) throw ProxyError.NotActive()

    mine.revoke()
    await this.proxyRepository.update(mine)
    return { id: mine.id, message: 'Poder revocado.' }
  }
}

// --- Review by the administration -----------------------------------------

export interface ReviewProxyDTO {
  assemblyId: string
  id: string
  decision: 'APPROVE' | 'REJECT'
  reason?: string | null
}

export class ReviewProxyCommand extends Command<IdResult> {
  readonly handlerType = ReviewProxyHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly input: ReviewProxyDTO) {
    super()
  }
}

@Injectable()
export class ReviewProxyHandler implements RequestHandler<
  ReviewProxyCommand,
  IdResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) {}

  async handle(request: ReviewProxyCommand): Promise<IdResult> {
    const input = this.validator.parse(reviewSchema, request.input)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      input.assemblyId,
      '/asambleas/editar',
    )
    if (!PROXY_STATUSES_OPEN.includes(assembly.status)) {
      throw ProxyError.Closed()
    }
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const proxy = proxies.find((item) => item.id === input.id)
    if (!proxy) throw ProxyError.NotExists()
    if (proxy.status !== 'PENDING') throw ProxyError.NotPending(proxy.status)

    const reviewer = this.authService.currentUser().id
    if (input.decision === 'REJECT') {
      proxy.reject(reviewer, input.reason ?? '')
      await this.proxyRepository.update(proxy)
      return { id: proxy.id, message: 'Poder rechazado.' }
    }

    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    if (!condominium) throw CondominiumError.NotExists()
    const max = condominium.rules().maxProxiesPerPerson
    const held = proxies.filter(
      (item) => item.status === 'APPROVED' && item.heldBy(proxy.holder),
    ).length
    if (max !== null && held >= max) throw ProxyError.LimitReached(max)

    proxy.approve(reviewer)
    await this.proxyRepository.update(proxy)
    return { id: proxy.id, message: 'Poder aprobado.' }
  }
}

// --- Signed document ------------------------------------------------------

export class DownloadProxyFileQuery extends Query<DownloadResult> {
  readonly handlerType = DownloadProxyFileHandler
  readonly behaviorTypes = [LoggingBehavior]
  constructor(readonly input: { assemblyId: string; id: string }) {
    super()
  }
}

/** The scan carries the identity document: editors only. */
@Injectable()
export class DownloadProxyFileHandler implements RequestHandler<
  DownloadProxyFileQuery,
  DownloadResult
> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly fileStorage: FileStorage,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
  ) {}

  async handle(request: DownloadProxyFileQuery): Promise<DownloadResult> {
    const input = this.validator.parse(refSchema, request.input)
    const assembly = await loadAssembly(
      this.authService,
      this.assemblyRepository,
      input.assemblyId,
      '/asambleas/editar',
    )
    const proxy = await this.proxyRepository.findById(assembly.id, input.id)
    if (!proxy) throw ProxyError.NotExists()
    if (!proxy.file) throw ProxyError.NoFile()
    const stored = await this.fileStorage.get(proxy.file.key)
    if (!stored) throw ProxyError.NoFile()
    return {
      fileName: proxy.file.name,
      contentType: proxy.file.contentType,
      data: stored.data,
    }
  }
}
