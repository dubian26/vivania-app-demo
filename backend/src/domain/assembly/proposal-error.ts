import { CustomError } from '@/base/errors/custom-error'

export class ProposalError {
  static NoItemInProgress() {
    return new CustomError(
      'Las proposiciones se registran en el punto que se está tratando: ' +
        'inicia un punto primero.',
      'validation',
      'Proposal.NoItemInProgress',
    )
  }

  static NotExists() {
    return new CustomError(
      'La proposición no existe.',
      'validation',
      'Proposal.NotExists',
    )
  }

  static NotInItem() {
    return new CustomError(
      'La proposición se vota en el punto donde se registró.',
      'validation',
      'Proposal.NotInItem',
    )
  }

  static Withdrawn() {
    return new CustomError(
      'La proposición fue retirada.',
      'validation',
      'Proposal.Withdrawn',
    )
  }

  static AlreadyVoted() {
    return new CustomError(
      'La proposición ya se votó: no se puede retirar.',
      'validation',
      'Proposal.AlreadyVoted',
    )
  }
}
