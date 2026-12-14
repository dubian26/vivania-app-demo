import { CustomError } from '@/base/errors/custom-error'

export class VotingError {
  static NoVote() {
    return new CustomError(
      'Este punto no tiene pregunta preparada: escribe la pregunta.',
      'validation',
      'Voting.NoVote',
    )
  }

  static ItemNotInProgress() {
    return new CustomError(
      'La votación se abre en el punto que se está tratando.',
      'validation',
      'Voting.ItemNotInProgress',
    )
  }

  static NoQuorum(summary: string) {
    return new CustomError(
      `No hay quórum para votar: ${summary}.`,
      'validation',
      'Voting.NoQuorum',
    )
  }

  static AlreadyOpen() {
    return new CustomError(
      'Ya hay una votación abierta: ciérrala primero.',
      'validation',
      'Voting.AlreadyOpen',
    )
  }

  static AlreadyHeld() {
    return new CustomError(
      'La pregunta preparada de este punto ya se votó. Para otra ' +
        'decisión, escribe una pregunta nueva.',
      'validation',
      'Voting.AlreadyHeld',
    )
  }

  static NotOpen() {
    return new CustomError(
      'La votación ya se cerró o no existe.',
      'validation',
      'Voting.NotOpen',
    )
  }

  static StillOpen() {
    return new CustomError(
      'Cierra la votación antes de terminar el punto.',
      'validation',
      'Voting.StillOpen',
    )
  }

  static AlreadyVoted() {
    return new CustomError(
      'Ya votaste en este punto. El voto no se puede cambiar.',
      'validation',
      'Voting.AlreadyVoted',
    )
  }

  static NotPresent() {
    return new CustomError(
      'No estás presente en la asamblea: pasa por la mesa de registro ' +
        'para votar.',
      'validation',
      'Voting.NotPresent',
    )
  }

  static ConfirmFirst() {
    return new CustomError(
      'Confirma tu presencia escaneando el QR de la sala y luego vota.',
      'validation',
      'Voting.ConfirmFirst',
    )
  }

  static InvalidChoice() {
    return new CustomError(
      'Esa respuesta no es una opción de esta votación.',
      'validation',
      'Voting.InvalidChoice',
    )
  }
}
