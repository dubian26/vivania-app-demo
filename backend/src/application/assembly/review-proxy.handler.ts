import { EmailService } from '@/base/contracts/email-service'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { ProxyError } from '@/domain/assembly/proxy-error'
import { CondominiumError } from '@/domain/condominium/condominium-error'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import {
  PROXY_STATUSES_OPEN,
  reviewProxySchema,
} from './assembly-proxy.schema'
import { AttendeeQrService } from './attendee-qr.service'
import { proxyApprovedEmail } from './proxy-approved-email'
import type { ReviewProxyCommand } from './review-proxy.command'

/**
 * F2-08: the administration approves or rejects a pending proxy. The
 * limit of the rules counts the approved proxies of the same holder.
 */
@Injectable()
export class ReviewProxyHandler
  implements RequestHandler<ReviewProxyCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly condominiumRepository: CondominiumRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly qrService: AttendeeQrService,
    private readonly emailService: EmailService,
  ) { }

  async handle(request: ReviewProxyCommand): Promise<IdResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/editar')
    const input = this.validator.parse(reviewProxySchema, request.input)

    const assembly = await this.assemblyRepository.findById(
      condominiumId,
      input.assemblyId,
    )
    if (!assembly) throw AssemblyError.NotExists()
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

    // F2-10: the holder gets the link to their QR. A failed e-mail does
    // not undo the approval; the holder with an account sees it in the
    // app too.
    const { holder } = proxy
    const { token } = this.qrService.issue(
      assembly,
      holder.userId
        ? { kind: 'user', userId: holder.userId }
        : { kind: 'holder', document: holder.document },
    )
    const qrUrl = new URL(
      `/asistencia/${token}`,
      process.env.FRONTEND_URL || 'http://localhost:5173',
    )
    const email = proxyApprovedEmail(
      condominium.name,
      assembly,
      holder.name,
      proxy.toDB().grantorName,
      qrUrl.toString(),
    )
    await this.emailService
      .send(holder.email, email.subject, email.html)
      .catch(() => undefined)
    return { id: proxy.id, message: 'Poder aprobado.' }
  }
}
