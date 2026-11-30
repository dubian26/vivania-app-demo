export const UNIT_TYPES = [
  'APARTMENT',
  'HOUSE',
  'COMMERCIAL',
  'OFFICE',
  'PARKING',
  'STORAGE',
  'OTHER',
] as const

export type UnitType = (typeof UNIT_TYPES)[number]

export interface UnitCreate {
  id: string
  condominiumId: string
  type: UnitType
  tower: string
  number: string
  area: number | null
  coefficient: number
}

export interface UnitProps extends UnitCreate {
  active: boolean
  createdAt: Date
  updatedAt: Date
}

export type UnitUpdate = Partial<
  Pick<
    UnitProps,
    'type' | 'tower' | 'number' | 'area' | 'coefficient' | 'active'
  >
>

/** Resident summary shown next to each unit in listings. */
export interface UnitResidentSummary {
  id: string
  userId: string
  fullName: string
  relation: ResidentRelation
}

export type ResidentRelation = 'OWNER' | 'TENANT' | 'RESIDENT'

/** Rounds to the 6 decimals stored for coefficients (avoids float noise). */
export const roundCoefficient = (value: number) =>
  Math.round(value * 1_000_000) / 1_000_000

/**
 * Private unit of a condominium (apartment, house, office, parking...).
 * Its coefficient is the percentage of the whole property it represents and
 * weights quorum and votes in assemblies.
 */
export class Unit {
  private residentsSummary: UnitResidentSummary[] = []

  private constructor(private props: UnitProps) { }

  get id() {
    return this.props.id
  }
  get condominiumId() {
    return this.props.condominiumId
  }
  get type() {
    return this.props.type
  }
  get tower() {
    return this.props.tower
  }
  get number() {
    return this.props.number
  }
  get area() {
    return this.props.area
  }
  get coefficient() {
    return this.props.coefficient
  }
  get active() {
    return this.props.active
  }

  static create(data: UnitCreate): Unit {
    return new Unit({
      ...data,
      tower: data.tower.trim(),
      number: data.number.trim(),
      coefficient: roundCoefficient(data.coefficient),
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  static fromDB(data: UnitProps, residents: UnitResidentSummary[] = []) {
    const unit = new Unit(data)
    unit.residentsSummary = residents
    return unit
  }

  toDB(): UnitProps {
    return this.props
  }

  toResult() {
    return {
      ...this.props,
      residents: this.residentsSummary,
    }
  }

  update(data: UnitUpdate) {
    if (data.type !== undefined) this.props.type = data.type
    if (data.tower !== undefined) this.props.tower = data.tower.trim()
    if (data.number !== undefined) this.props.number = data.number.trim()
    if (data.area !== undefined) this.props.area = data.area
    if (data.coefficient !== undefined)
      this.props.coefficient = roundCoefficient(data.coefficient)
    if (data.active !== undefined) this.props.active = data.active
    this.props.updatedAt = new Date()
  }

  deactivate() {
    this.update({ active: false })
  }
}
