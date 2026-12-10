import { AddUsualAgendaItemsHandler } from '@/application/assembly/add-usual-agenda-items.handler'
import { ConveneAssemblyHandler } from '@/application/assembly/convene-assembly.handler'
import { CreateAgendaItemHandler } from '@/application/assembly/create-agenda-item.handler'
import { CreateAssemblyHandler } from '@/application/assembly/create-assembly.handler'
import { DeleteAgendaItemHandler } from '@/application/assembly/delete-agenda-item.handler'
import { GetAgendaHandler } from '@/application/assembly/get-agenda.handler'
import { GetAssemblyHandler } from '@/application/assembly/get-assembly.handler'
import { ReorderAgendaHandler } from '@/application/assembly/reorder-agenda.handler'
import { SearchAssembliesHandler } from '@/application/assembly/search-assemblies.handler'
import { UpdateAgendaItemHandler } from '@/application/assembly/update-agenda-item.handler'
import { UpdateAssemblyHandler } from '@/application/assembly/update-assembly.handler'
import { ConvocationService } from '@/application/assembly/convocation.service'
import { GetNoticesHandler } from '@/application/assembly/get-notices.handler'
import { GetRollHandler } from '@/application/assembly/get-roll.handler'
import { ResendNoticesHandler } from '@/application/assembly/resend-notices.handler'
import { Module } from '@nestjs/common'
import { AgendaController } from './agenda.controller'
import { AssemblyController } from './assembly.controller'

@Module({
  controllers: [AssemblyController, AgendaController],
  providers: [
    SearchAssembliesHandler,
    GetAssemblyHandler,
    CreateAssemblyHandler,
    UpdateAssemblyHandler,
    ConveneAssemblyHandler,
    GetAgendaHandler,
    CreateAgendaItemHandler,
    UpdateAgendaItemHandler,
    DeleteAgendaItemHandler,
    ReorderAgendaHandler,
    AddUsualAgendaItemsHandler,
    ConvocationService,
    GetRollHandler,
    GetNoticesHandler,
    ResendNoticesHandler,
  ],
})
export class AssemblyModule {}
