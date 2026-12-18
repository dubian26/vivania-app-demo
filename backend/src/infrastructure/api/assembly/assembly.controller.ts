import {
  CreateAssemblyCommand,
  type CreateAssemblyDTO,
} from '@/application/assembly/create-assembly.command'
import { ConveneAssemblyCommand } from '@/application/assembly/convene-assembly.command'
import { GetQuorumQuery } from '@/application/assembly/get-quorum.query'
import { GetAssemblyEventsQuery } from '@/application/assembly/get-assembly-events.query'
import { GetAssemblyAuditQuery } from '@/application/assembly/get-assembly-audit.query'
import { GetAssemblyReportQuery } from '@/application/assembly/get-assembly-report.query'
import { GetAssemblyMinutesQuery } from '@/application/assembly/get-assembly-minutes.query'
import {
  GetMinutesReviewQuery,
  GetSignedMinutesQuery,
  SaveMinutesReviewCommand,
  SignedMinutesCommand,
  SubmitMinutesCommand,
  type SaveMinutesReviewDTO,
  type SignedMinutesDTO,
} from '@/application/assembly/minutes-review.commands'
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
  Res,
} from '@nestjs/common'
import { type FastifyReply } from 'fastify'
import { sendFile } from '../send-file'

/** Assemblies of the active condominium (F2-01, F2-02). */
@Controller('assemblies')
export class AssemblyController {
  constructor(
    private readonly mediator: Mediator,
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

  /** F3-08: log of the day of the assembly. */
  @Get(':id/events')
  events(@Param('id') id: string) {
    return this.mediator.send(new GetAssemblyEventsQuery(id))
  }

  /** F4-04 (D-039): audit trail with the check of its hash chain. */
  @Get(':id/audit')
  audit(@Param('id') id: string) {
    return this.mediator.send(new GetAssemblyAuditQuery(id))
  }

  /** F4-01 (D-040): draft of the minutes as PDF, once it finished. */
  @Get(':id/minutes')
  async minutes(
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(new GetAssemblyMinutesQuery(id))
    return sendFile(reply, file)
  }

  /** F4-06 (D-042): attendance and results as an Excel workbook. */
  @Get(':id/report')
  async report(
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(new GetAssemblyReportQuery(id))
    return sendFile(reply, file)
  }

  /** F4-02 (D-041): signers, summaries and state of the minutes. */
  @Get(':id/minutes/review')
  minutesReview(@Param('id') id: string) {
    return this.mediator.send(new GetMinutesReviewQuery(id))
  }

  @Put(':id/minutes/review')
  saveMinutesReview(
    @Param('id') id: string,
    @Body() body: Omit<SaveMinutesReviewDTO, 'assemblyId'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new SaveMinutesReviewCommand({ ...body, assemblyId: id }),
    )
  }

  @Post(':id/minutes/submit')
  @HttpCode(200)
  submitMinutes(@Param('id') id: string): Promise<IdResult> {
    return this.mediator.send(new SubmitMinutesCommand(id))
  }

  /** `{ uploadKey }`: the scan signed on paper approves the minutes. */
  @Post(':id/minutes/signed')
  @HttpCode(200)
  signedMinutes(
    @Param('id') id: string,
    @Body() body: Omit<SignedMinutesDTO, 'assemblyId'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new SignedMinutesCommand({ ...body, assemblyId: id }),
    )
  }

  @Get(':id/minutes/signed')
  async signedMinutesFile(
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(new GetSignedMinutesQuery(id))
    return sendFile(reply, file)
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
