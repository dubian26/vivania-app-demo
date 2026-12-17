import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { shortHash, verifyAudit } from '@/domain/assembly/audit'
import { AuditRepository } from '@/domain/assembly/audit-repository'
import type {
  AssemblyAuditResult,
  GetAssemblyAuditQuery,
} from './get-assembly-audit.query'

/**
 * F4-04 (D-039): the audit trail of an assembly, oldest first, with the
 * check of its hash chain. It shows who voted what, so it has its own
 * permission.
 */
@Injectable()
export class GetAssemblyAuditHandler
  implements RequestHandler<GetAssemblyAuditQuery, AssemblyAuditResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly auditRepository: AuditRepository,
  ) { }

  async handle(request: GetAssemblyAuditQuery): Promise<AssemblyAuditResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/auditoria')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    const entries = await this.auditRepository.listByAssembly(assembly.id)
    const check = verifyAudit(assembly.id, entries)
    const last = entries.at(-1)
    return {
      intact: check.ok,
      brokenAt: check.brokenAt,
      lastHash: last?.hash ?? null,
      entries: entries.map((entry) => ({
        seq: entry.seq,
        kind: entry.kind,
        at: entry.at,
        actorName: entry.actorName,
        attendeeName: entry.attendeeName,
        device: shortHash(entry.deviceHash),
        userAgent: entry.userAgent,
        detail: entry.detail,
        hash: entry.hash,
      })),
    }
  }
}
