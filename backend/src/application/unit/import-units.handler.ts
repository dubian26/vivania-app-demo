import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import type { ErrorDetail } from '@/base/errors/error-model'
import { RequestHandler } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { Injectable } from '@/base/util/injectable'
import { roundCoefficient, Unit } from '@/domain/unit/unit'
import { UnitError } from '@/domain/unit/unit-error'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { randomUUID } from 'node:crypto'
import type { z } from 'zod'
import type {
  ImportUnitsCommand,
  ImportUnitsResult,
} from './import-units.command'
import {
  importRowsSchema,
  importUnitRowSchema,
  importUnitsSchema,
} from './import-units.schema'
import { parseCsv, toUnitRows } from './units-csv'
import { UploadService } from '@/application/upload/upload.service'
import { CSV_TYPES } from '@/base/models/upload'
import { COEFFICIENT_TOLERANCE } from './unit.schema'

type ParsedRow = z.infer<typeof importUnitRowSchema>

const sumCoefficients = (items: { coefficient: number }[]) =>
  items.reduce((sum, item) => sum + item.coefficient, 0)

const keyOf = (tower: string, number: string) =>
  `${tower.toLowerCase()}|${number.toLowerCase()}`

/**
 * Bulk upsert of units keyed by (tower, number). All-or-nothing: every row
 * is validated first and any error aborts the import with the row numbers
 * (1-based, as shown in a spreadsheet after the header) in the details.
 */
@Injectable()
export class ImportUnitsHandler
  implements RequestHandler<ImportUnitsCommand, ImportUnitsResult> {
  constructor(
    private readonly validator: Validator,
    private readonly authService: AuthService,
    private readonly unitRepository: UnitRepository,
    private readonly txManager: TxManager,
    private readonly uploadService: UploadService,
  ) { }

  async handle(request: ImportUnitsCommand): Promise<ImportUnitsResult> {
    // Tenant first: permissions depend on the role held in the active
    // condominium.
    const condominiumId = this.authService.requireCondominiumId()
    this.authService.authorizedTo('/unidades/importar')
    const { uploadKey } = this.validator.parse(
      importUnitsSchema,
      request.input,
    )
    const { upload, data } = await this.uploadService.read(
      uploadKey,
      CSV_TYPES,
    )
    const rows = this.readRows(data)
    const parsed = this.parseRows(rows)

    const existing = await this.unitRepository.listAll(condominiumId)
    const byKey = new Map<string, Unit>()
    for (const unit of existing) {
      byKey.set(keyOf(unit.tower, unit.number), unit)
    }

    const importedKeys = new Set<string>()
    for (const row of parsed) {
      importedKeys.add(keyOf(row.tower, row.number))
    }

    // Final sum = active units not present in the file + every imported row.
    const isUntouched = (unit: Unit) => {
      const key = keyOf(unit.tower, unit.number)
      return unit.active && !importedKeys.has(key)
    }
    const untouched = existing.filter(isUntouched)
    const untouchedSum = sumCoefficients(untouched)
    const importedSum = sumCoefficients(parsed)
    const totalCoefficient = roundCoefficient(untouchedSum + importedSum)

    if (totalCoefficient > 100 + COEFFICIENT_TOLERANCE) {
      throw UnitError.CoefficientOverflow(totalCoefficient)
    }

    let created = 0
    let updated = 0

    await this.txManager.run(async () => {
      for (const row of parsed) {
        const current = byKey.get(keyOf(row.tower, row.number))
        if (current) {
          current.update({ ...row, active: true })
          await this.unitRepository.update(current)
          updated++
          continue
        }

        await this.unitRepository.insert(
          Unit.create({ id: randomUUID(), condominiumId, ...row }),
        )
        created++
      }
    })

    // The CSV is not kept; with errors it stays so the user can retry.
    await this.uploadService.discard(upload)

    return {
      created,
      updated,
      totalCoefficient,
      message:
        `Importación completada: ${created} unidades creadas y ` +
        `${updated} actualizadas.`,
    }
  }

  private readRows(data: Buffer): unknown[] {
    const file = toUnitRows(parseCsv(data.toString('utf8')))
    if (file.missingColumns.length > 0) {
      throw UnitError.InvalidImport([
        {
          property: 'archivo',
          message:
            'Faltan columnas obligatorias: ' +
            `${file.missingColumns.join(', ')}.`,
        },
      ])
    }
    return this.validator.parse(importRowsSchema, { rows: file.rows }).rows
  }

  private parseRows(rows: unknown[]): ParsedRow[] {
    const details: ErrorDetail[] = []
    const parsed: ParsedRow[] = []
    const seen = new Map<string, number>()

    rows.forEach((raw, index) => {
      const line = index + 2
      const result = importUnitRowSchema.safeParse(raw)

      if (!result.success) {
        for (const issue of result.error.issues) {
          details.push({ property: `fila ${line}`, message: issue.message })
        }
        return
      }

      const key = keyOf(result.data.tower, result.data.number)
      const previous = seen.get(key)
      if (previous) {
        details.push({
          property: `fila ${line}`,
          message:
            'La unidad está repetida ' + `(ya aparece en la fila ${previous}).`,
        })
        return
      }

      seen.set(key, line)
      parsed.push(result.data)
    })

    if (details.length > 0) throw UnitError.InvalidImport(details.slice(0, 50))
    return parsed
  }
}
