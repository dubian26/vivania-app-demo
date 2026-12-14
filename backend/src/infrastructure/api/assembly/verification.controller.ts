import {
  CloseVerificationCommand,
  GetVerificationCodeQuery,
  ListVerificationsQuery,
  OpenVerificationCommand,
} from '@/application/assembly/verification.commands'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import { Controller, Get, HttpCode, Param, Post } from '@nestjs/common'

/** F3-06/F3-14 (D-032): presence checks of an assembly. */
@Controller('assemblies/:assemblyId/verifications')
export class VerificationController {
  constructor(private readonly mediator: Mediator) { }

  @Get()
  list(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListVerificationsQuery(assemblyId))
  }

  @Post()
  open(@Param('assemblyId') assemblyId: string): Promise<IdResult> {
    return this.mediator.send(new OpenVerificationCommand(assemblyId))
  }

  /** Code of the room QR right now (changes every 20 s). */
  @Get('current/code')
  code(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new GetVerificationCodeQuery(assemblyId))
  }

  @Post(':id/close')
  @HttpCode(200)
  close(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
  ): Promise<IdResult> {
    return this.mediator.send(new CloseVerificationCommand({ assemblyId, id }))
  }
}
