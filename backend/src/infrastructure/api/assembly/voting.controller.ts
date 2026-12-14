import { ListVotingsQuery } from '@/application/assembly/voting.commands'
import { Mediator } from '@/base/mediator'
import { Controller, Get, Param } from '@nestjs/common'

/**
 * F3-09 (D-033): votings of an assembly with their totals. They open and
 * close on the agenda item (`/agenda/:id/voting`).
 */
@Controller('assemblies/:assemblyId/votings')
export class VotingController {
  constructor(private readonly mediator: Mediator) { }

  @Get()
  list(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListVotingsQuery(assemblyId))
  }
}
