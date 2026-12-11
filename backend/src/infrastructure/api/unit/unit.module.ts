import { AddResidentHandler } from '@/application/unit/add-resident.handler'
import { CreateUnitHandler } from '@/application/unit/create-unit.handler'
import { DeactivateUnitHandler } from '@/application/unit/deactivate-unit.handler'
import { EndResidentHandler } from '@/application/unit/end-resident.handler'
import { GetMyUnitsHandler } from '@/application/unit/get-my-units.handler'
import { GetCoefficientProposalHandler } from '@/application/unit/get-coefficient-proposal.handler'
import { GetUnitsSummaryHandler } from '@/application/unit/get-units-summary.handler'
import { ImportUnitsHandler } from '@/application/unit/import-units.handler'
import { ListResidentsHandler } from '@/application/unit/list-residents.handler'
import { RecalculateCoefficientsHandler } from '@/application/unit/recalculate-coefficients.handler'
import { SearchUnitsHandler } from '@/application/unit/search-units.handler'
import { UpdateUnitHandler } from '@/application/unit/update-unit.handler'
import { Module } from '@nestjs/common'
import { UploadModule } from '../upload/upload.module'
import { UnitController } from './unit.controller'

@Module({
  imports: [UploadModule],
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
    EndResidentHandler,
  ],
})
export class UnitModule {}
