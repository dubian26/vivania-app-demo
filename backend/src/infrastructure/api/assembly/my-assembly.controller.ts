import { GetMyAssemblyQuery } from '@/application/assembly/get-my-assembly.query'
import { GetMyDocumentFileQuery } from '@/application/assembly/get-my-document-file.query'
import { LeaveMyAssemblyCommand } from '@/application/assembly/leave-my-assembly.command'
import { ListMyAssembliesQuery } from '@/application/assembly/list-my-assemblies.query'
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

  /** F3-05 (D-031): «Me retiro». */
  @Post(':assemblyId/mine/leave')
  @HttpCode(200)
  leave(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new LeaveMyAssemblyCommand(assemblyId))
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
}
