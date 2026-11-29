import { CreateCondominiumHandler } from '@/application/condominium/create-condominium.handler'
import { DeactivateCondominiumHandler } from '@/application/condominium/deactivate-condominium.handler'
import { GetRulesHandler } from '@/application/condominium/get-rules.handler'
import { SearchCondominiumsHandler } from '@/application/condominium/search-condominiums.handler'
import { UpdateCondominiumHandler } from '@/application/condominium/update-condominium.handler'
import { UpdateRulesHandler } from '@/application/condominium/update-rules.handler'
import { AddMemberHandler } from '@/application/membership/add-member.handler'
import { ListMembersHandler } from '@/application/membership/list-members.handler'
import { RemoveMemberHandler } from '@/application/membership/remove-member.handler'
import { UpdateMemberHandler } from '@/application/membership/update-member.handler'
import { Module } from '@nestjs/common'
import { CondominiumController } from './condominium.controller'

@Module({
  controllers: [CondominiumController],
  providers: [
    SearchCondominiumsHandler,
    CreateCondominiumHandler,
    UpdateCondominiumHandler,
    DeactivateCondominiumHandler,
    GetRulesHandler,
    UpdateRulesHandler,
    ListMembersHandler,
    AddMemberHandler,
    UpdateMemberHandler,
    RemoveMemberHandler,
  ],
})
export class CondominiumModule { }
