import type { ResidentRelation } from './unit'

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
