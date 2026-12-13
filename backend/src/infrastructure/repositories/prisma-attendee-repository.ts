import { Injectable } from '@/base/util/injectable'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import type { Attendee } from '@/domain/assembly/desk'
import { DeskError } from '@/domain/assembly/desk-error'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { Prisma } from '@prisma/client'

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002'

@Injectable()
export class PrismaAttendeeRepository implements AttendeeRepository {
  constructor(private readonly dbContext: PrismaDbContext) { }

  async listByAssembly(assemblyId: string): Promise<Attendee[]> {
    const records = await this.dbContext.client().assemblyAttendees.findMany({
      where: { assemblyId },
      include: { units: { orderBy: [{ tower: 'asc' }, { number: 'asc' }] } },
      orderBy: [{ registeredAt: 'desc' }, { id: 'asc' }],
    })
    return records.map((record) => ({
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
      units: record.units.map((unit) => ({
        rollUnitId: unit.rollUnitId,
        tower: unit.tower,
        number: unit.number,
        coefficient: Number(unit.coefficient),
        proxyId: unit.proxyId,
        grantorName: unit.grantorName,
      })),
    }))
  }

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
}
