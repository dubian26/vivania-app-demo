import { Injectable } from '@/base/util/injectable'
import type {
  Ballot,
  SecretVote,
  Voting,
  VotingResult,
} from '@/domain/assembly/voting'
import { VotingError } from '@/domain/assembly/voting-error'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { Prisma } from '@prisma/client'

type Record = Prisma.AssemblyVotingsGetPayload<object>

const toDomain = (record: Record): Voting => ({
  id: record.id,
  assemblyId: record.assemblyId,
  itemId: record.itemId,
  planned: record.planned,
  verificationId: record.verificationId,
  question: record.question,
  majority: record.majority,
  options: record.options,
  secret: record.secret,
  proposalId: record.proposalId,
  basis: record.basis,
  openedBy: record.openedBy,
  openedByName: record.openedByName,
  openedAt: record.openedAt,
  closedAt: record.closedAt,
  closedByName: record.closedByName,
  result:
    record.approved === null
      ? null
      : {
          yes: Number(record.yes ?? 0),
          no: Number(record.no ?? 0),
          abstain: Number(record.abstain ?? 0),
          options: record.optionWeights.map(Number),
          winner: record.winner,
          noQuorum: record.noQuorum ?? false,
          base: Number(record.base ?? 0),
          required: Number(record.required ?? 0),
          requiredPercent: Number(record.requiredPercent ?? 0),
          voters: record.voters ?? 0,
          approved: record.approved,
        },
})

const isUnique = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002'

@Injectable()
export class PrismaVotingRepository implements VotingRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async listByAssembly(assemblyId: string): Promise<Voting[]> {
    const records = await this.dbContext.client().assemblyVotings.findMany({
      where: { assemblyId },
      orderBy: { openedAt: 'asc' },
    })
    return records.map(toDomain)
  }

  async insert(voting: Voting): Promise<void> {
    await this.dbContext.client().assemblyVotings.create({
      data: {
        id: voting.id,
        assemblyId: voting.assemblyId,
        itemId: voting.itemId,
        planned: voting.planned,
        verificationId: voting.verificationId,
        question: voting.question,
        majority: voting.majority,
        options: voting.options,
        secret: voting.secret,
        proposalId: voting.proposalId,
        basis: voting.basis,
        openedBy: voting.openedBy,
        openedByName: voting.openedByName,
        openedAt: voting.openedAt,
      },
    })
  }

  async close(id: string, at: Date, byName: string): Promise<boolean> {
    const updated = await this.dbContext.client().assemblyVotings.updateMany({
      where: { id, closedAt: null },
      data: { closedAt: at, closedByName: byName.slice(0, 101) },
    })
    return updated.count === 1
  }

  async saveResult(id: string, result: VotingResult): Promise<void> {
    await this.dbContext.client().assemblyVotings.update({
      where: { id },
      data: {
        yes: result.yes.toFixed(6),
        no: result.no.toFixed(6),
        abstain: result.abstain.toFixed(6),
        optionWeights: result.options.map((value) => value.toFixed(6)),
        winner: result.winner,
        noQuorum: result.noQuorum,
        base: result.base.toFixed(6),
        required: result.required.toFixed(6),
        requiredPercent: result.requiredPercent.toFixed(2),
        voters: result.voters,
        approved: result.approved,
      },
    })
  }

  async listBallots(votingId: string): Promise<Ballot[]> {
    const records = await this.dbContext.client().assemblyBallots.findMany({
      where: { votingId },
      orderBy: { at: 'asc' },
    })
    return records.map((record) => ({
      id: record.id,
      votingId: record.votingId,
      attendeeId: record.attendeeId,
      choice: record.choice,
      option: record.option,
      coefficient: Number(record.coefficient),
      units: record.units,
      at: record.at,
    }))
  }

  async insertBallot(ballot: Ballot, secret?: SecretVote): Promise<void> {
    try {
      await this.dbContext.client().assemblyBallots.create({
        data: {
          id: ballot.id,
          votingId: ballot.votingId,
          attendeeId: ballot.attendeeId,
          choice: ballot.choice,
          option: ballot.option,
          coefficient: ballot.coefficient.toFixed(6),
          units: ballot.units,
          at: ballot.at,
        },
      })
    } catch (error) {
      if (isUnique(error)) throw VotingError.AlreadyVoted()
      throw error
    }
    if (!secret) return
    await this.dbContext.client().assemblySecretVotes.create({
      data: {
        id: secret.id,
        votingId: secret.votingId,
        choice: secret.choice,
        option: secret.option,
        coefficient: secret.coefficient.toFixed(6),
        units: secret.units,
      },
    })
  }

  async listSecretVotes(votingId: string): Promise<SecretVote[]> {
    const records = await this.dbContext
      .client()
      .assemblySecretVotes.findMany({ where: { votingId } })
    return records.map((record) => ({
      id: record.id,
      votingId: record.votingId,
      choice: record.choice,
      option: record.option,
      coefficient: Number(record.coefficient),
      units: record.units,
    }))
  }

  async countBallots(assemblyId: string): Promise<number> {
    return this.dbContext.client().assemblyBallots.count({
      where: { voting: { assemblyId } },
    })
  }
}
