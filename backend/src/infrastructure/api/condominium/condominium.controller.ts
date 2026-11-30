import {
  CreateCondominiumCommand,
  type CreateCondominiumDTO,
} from '@/application/condominium/create-condominium.command'
import { DeactivateCondominiumCommand } from '@/application/condominium/deactivate-condominium.command'
import { GetRulesQuery } from '@/application/condominium/get-rules.query'
import {
  SearchCondominiumsQuery,
  type SearchCondominiumsDTO,
} from '@/application/condominium/search-condominiums.query'
import {
  UpdateCondominiumCommand,
  type UpdateCondominiumDTO,
} from '@/application/condominium/update-condominium.command'
import {
  UpdateRulesCommand,
  type UpdateRulesDTO,
} from '@/application/condominium/update-rules.command'
import {
  AddMemberCommand,
  type AddMemberDTO,
} from '@/application/membership/add-member.command'
import { ListMembersQuery } from '@/application/membership/list-members.query'
import { RemoveMemberCommand } from '@/application/membership/remove-member.command'
import {
  UpdateMemberCommand,
  type UpdateMemberDTO,
} from '@/application/membership/update-member.command'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common'

@Controller('condominiums')
export class CondominiumController {
  constructor(private readonly mediator: Mediator) { }

  @Get('search')
  search(@Query() filters: SearchCondominiumsDTO) {
    return this.mediator.send(new SearchCondominiumsQuery(filters))
  }

  // Rules (reglamento) of the active condominium. Declared before ':id'.
  @Get('current/rules')
  getRules() {
    return this.mediator.send(new GetRulesQuery())
  }

  @Put('current/rules')
  updateRules(@Body() req: UpdateRulesDTO): Promise<IdResult> {
    return this.mediator.send(new UpdateRulesCommand(req))
  }

  @Post()
  create(@Body() req: CreateCondominiumDTO): Promise<IdResult> {
    return this.mediator.send(new CreateCondominiumCommand(req))
  }

  @Put()
  update(@Body() req: UpdateCondominiumDTO): Promise<IdResult> {
    return this.mediator.send(new UpdateCondominiumCommand(req))
  }

  @Delete(':id')
  deactivate(@Param('id') id: string): Promise<IdResult> {
    return this.mediator.send(new DeactivateCondominiumCommand(id))
  }

  @Get(':id/members')
  listMembers(@Param('id') id: string) {
    return this.mediator.send(new ListMembersQuery(id))
  }

  @Post(':id/members')
  addMember(
    @Param('id') id: string,
    @Body() req: Omit<AddMemberDTO, 'condominiumId'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new AddMemberCommand({ ...req, condominiumId: id }),
    )
  }

  @Put(':id/members/:membershipId')
  updateMember(
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
    @Body() req: Omit<UpdateMemberDTO, 'condominiumId' | 'membershipId'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new UpdateMemberCommand({ ...req, condominiumId: id, membershipId }),
    )
  }

  @Delete(':id/members/:membershipId')
  removeMember(
    @Param('id') id: string,
    @Param('membershipId') membershipId: string,
  ): Promise<IdResult> {
    return this.mediator.send(new RemoveMemberCommand(id, membershipId))
  }
}
