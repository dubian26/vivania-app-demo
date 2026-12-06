import type { ResidentRelation } from './unit'
import { UnitError } from './unit-error'

export interface UnitResidentCreate {
  id: string
  unitId: string
  userId: string
  relation: ResidentRelation
  startDate: Date | null
}

export interface UnitResidentProps extends UnitResidentCreate {
  endDate: Date | null
  createdAt: Date
  updatedAt: Date
}

/** Read model with the person data shown in the residents dialog. */
export interface UnitResidentDetail {
  id: string
  unitId: string
  userId: string
  relation: ResidentRelation
  startDate: Date | null
  endDate: Date | null
  email: string
  firstName: string
  lastName: string
  userActive: boolean
}

/** Midnight (UTC) of today: start and end dates are stored as @db.Date. */
export const startOfToday = () => {
  const now = new Date()
  const day = now.toISOString().slice(0, 10)
  return new Date(day)
}

/** Person linked to a unit (owner, tenant or resident). */
export class UnitResident {
  private constructor(private props: UnitResidentProps) { }

  get id() {
    return this.props.id
  }
  get unitId() {
    return this.props.unitId
  }
  get userId() {
    return this.props.userId
  }
  get relation() {
    return this.props.relation
  }
  get startDate() {
    return this.props.startDate
  }
  get endDate() {
    return this.props.endDate
  }

  /**
   * A link is current while it has no end date or the end date has not
   * passed (the end day itself still counts).
   */
  isCurrent(today: Date): boolean {
    if (!this.props.endDate) return true
    return this.props.endDate.getTime() >= today.getTime()
  }

  /**
   * Ends the link on the given day (sale, end of lease). The row is kept as
   * history; the date may be in the future (scheduled end).
   */
  end(endDate: Date) {
    const startDate = this.props.startDate
    if (startDate && endDate.getTime() < startDate.getTime())
      throw UnitError.EndBeforeStart()

    this.props.endDate = endDate
    this.props.updatedAt = new Date()
  }

  static create(data: UnitResidentCreate): UnitResident {
    return new UnitResident({
      ...data,
      endDate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  static fromDB(data: UnitResidentProps) {
    return new UnitResident(data)
  }

  toDB(): UnitResidentProps {
    return this.props
  }
}
