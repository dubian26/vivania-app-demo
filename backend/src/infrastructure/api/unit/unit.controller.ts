import {
  AddResidentCommand,
  type AddResidentDTO,
} from '@/application/unit/add-resident.command'
import {
  CreateUnitCommand,
  type CreateUnitDTO,
} from '@/application/unit/create-unit.command'
import { DeactivateUnitCommand } from '@/application/unit/deactivate-unit.command'
import {
  EndResidentCommand,
  type EndResidentDTO,
} from '@/application/unit/end-resident.command'
import { GetMyUnitsQuery } from '@/application/unit/get-my-units.query'
import { GetCoefficientProposalQuery } from '@/application/unit/get-coefficient-proposal.query'
import { GetUnitsSummaryQuery } from '@/application/unit/get-units-summary.query'
import {
  ImportUnitsCommand,
  type ImportUnitsDTO,
} from '@/application/unit/import-units.command'
import { ListResidentsQuery } from '@/application/unit/list-residents.query'
import { RecalculateCoefficientsCommand } from '@/application/unit/recalculate-coefficients.command'
import {
  SearchUnitsQuery,
  type SearchUnitsDTO,
} from '@/application/unit/search-units.query'
import {
  UpdateUnitCommand,
  type UpdateUnitDTO,
} from '@/application/unit/update-unit.command'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common'

/** Units of the active condominium (tenant comes from the auth context). */
@Controller('units')
export class UnitController {
  constructor(private readonly mediator: Mediator) { }

  @Get('search')
  search(@Query() filters: SearchUnitsDTO) {
    return this.mediator.send(new SearchUnitsQuery(filters))
  }

  @Get('summary')
  summary() {
    return this.mediator.send(new GetUnitsSummaryQuery())
  }

  /** F1-14: units linked to the current user in the active condominium. */
  @Get('mine')
  mine() {
    return this.mediator.send(new GetMyUnitsQuery())
  }

  @Get('coefficients/proposal')
  coefficientProposal() {
    return this.mediator.send(new GetCoefficientProposalQuery())
  }

  @Post('coefficients/recalculate')
  @HttpCode(200)
  recalculateCoefficients() {
    return this.mediator.send(new RecalculateCoefficientsCommand())
  }

  @Post('import')
  @HttpCode(200)
  import(@Body() req: ImportUnitsDTO) {
    return this.mediator.send(new ImportUnitsCommand(req))
  }

  @Post()
  create(@Body() req: CreateUnitDTO): Promise<IdResult> {
    return this.mediator.send(new CreateUnitCommand(req))
  }

  @Put()
  update(@Body() req: UpdateUnitDTO): Promise<IdResult> {
    return this.mediator.send(new UpdateUnitCommand(req))
  }

  @Delete(':id')
  deactivate(@Param('id') id: string): Promise<IdResult> {
    return this.mediator.send(new DeactivateUnitCommand(id))
  }

  @Get(':id/residents')
  listResidents(@Param('id') id: string) {
    return this.mediator.send(new ListResidentsQuery(id))
  }

  @Post(':id/residents')
  addResident(
    @Param('id') id: string,
    @Body() req: Omit<AddResidentDTO, 'unitId'>,
  ): Promise<IdResult> {
    return this.mediator.send(new AddResidentCommand({ ...req, unitId: id }))
  }

  /** Ends the link (F1-08): the row is kept as the unit's history. */
  @Patch(':id/residents/:residentId/end')
  endResident(
    @Param('id') id: string,
    @Param('residentId') residentId: string,
    @Body() req: Pick<EndResidentDTO, 'endDate'>,
  ): Promise<IdResult> {
    const input = { endDate: req.endDate, unitId: id, residentId }
    return this.mediator.send(new EndResidentCommand(input))
  }
}
