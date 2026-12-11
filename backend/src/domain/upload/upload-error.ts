import { CustomError } from '@/base/errors/custom-error'

export class UploadError {
  static Missing() {
    return new CustomError(
      'Adjunta un archivo.',
      'validation',
      'Upload.Missing',
    )
  }

  static TooLarge() {
    return new CustomError(
      'El archivo supera el máximo de 10 MB.',
      'validation',
      'Upload.TooLarge',
    )
  }

  static ChunkTooLarge() {
    return new CustomError(
      'Cada parte del archivo puede pesar hasta 2 MB.',
      'validation',
      'Upload.ChunkTooLarge',
    )
  }

  static InvalidType() {
    return new CustomError(
      'Solo se admiten archivos PDF, JPG o PNG.',
      'validation',
      'Upload.InvalidType',
    )
  }

  static OutOfOrder(expected: number) {
    return new CustomError(
      `La carga debe continuar desde el byte ${expected}.`,
      'validation',
      'Upload.OutOfOrder',
    )
  }

  static NotExists() {
    return new CustomError(
      'La carga del archivo no existe o ya se usó. Súbelo de nuevo.',
      'validation',
      'Upload.NotExists',
    )
  }

  static Incomplete() {
    return new CustomError(
      'El archivo aún no termina de subir.',
      'validation',
      'Upload.Incomplete',
    )
  }
}
