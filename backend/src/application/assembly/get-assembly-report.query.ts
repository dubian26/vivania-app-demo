import { Query } from '@/base/mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import type { FileResult } from './file-result'
import { GetAssemblyReportHandler } from './get-assembly-report.handler'

/** F4-06 (D-042): a finished assembly as an Excel workbook. */
export class GetAssemblyReportQuery extends Query<FileResult> {
  readonly handlerType = GetAssemblyReportHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
