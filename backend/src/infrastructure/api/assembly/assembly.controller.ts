import {
  CreateAssemblyCommand,
  type CreateAssemblyDTO,
} from '@/application/assembly/create-assembly.command'
import { ConveneAssemblyCommand } from '@/application/assembly/convene-assembly.command'
import {
  AssemblyLiveService,
  type LiveMessage,
} from '@/application/assembly/assembly-live.service'
import { GetQuorumQuery } from '@/application/assembly/get-quorum.query'
import { GetAssemblyEventsQuery } from '@/application/assembly/get-assembly-events.query'
import {
  TransitionAssemblyCommand,
  type TransitionAssemblyDTO,
} from '@/application/assembly/transition-assembly.command'
import { GetAssemblyQuery } from '@/application/assembly/get-assembly.query'
import { GetNoticesQuery } from '@/application/assembly/get-notices.query'
import { GetRollQuery } from '@/application/assembly/get-roll.query'
import { ResendNoticesCommand } from '@/application/assembly/resend-notices.command'
import {
  SearchAssembliesQuery,
  type SearchAssembliesDTO,
} from '@/application/assembly/search-assemblies.query'
import {
  UpdateAssemblyCommand,
  type UpdateAssemblyDTO,
} from '@/application/assembly/update-assembly.command'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  Sse,
} from '@nestjs/common'
import type { Observable } from 'rxjs'

/** Assemblies of the active condominium (F2-01, F2-02). */
@Controller('assemblies')
export class AssemblyController {
  constructor(
    private readonly mediator: Mediator,
    private readonly live: AssemblyLiveService,
  ) { }

  @Get('search')
  search(@Query() filters: SearchAssembliesDTO) {
    return this.mediator.send(new SearchAssembliesQuery(filters))
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.mediator.send(new GetAssemblyQuery(id))
  }

  @Post()
  create(@Body() req: CreateAssemblyDTO): Promise<IdResult> {
    return this.mediator.send(new CreateAssemblyCommand(req))
  }

  @Put()
  update(@Body() req: UpdateAssemblyDTO): Promise<IdResult> {
    return this.mediator.send(new UpdateAssemblyCommand(req))
  }

  /** Borrador -> Convocada: freezes the roll and e-mails the owners. */
  @Post(':id/convene')
  @HttpCode(200)
  convene(@Param('id') id: string): Promise<IdResult> {
    return this.mediator.send(new ConveneAssemblyCommand(id))
  }

  /**
   * F3-08 (D-029): opens the registration, starts, suspends, resumes or
   * finishes the assembly.
   */
  @Post(':id/transition')
  @HttpCode(200)
  transition(
    @Param('id') id: string,
    @Body() req: Omit<TransitionAssemblyDTO, 'id'>,
  ): Promise<IdResult> {
    return this.mediator.send(new TransitionAssemblyCommand({ ...req, id }))
  }

  /** F3-04 (D-031): quorum in the room right now. */
  @Get(':id/quorum')
  quorum(@Param('id') id: string) {
    return this.mediator.send(new GetQuorumQuery(id))
  }

  /**
   * F3-12 (D-031): server-sent events. Each «change» tells the screen to
   * read the quorum and refresh; nothing private travels in the stream.
   */
  @Sse(':id/live')
  async liveStream(@Param('id') id: string): Promise<Observable<LiveMessage>> {
    // Same access as the quorum: tenant and /asambleas/acceso.
    await this.mediator.send(new GetQuorumQuery(id))
    return this.live.stream(id)
  }

  /** F3-08: log of the day of the assembly. */
  @Get(':id/events')
  events(@Param('id') id: string) {
    return this.mediator.send(new GetAssemblyEventsQuery(id))
  }

  /** F2-09: roll frozen when convening. */
  @Get(':id/roll')
  roll(@Param('id') id: string) {
    return this.mediator.send(new GetRollQuery(id))
  }

  /** F2-06: proof of each notice e-mail. */
  @Get(':id/notices')
  notices(@Param('id') id: string) {
    return this.mediator.send(new GetNoticesQuery(id))
  }

  @Post(':id/notices/resend')
  @HttpCode(200)
  resendNotices(@Param('id') id: string): Promise<IdResult> {
    return this.mediator.send(new ResendNoticesCommand(id))
  }
}
