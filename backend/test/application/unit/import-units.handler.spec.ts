import type { TxManager } from '@/base/contracts/tx-manager'
import { ImportUnitsCommand } from '@/application/unit/import-units.command'
import { ImportUnitsHandler } from '@/application/unit/import-units.handler'
import { Unit } from '@/domain/unit/unit'
import type { UnitRepository } from '@/domain/unit/unit-repository'
import type { UploadService } from '@/application/upload/upload.service'
import { createTestContext, permission } from '../test-context'

const HEADER = 'tipo;torre;numero;area;coeficiente'
const csv = (...lines: string[]) => [HEADER, ...lines].join('\r\n')

describe('ImportUnitsHandler', () => {
  function setup(existing: Unit[] = []) {
    const ctx = createTestContext()
    const repository = {
      listAll: jest.fn().mockResolvedValue(existing),
      insert: jest.fn().mockResolvedValue(undefined),
      update: jest.fn().mockResolvedValue(undefined),
    }
    const txManager = { run: jest.fn((work: () => Promise<unknown>) => work()) }
    let file = ''
    const upload = { id: 'upload-1' }
    const uploads = {
      read: jest.fn(() =>
        Promise.resolve({ upload, data: Buffer.from(file, 'utf8') }),
      ),
      discard: jest.fn().mockResolvedValue(undefined),
    }
    const handler = new ImportUnitsHandler(
      ctx.validator,
      ctx.authService,
      repository as unknown as UnitRepository,
      txManager as unknown as TxManager,
      uploads as unknown as UploadService,
    )
    const importFile = (content: string) => {
      file = content
      return handler.handle(
        new ImportUnitsCommand({
          uploadKey: '11111111-1111-4111-8111-111111111111',
        }),
      )
    }
    const allowed = {
      permissions: [permission('/unidades/importar')],
      condominiumId: 'condo-1',
    }
    return { ...ctx, importFile, uploads, repository, txManager, allowed }
  }

  const unit = (number: string, coefficient: number) =>
    Unit.create({
      id: `id-${number}`,
      condominiumId: 'condo-1',
      type: 'APARTMENT',
      tower: 'Torre 1',
      number,
      area: null,
      coefficient,
    })

  it('upserts units by tower and number', async () => {
    const existing = unit('101', 10)
    const { importFile, uploads, run, repository, allowed } = setup([
      existing,
      unit('102', 20),
    ])

    const result = await run(allowed, () =>
      importFile(csv('Apartamento;torre 1;101;;15,5', 'Oficina;;201;45;30')),
    )

    expect(result).toEqual(
      expect.objectContaining({
        created: 1,
        updated: 1,
        totalCoefficient: 65.5,
      }),
    )
    expect(existing.coefficient).toBe(15.5)
    expect(repository.update).toHaveBeenCalledWith(existing)
    expect(repository.insert).toHaveBeenCalledTimes(1)
    expect(uploads.read).toHaveBeenCalledWith(
      '11111111-1111-4111-8111-111111111111',
      ['text/csv'],
    )
    expect(uploads.discard).toHaveBeenCalledWith({ id: 'upload-1' })
  })

  it('reports invalid and duplicated rows by line', async () => {
    const { importFile, uploads, run, repository, allowed } = setup()

    const error = await run(allowed, () =>
      importFile(
        csv('APARTMENT;;101;;10', 'Castillo;;102;;10', 'Casa;;101;;5'),
      ),
    ).catch((e: unknown) => e)

    expect(error).toMatchObject({
      code: 'Unit.InvalidImport',
      details: [
        { property: 'fila 3', message: 'El tipo de unidad no es válido' },
        {
          property: 'fila 4',
          message: 'La unidad está repetida (ya aparece en la fila 2).',
        },
      ],
    })
    expect(repository.insert).not.toHaveBeenCalled()
    // The file stays so the user can try again.
    expect(uploads.discard).not.toHaveBeenCalled()
  })

  it('reports the missing columns', async () => {
    const { importFile, run, allowed } = setup()

    await expect(
      run(allowed, () => importFile('torre,area\nT1,50')),
    ).rejects.toMatchObject({
      code: 'Unit.InvalidImport',
      details: [
        {
          property: 'archivo',
          message: 'Faltan columnas obligatorias: tipo, numero, coeficiente.',
        },
      ],
    })
  })

  it('rejects the file when the total exceeds 100%', async () => {
    const { importFile, run, txManager, allowed } = setup([unit('101', 60)])

    await expect(
      run(allowed, () => importFile(csv('Apartamento;Torre 1;102;;50'))),
    ).rejects.toMatchObject({ code: 'Unit.CoefficientOverflow' })
    expect(txManager.run).not.toHaveBeenCalled()
  })

  it('ignores inactive units when computing the final sum', async () => {
    const inactive = unit('101', 60)
    inactive.deactivate()
    const { importFile, run, allowed } = setup([inactive])

    const result = await run(allowed, () =>
      importFile(csv('Apartamento;Torre 1;102;;100')),
    )

    expect(result.totalCoefficient).toBe(100)
  })
})
