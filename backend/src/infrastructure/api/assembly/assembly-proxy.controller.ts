import {
  GrantProxyCommand,
  type GrantProxyDTO,
} from '@/application/assembly/grant-proxy.command'
import { GetProxyFileQuery } from '@/application/assembly/get-proxy-file.query'
import { ListProxiesQuery } from '@/application/assembly/list-proxies.query'
import {
  RegisterProxyCommand,
  type RegisterProxyDTO,
} from '@/application/assembly/register-proxy.command'
import {
  ReviewProxyCommand,
  type ReviewProxyDTO,
} from '@/application/assembly/review-proxy.command'
import { RevokeProxyCommand } from '@/application/assembly/revoke-proxy.command'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Res,
} from '@nestjs/common'
import { type FastifyReply } from 'fastify'
import { sendFile } from '../send-file'

/** Proxies (poderes) of an assembly (F2-08, D-026). */
@Controller('assemblies/:assemblyId/proxies')
export class AssemblyProxyController {
  constructor(private readonly mediator: Mediator) { }

  @Get()
  list(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListProxiesQuery(assemblyId))
  }

  /** Administration; `uploadKey` of the signed proxy is optional. */
  @Post()
  register(
    @Param('assemblyId') assemblyId: string,
    @Body() body: Omit<RegisterProxyDTO, 'assemblyId'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new RegisterProxyCommand({ ...body, assemblyId }),
    )
  }

  /** Owner of the roll: grants their own proxy. */
  @Post('mine')
  grant(
    @Param('assemblyId') assemblyId: string,
    @Body() body: Omit<GrantProxyDTO, 'assemblyId'>,
  ): Promise<IdResult> {
    return this.mediator.send(new GrantProxyCommand({ ...body, assemblyId }))
  }

  @Delete('mine')
  @HttpCode(200)
  revoke(@Param('assemblyId') assemblyId: string): Promise<IdResult> {
    return this.mediator.send(new RevokeProxyCommand(assemblyId))
  }

  @Put(':id/review')
  review(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Body() body: Omit<ReviewProxyDTO, 'assemblyId' | 'id'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new ReviewProxyCommand({ ...body, assemblyId, id }),
    )
  }

  @Get(':id/file')
  async file(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(
      new GetProxyFileQuery({ assemblyId, id }),
    )
    return sendFile(reply, file)
  }
}
