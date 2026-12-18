export type VotingBasis = 'COEFFICIENT' | 'UNIT'

export interface CondominiumRules {
  // Minimum share of coefficients present to deliberate (Ley 675 art. 45:
  // "more than half"), stored as a percentage.
  quorumPercent: number
  // Qualified majority for the decisions listed in art. 46 (default 70%).
  qualifiedMajorityPercent: number
  // Max proxies a single attendee may carry. Null means no limit.
  maxProxiesPerPerson: number | null
  votingBasis: VotingBasis
  delinquentCanVote: boolean
  // Minimum calendar days between the notice (convocatoria) and the
  // assembly. Ley 675 art. 39 asks at least 15 for the ordinary one.
  ordinaryNoticeDays: number
  extraordinaryNoticeDays: number
  // F4-05 (D-043): whether Saturday is a business day when counting the
  // three days to the second call (art. 41). The law is read both ways.
  saturdayIsBusinessDay: boolean
}

/** Floor of art. 39 for the ordinary assembly. */
export const LEGAL_ORDINARY_NOTICE_DAYS = 15

export interface CondominiumCreate {
  id: string
  name: string
  taxId: string
  address: string
  city: string
  phone: string | null
  email: string | null
}

export interface CondominiumProps extends CondominiumCreate, CondominiumRules {
  active: boolean
  createdAt: Date
  updatedAt: Date
}

export type CondominiumUpdate = Partial<Omit<CondominiumCreate, 'id'>> & {
  active?: boolean
}

export const DEFAULT_RULES: CondominiumRules = {
  quorumPercent: 50,
  qualifiedMajorityPercent: 70,
  maxProxiesPerPerson: null,
  votingBasis: 'COEFFICIENT',
  delinquentCanVote: true,
  ordinaryNoticeDays: 15,
  extraordinaryNoticeDays: 15,
  saturdayIsBusinessDay: true,
}

export class Condominium {
  private constructor(private props: CondominiumProps) { }

  get id() {
    return this.props.id
  }
  get name() {
    return this.props.name
  }
  get taxId() {
    return this.props.taxId
  }
  get active() {
    return this.props.active
  }

  static create(data: CondominiumCreate): Condominium {
    return new Condominium({
      ...data,
      ...DEFAULT_RULES,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  static fromDB(data: CondominiumProps) {
    return new Condominium(data)
  }

  toDB(): CondominiumProps {
    return this.props
  }

  toResult() {
    const {
      quorumPercent,
      qualifiedMajorityPercent,
      maxProxiesPerPerson,
      votingBasis,
      delinquentCanVote,
      ordinaryNoticeDays,
      extraordinaryNoticeDays,
      saturdayIsBusinessDay,
      ...rest
    } = this.props
    return {
      ...rest,
      rules: {
        quorumPercent,
        qualifiedMajorityPercent,
        maxProxiesPerPerson,
        votingBasis,
        delinquentCanVote,
        ordinaryNoticeDays,
        extraordinaryNoticeDays,
        saturdayIsBusinessDay,
      },
    }
  }

  rules(): CondominiumRules {
    return {
      quorumPercent: this.props.quorumPercent,
      qualifiedMajorityPercent: this.props.qualifiedMajorityPercent,
      maxProxiesPerPerson: this.props.maxProxiesPerPerson,
      votingBasis: this.props.votingBasis,
      delinquentCanVote: this.props.delinquentCanVote,
      ordinaryNoticeDays: this.props.ordinaryNoticeDays,
      extraordinaryNoticeDays: this.props.extraordinaryNoticeDays,
      saturdayIsBusinessDay: this.props.saturdayIsBusinessDay,
    }
  }

  private touch() {
    this.props.updatedAt = new Date()
  }

  update(data: CondominiumUpdate) {
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) Object.assign(this.props, { [key]: value })
    }
    this.touch()
  }

  updateRules(rules: CondominiumRules) {
    Object.assign(this.props, rules)
    this.touch()
  }

  deactivate() {
    this.props.active = false
    this.touch()
  }
}
