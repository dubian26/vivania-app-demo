import {
  CloseVotingCommand,
  OpenVotingCommand,
  type OpenVotingInput,
} from '@/application/assembly/voting.commands'

type VotingBody = Pick<
  OpenVotingInput,
  'question' | 'majority' | 'options' | 'secret' | 'proposalId'
>
import { AddUsualAgendaItemsCommand } from '@/application/assembly/add-usual-agenda-items.command'
import {
  CreateAgendaItemCommand,
  type CreateAgendaItemDTO,
} from '@/application/assembly/create-agenda-item.command'
import { DeleteAgendaItemCommand } from '@/application/assembly/delete-agenda-item.command'
import { FinishAgendaItemCommand } from '@/application/assembly/finish-agenda-item.command'
import { StartAgendaItemCommand } from '@/application/assembly/start-agenda-item.command'
import { GetAgendaQuery } from '@/application/assembly/get-agenda.query'
import {
  ReorderAgendaCommand,
  type ReorderAgendaDTO,
} from '@/application/assembly/reorder-agenda.command'
import {
  UpdateAgendaItemCommand,
  type UpdateAgendaItemDTO,
} from '@/application/assembly/update-agenda-item.command'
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
} from '@nestjs/common'

type ItemBody = Omit<CreateAgendaItemDTO, 'assemblyId'>

/** Orden del día of an assembly (F2-03, F2-04, F2-05). */
@Controller('assemblies/:assemblyId/agenda')
export class AgendaController {
  constructor(private readonly mediator: Mediator) { }

  @Get()
  get(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new GetAgendaQuery(assemblyId))
  }

  @Post()
  create(
    @Param('assemblyId') assemblyId: string,
    @Body() req: ItemBody,
  ): Promise<IdResult> {
    return this.mediator.send(
      new CreateAgendaItemCommand({ ...req, assemblyId }),
    )
  }

  /** Declared before ':id' so 'order' is not read as an item id. */
  @Put('order')
  reorder(
    @Param('assemblyId') assemblyId: string,
    @Body() req: Omit<ReorderAgendaDTO, 'assemblyId'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new ReorderAgendaCommand({ ...req, assemblyId }),
    )
  }

  /** F2-05: prepends the usual items that are missing. */
  @Post('usual-items')
  addUsualItems(@Param('assemblyId') assemblyId: string): Promise<IdResult> {
    return this.mediator.send(new AddUsualAgendaItemsCommand(assemblyId))
  }

  /** F3-08: the next item starts being treated (D-029). */
  @Post(':id/start')
  @HttpCode(200)
  start(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
  ): Promise<IdResult> {
    return this.mediator.send(new StartAgendaItemCommand({ assemblyId, id }))
  }

  @Post(':id/finish')
  @HttpCode(200)
  finish(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
  ): Promise<IdResult> {
    return this.mediator.send(new FinishAgendaItemCommand({ assemblyId, id }))
  }

  /** F3-09/F3-10 (D-033): opens the vote of the item being treated. */
  @Post(':id/voting')
  openVoting(
    @Param('assemblyId') assemblyId: string,
    @Param('id') itemId: string,
    @Body() req: VotingBody = {},
  ): Promise<IdResult> {
    return this.mediator.send(
      new OpenVotingCommand({ ...req, assemblyId, itemId }),
    )
  }

  @Post(':id/voting/close')
  @HttpCode(200)
  closeVoting(
    @Param('assemblyId') assemblyId: string,
    @Param('id') itemId: string,
  ): Promise<IdResult> {
    return this.mediator.send(new CloseVotingCommand({ assemblyId, itemId }))
  }

  @Put(':id')
  update(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Body() req: ItemBody,
  ): Promise<IdResult> {
    const input: UpdateAgendaItemDTO = { ...req, assemblyId, id }
    return this.mediator.send(new UpdateAgendaItemCommand(input))
  }

  @Delete(':id')
  @HttpCode(200)
  remove(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
  ): Promise<IdResult> {
    return this.mediator.send(new DeleteAgendaItemCommand({ assemblyId, id }))
  }
}
