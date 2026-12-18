import type { MinutesData } from './minutes'

/**
 * F4-06 (D-042): attendance, presence checks and voting results of a
 * finished assembly as a spreadsheet. It reads the same data as the
 * minutes, so both always agree.
 */
export abstract class ReportRenderer {
  abstract render(data: MinutesData): Promise<Buffer>
}

export const REPORT_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
