import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import {
  CODE_SLOT_MS,
  codeFor,
  slotOf,
  VERIFICATION_MS,
} from '@/domain/assembly/verification'
import { VerificationError } from '@/domain/assembly/verification-error'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import { randomBytes, randomUUID } from 'node:crypto'
import { AssemblyLiveService } from './assembly-live.service'
import type {
  CloseVerificationCommand,
  GetVerificationCodeQuery,
  ListVerificationsQuery,
  OpenVerificationCommand,
  VerificationCodeResult,
  VerificationsResult,
} from './verification.commands'
import { verificationView } from './verification.result'
import { VerificationService } from './verification.service'

type Path = '/asambleas/conducir' | '/asambleas/acceso'

/** Shared by the verification handlers: tenant, permission, assembly. */
@Injectable()
export class VerificationAccess {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
  ) { }

  async load(assemblyId: string, path: Path): Promise<Assembly> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo(path)
    const id = this.validator.parse(uuidCheck(), assemblyId)
    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    return assembly
  }
}

/** F3-06 (D-032): the moderator launches a presence check. */
@Injectable()
export class OpenVerificationHandler
  implements RequestHandler<OpenVerificationCommand, IdResult> {
  constructor(
    private readonly access: VerificationAccess,
    private readonly authService: AuthService,
    private readonly service: VerificationService,
    private readonly repository: VerificationRepository,
    private readonly live: AssemblyLiveService,
  ) { }

  async handle(request: OpenVerificationCommand): Promise<IdResult> {
    const assembly = await this.access.load(
      request.assemblyId,
      '/asambleas/conducir',
    )
    if (assembly.status !== 'IN_PROGRESS') {
      throw VerificationError.NotInProgress()
    }
    const now = new Date()
    const list = await this.service.list(assembly, now)
    if (list.some((v) => v.closedAt === null)) {
      throw VerificationError.AlreadyOpen()
    }
    const user = this.authService.currentUser()
    const id = randomUUID()
    const number = list.length + 1
    await this.repository.insert({
      id,
      assemblyId: assembly.id,
      number,
      secret: randomBytes(32).toString('hex'),
      openedBy: user.id,
      openedByName: `${user.firstName} ${user.lastName}`.trim(),
      openedAt: now,
      closesAt: new Date(now.getTime() + VERIFICATION_MS),
      closedAt: null,
      result: null,
    })
    this.live.notify(assembly.id)
    return {
      id,
      message:
        `Verificación ${number} abierta: los asistentes tienen 2 minutos ` +
        'para escanear el QR de la sala.',
    }
  }
}

/** F3-06: the moderator ends the verification before the 2 minutes. */
@Injectable()
export class CloseVerificationHandler
  implements RequestHandler<CloseVerificationCommand, IdResult> {
  constructor(
    private readonly access: VerificationAccess,
    private readonly service: VerificationService,
  ) { }

  async handle(request: CloseVerificationCommand): Promise<IdResult> {
    const assembly = await this.access.load(
      request.input.assemblyId,
      '/asambleas/conducir',
    )
    const current = await this.service.current(assembly)
    if (!current || current.id !== request.input.id) {
      throw VerificationError.NotOpen()
    }
    await this.service.close(assembly, current, new Date())
    return {
      id: current.id,
      message: `Verificación ${current.number} cerrada.`,
    }
  }
}

/** F3-14: the open verification and the history with its results. */
@Injectable()
export class ListVerificationsHandler
  implements RequestHandler<ListVerificationsQuery, VerificationsResult> {
  constructor(
    private readonly access: VerificationAccess,
    private readonly service: VerificationService,
    private readonly repository: VerificationRepository,
  ) { }

  async handle(request: ListVerificationsQuery): Promise<VerificationsResult> {
    const assembly = await this.access.load(
      request.assemblyId,
      '/asambleas/acceso',
    )
    const list = await this.service.list(assembly)
    const open = list.find((v) => v.closedAt === null) ?? null
    const confirmed = open
      ? (await this.repository.confirmedIds(open.id)).size
      : 0
    return {
      current: open && verificationView(open, confirmed),
      history: list
        .filter((v) => v.closedAt !== null)
        .reverse()
        .map((v) => verificationView(v, 0)),
    }
  }
}

/** F3-06: code of the room QR right now. Only for who conducts. */
@Injectable()
export class GetVerificationCodeHandler
  implements RequestHandler<GetVerificationCodeQuery, VerificationCodeResult> {
  constructor(
    private readonly access: VerificationAccess,
    private readonly service: VerificationService,
    private readonly repository: VerificationRepository,
  ) { }

  async handle(
    request: GetVerificationCodeQuery,
  ): Promise<VerificationCodeResult> {
    const assembly = await this.access.load(
      request.assemblyId,
      '/asambleas/conducir',
    )
    const now = new Date()
    const current = await this.service.current(assembly, now)
    if (!current) throw VerificationError.NotOpen()
    const slot = slotOf(now)
    const confirmed = await this.repository.confirmedIds(current.id)
    return {
      verificationId: current.id,
      number: current.number,
      code: codeFor(current.secret, slot),
      slotEndsAt: new Date((slot + 1) * CODE_SLOT_MS),
      closesAt: current.closesAt,
      confirmed: confirmed.size,
    }
  }
}
