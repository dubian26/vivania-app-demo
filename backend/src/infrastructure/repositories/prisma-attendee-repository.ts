import { Injectable } from '@/base/util/injectable'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import type { AttendanceMove, Attendee } from '@/domain/assembly/desk'
import { DeskError } from '@/domain/assembly/desk-error'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { Prisma } from '@prisma/client'

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002'

const UNITS = {
  units: { orderBy: [{ tower: 'asc' as const }, { number: 'asc' as const }] },
}

type AttendeeRecord = Prisma.AssemblyAttendeesGetPayload<{
  include: typeof UNITS
}>

const toAttendee = (record: AttendeeRecord): Attendee => ({
  id: record.id,
  assemblyId: record.assemblyId,
  subject: record.subject,
  userId: record.userId,
  document: record.document,
  fullName: record.fullName,
  method: record.method,
  registeredBy: record.registeredBy,
  registeredName: record.registeredName,
  registeredAt: record.registeredAt,
  leftAt: record.leftAt,
  absentSince: record.absentSince,
  deviceHash: record.deviceHash,
  units: record.units.map((unit) => ({
    rollUnitId: unit.rollUnitId,
    tower: unit.tower,
    number: unit.number,
    coefficient: Number(unit.coefficient),
    proxyId: unit.proxyId,
    grantorName: unit.grantorName,
  })),
})

@Injectable()
export class PrismaAttendeeRepository implements AttendeeRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async listByAssembly(assemblyId: string): Promise<Attendee[]> {
    const records = await this.dbContext.client().assemblyAttendees.findMany({
      where: { assemblyId },
      include: UNITS,
      orderBy: [{ registeredAt: 'desc' }, { id: 'asc' }],
    })
    return records.map(toAttendee)
  }

  async findById(
    assemblyId: string,
    attendeeId: string,
  ): Promise<Attendee | null> {
    const record = await this.dbContext.client().assemblyAttendees.findFirst({
      where: { assemblyId, id: attendeeId },
      include: UNITS,
    })
    return record ? toAttendee(record) : null
  }

  async findBySubject(
    assemblyId: string,
    subject: string,
  ): Promise<Attendee | null> {
    const record = await this.dbContext.client().assemblyAttendees.findUnique({
      where: { assemblyId_subject: { assemblyId, subject } },
      include: UNITS,
    })
    return record ? toAttendee(record) : null
  }

  async listMoves(assemblyId: string): Promise<AttendanceMove[]> {
    return this.dbContext.client().assemblyAttendanceMoves.findMany({
      where: { assemblyId },
      orderBy: { at: 'asc' },
    })
  }

  async saveMove(move: AttendanceMove): Promise<void> {
    await this.dbContext.client().assemblyAttendees.update({
      where: { id: move.attendeeId },
      data: {
        leftAt: move.kind === 'LEFT' ? move.at : null,
        // Coming back through the desk also ends an absence (F3-07).
        ...(move.kind === 'RETURNED' ? { absentSince: null } : {}),
        moves: {
          create: {
            id: move.id,
            assemblyId: move.assemblyId,
            kind: move.kind,
            byUserId: move.byUserId,
            byName: move.byName,
            selfService: move.selfService,
            at: move.at,
          },
        },
      },
    })
  }

      assemblyId

  async insert(attendee: Attendee): Promise<void> {
    const { units, ...data } = attendee
    try {
      await this.dbContext.client().assemblyAttendees.create({
        data: {
          ...data,
          units: {
            create: units.map((unit) => ({
              ...unit,
              assemblyId: attendee.assemblyId,
              coefficient: unit.coefficient.toFixed(6),
            })),
          },
        },
      })
    } catch (error) {
      if (isUniqueViolation(error)) throw DeskError.Conflict()
      throw error
    }
  }

  async bindDevice(
    attendeeId: string,
    deviceHash: string,
    at: Date,
  ): Promise<boolean> {
    const result = await this.dbContext.client().assemblyAttendees.updateMany({
      where: { id: attendeeId, deviceHash: null },
      data: { deviceHash, deviceBoundAt: at },
    })
    return result.count === 1
  }

  async releaseDevice(attendeeId: string): Promise<void> {
    await this.dbContext.client().assemblyAttendees.update({
      where: { id: attendeeId },
      data: { deviceHash: null, deviceBoundAt: null },
    })
  }

  async setAbsent(attendeeIds: string[], since: Date | null): Promise<void> {
    if (attendeeIds.length === 0) return
    await this.dbContext.client().assemblyAttendees.updateMany({
      where: { id: { in: attendeeIds } },
      data: { absentSince: since },
    })
  }
}
