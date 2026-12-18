import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { totalCoefficient } from '@/domain/assembly/assembly-roll'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { QR_STATUSES } from '@/domain/assembly/attendee'
import { MinutesReviewRepository } from '@/domain/assembly/minutes-review-repository'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { PROXY_STATUSES_OPEN } from './assembly-proxy.schema'
import { AttendeeQrService } from './attendee-qr.service'
import type {
  GetMyAssemblyQuery,
  MyAssemblyResult,
} from './get-my-assembly.query'
import { loadMyAssembly } from './my-assembly-access'
import { rollOwners } from './proxy-roll'

/**
 * F2-11: the assembly as the owner or holder sees it: agenda, documents,
 * their units, the proxy they granted, the proxies they hold and their
 * personal QR (F2-10).
 */
@Injectable()
export class GetMyAssemblyHandler
  implements RequestHandler<GetMyAssemblyQuery, MyAssemblyResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly documentRepository: AssemblyDocumentRepository,
    private readonly qrService: AttendeeQrService,
    private readonly reviewRepository: MinutesReviewRepository,
  ) { }

  async handle(request: GetMyAssemblyQuery): Promise<MyAssemblyResult> {
    const assemblyId = this.validator.parse(uuidCheck(), request.assemblyId)
    const { assembly, attendance } = await loadMyAssembly(
      {
        authService: this.authService,
        assemblyRepository: this.assemblyRepository,
        rollRepository: this.rollRepository,
        proxyRepository: this.proxyRepository,
      },
      assemblyId)
    const user = this.authService.currentUser()

    const condominium = await this.condominiumRepository.findById(
      assembly.condominiumId,
    )
    const agenda = await this.agendaRepository.listByAssembly(assembly.id)
    const documents = await this.documentRepository.listByAssembly(
      assembly.id,
    )
    const owners = await rollOwners(this.rollRepository, assembly.id)

    const showQr = QR_STATUSES.includes(assembly.status)
    const qr =
      showQr && attendance.enabled
        ? this.qrService.issue(assembly, { kind: 'user', userId: user.id })
        : null
    const granted = attendance.granted?.toDB() ?? null
    const review = await this.reviewRepository.find(assembly.id)
    const signer =
      review?.signers.find((candidate) => candidate.userId === user.id) ??
      null

    return {
      id: assembly.id,
      condominiumName: condominium?.name ?? '',
      type: assembly.type,
      scheduledAt: assembly.scheduledAt,
      location: assembly.location,
      status: assembly.status,
      secondCallOf: assembly.secondCallOf,
      agenda: agenda.map((item) => ({
        position: item.position,
        title: item.title,
        voted: item.vote !== null,
      })),
      documents: documents.map(({ id, title, fileName, size }) => ({
        id,
        title,
        fileName,
        size,
      })),
      units: attendance.units.map(({ type, tower, number, coefficient }) => ({
        type,
        tower,
        number,
        coefficient,
      })),
      coefficient: totalCoefficient(attendance.units),
      grantedProxy: granted && {
        id: granted.id,
        status: granted.status,
        origin: granted.origin,
        holderName: granted.holder.name,
        holderEmail: granted.holder.email,
      },
      heldProxies: attendance.held.map((proxy) => {
        const props = proxy.toDB()
        const owner = owners.get(props.grantorUserId)
        return {
          id: props.id,
          status: props.status,
          grantorName: props.grantorName,
          units: owner?.units ?? [],
          coefficient: owner?.coefficient ?? 0,
        }
      }),
      proxiesOpen: PROXY_STATUSES_OPEN.includes(assembly.status),
      qr,
      noQrReason: showQr ? attendance.reason : 'CLOSED',
      minutes: {
        published: review?.status === 'APPROVED',
        inReview: review?.status === 'IN_REVIEW',
        role: signer?.role ?? null,
        approvedAt: signer?.approvedAt ?? null,
      },
    }
  }
}
