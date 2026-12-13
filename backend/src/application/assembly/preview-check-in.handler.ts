import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { Injectable } from '@/base/util/injectable'
import type { DeskPreview } from '@/domain/assembly/desk'
import { deskInputSchema } from './desk.schema'
import { DeskService } from './desk.service'
import type { PreviewCheckInQuery } from './preview-check-in.query'

/**
 * F3-01: the operator scans the QR (or picks a person) and sees name,
 * units, coefficient and alerts before confirming. Nothing is saved.
 */
@Injectable()
export class PreviewCheckInHandler
  implements RequestHandler<PreviewCheckInQuery, DeskPreview> {
  constructor(
    private readonly validator: Validator,
    private readonly deskService: DeskService,
  ) { }

  async handle(request: PreviewCheckInQuery): Promise<DeskPreview> {
    const input = this.validator.parse(deskInputSchema, request.input)
    const { preview } = await this.deskService.prepare(input)
    return preview
  }
}
