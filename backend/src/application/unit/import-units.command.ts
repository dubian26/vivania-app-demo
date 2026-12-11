import { Command } from '@/base/mediator'
import type { UnitType } from '@/domain/unit/unit'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ImportUnitsHandler } from './import-units.handler'

export interface ImportUnitRow {
  type: UnitType
  tower?: string
  number: string
  area?: number | string | null
  coefficient: number | string
}

/** The CSV goes first through /uploads (FileUpload). */
export interface ImportUnitsDTO {
  uploadKey: string
}

export interface ImportUnitsResult {
  created: number
  updated: number
  totalCoefficient: number
  message: string
}

export class ImportUnitsCommand extends Command<ImportUnitsResult> {
  readonly handlerType = ImportUnitsHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: ImportUnitsDTO) {
    super()
  }
}
