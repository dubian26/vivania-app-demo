import { AddResidentHandler } from '@/application/unit/add-resident.handler'
import { CreateUnitHandler } from '@/application/unit/create-unit.handler'
import { DeactivateUnitHandler } from '@/application/unit/deactivate-unit.handler'
import { GetMyUnitsHandler } from '@/application/unit/get-my-units.handler'
import { GetCoefficientProposalHandler } from '@/application/unit/get-coefficient-proposal.handler'
import { GetUnitsSummaryHandler } from '@/application/unit/get-units-summary.handler'
import { ImportUnitsHandler } from '@/application/unit/import-units.handler'
import { ListResidentsHandler } from '@/application/unit/list-residents.handler'
import { RecalculateCoefficientsHandler } from '@/application/unit/recalculate-coefficients.handler'
import { RemoveResidentHandler } from '@/application/unit/remove-resident.handler'
import { SearchUnitsHandler } from '@/application/unit/search-units.handler'
import { UpdateUnitHandler } from '@/application/unit/update-unit.handler'
import { Module } from '@nestjs/common'
import { UnitController } from './unit.controller'

@Module({
  controllers: [UnitController],
  providers: [
    SearchUnitsHandler,
    GetUnitsSummaryHandler,
    GetMyUnitsHandler,
    CreateUnitHandler,
    UpdateUnitHandler,
    DeactivateUnitHandler,
    ImportUnitsHandler,
    GetCoefficientProposalHandler,
    RecalculateCoefficientsHandler,
    ListResidentsHandler,
    AddResidentHandler,
    RemoveResidentHandler,
  ],
})
export class UnitModule {}
