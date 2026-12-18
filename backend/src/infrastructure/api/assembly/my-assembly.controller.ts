import { GetMyAssemblyQuery } from '@/application/assembly/get-my-assembly.query'
import { GetMyDocumentFileQuery } from '@/application/assembly/get-my-document-file.query'
import { ListMyAssembliesQuery } from '@/application/assembly/list-my-assemblies.query'
import {
  ApproveMyMinutesCommand,
  GetMyMinutesFileQuery,
} from '@/application/assembly/minutes-review.commands'
import { Mediator } from '@/base/mediator'
import {
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Res,
} from '@nestjs/common'
import { type FastifyReply } from 'fastify'
import { sendFile } from '../send-file'

/**
 * F2-10/F2-11: assemblies as an owner or a proxy holder sees them. The
 * proxy the owner grants or revokes stays under
 * /assemblies/:id/proxies/mine.
 */
@Controller('assemblies')
export class MyAssemblyController {
  constructor(private readonly mediator: Mediator) { }

  @Get('mine')
  list() {
    return this.mediator.send(new ListMyAssembliesQuery())
  }

  @Get(':assemblyId/mine')
  get(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new GetMyAssemblyQuery(assemblyId))
  }

  @Get(':assemblyId/mine/documents/:id/file')
  async file(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(
      new GetMyDocumentFileQuery({ assemblyId, id }),
    )
    return sendFile(reply, file)
  }

  /** F4-03: the approved minutes; the draft for a signer in review. */
  @Get(':assemblyId/mine/minutes')
  async minutes(
    @Param('assemblyId') assemblyId: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(
      new GetMyMinutesFileQuery(assemblyId),
    )
    return sendFile(reply, file)
  }

  /** F4-02: a signer approves the minutes. */
  @Post(':assemblyId/mine/minutes/approve')
  @HttpCode(200)
  approveMinutes(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ApproveMyMinutesCommand(assemblyId))
  }
}
