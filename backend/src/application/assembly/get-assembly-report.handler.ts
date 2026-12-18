import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { uuidCheck } from '@/base/util/zod-custom-schemas'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { MinutesReviewRepository } from '@/domain/assembly/minutes-review-repository'
import {
  REPORT_CONTENT_TYPE,
  ReportRenderer,
} from './assembly-report'
import type { FileResult } from './file-result'
import type { GetAssemblyReportQuery } from './get-assembly-report.query'
import { MinutesService } from './minutes.service'

/**
 * F4-06 (D-042): attendance, presence checks, agenda and voting results
 * of a finished assembly as an .xlsx, from the same data as the minutes.
 */
@Injectable()
export class GetAssemblyReportHandler
  implements RequestHandler<GetAssemblyReportQuery, FileResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly assemblyRepository: AssemblyRepository,
    private readonly reviewRepository: MinutesReviewRepository,
    private readonly minutesService: MinutesService,
    private readonly renderer: ReportRenderer,
  ) { }

  async handle(request: GetAssemblyReportQuery): Promise<FileResult> {
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/asambleas/acceso')
    const id = this.validator.parse(uuidCheck(), request.assemblyId)

    const assembly = await this.assemblyRepository.findById(condominiumId, id)
    if (!assembly) throw AssemblyError.NotExists()
    if (assembly.status !== 'FINISHED') throw AssemblyError.NotFinished()
    const review = await this.reviewRepository.find(assembly.id)
    const approval =
      review?.status === 'APPROVED' && review.approvedAt && review.approvedVia
        ? { at: review.approvedAt, via: review.approvedVia }
        : null
    const data = await this.minutesService.data(assembly, review, approval)
    const name = this.minutesService
      .fileName(assembly, data.condominium.name)
      .replace(/^Acta /, 'Asamblea ')
      .replace(/\.pdf$/, '.xlsx')
    return {
      fileName: name,
      contentType: REPORT_CONTENT_TYPE,
      data: await this.renderer.render(data),
    }
  }
}
