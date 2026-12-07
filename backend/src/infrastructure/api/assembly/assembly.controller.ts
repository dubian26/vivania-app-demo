import {
  CreateAssemblyCommand,
  type CreateAssemblyDTO,
} from '@/application/assembly/create-assembly.command'
import { ConveneAssemblyCommand } from '@/application/assembly/convene-assembly.command'
import { GetAssemblyQuery } from '@/application/assembly/get-assembly.query'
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
} from '@nestjs/common'

/** Assemblies of the active condominium (F2-01, F2-02). */
@Controller('assemblies')
export class AssemblyController {
  constructor(private readonly mediator: Mediator) { }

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

  /** Borrador -> Convocada. */
  @Post(':id/convene')
  @HttpCode(200)
  convene(@Param('id') id: string): Promise<IdResult> {
    return this.mediator.send(new ConveneAssemblyCommand(id))
  }
}
