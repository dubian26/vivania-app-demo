import {
  CreateProposalCommand,
  ListProposalsQuery,
  WithdrawProposalCommand,
  type CreateProposalInput,
} from '@/application/assembly/proposal.commands'
import { Mediator } from '@/base/mediator'
import type { IdResult } from '@/base/models/id-result'
import { Body, Controller, Get, Param, Post } from '@nestjs/common'

type ProposalBody = Omit<CreateProposalInput, 'assemblyId'>

/** F5-03 (D-044): proposals raised during the session. */
@Controller('assemblies/:assemblyId/proposals')
export class ProposalController {
  constructor(private readonly mediator: Mediator) { }

  @Get()
  list(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListProposalsQuery(assemblyId))
  }

  @Post()
  create(
    @Param('assemblyId') assemblyId: string,
    @Body() req: ProposalBody,
  ): Promise<IdResult> {
    return this.mediator.send(
      new CreateProposalCommand({ ...req, assemblyId }),
    )
  }

  @Post(':id/withdraw')
  withdraw(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
  ): Promise<IdResult> {
    return this.mediator.send(
      new WithdrawProposalCommand({ assemblyId, id }),
    )
  }
}
