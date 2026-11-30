export interface MembershipCreate {
  id: string
  userId: string
  condominiumId: string
  roleId: string
}

export interface MembershipProps extends MembershipCreate {
  active: boolean
  createdAt: Date
  updatedAt: Date
}

/** Read model used by listings (joins user, role and condominium names). */
export interface MembershipDetail {
  id: string
  userId: string
  condominiumId: string
  roleId: string
  active: boolean
  createdAt: Date
  userEmail: string
  userFirstName: string
  userLastName: string
  roleName: string
  condominiumName: string
  condominiumCity: string
  condominiumActive: boolean
}

/** Links a user to a condominium with a condominium-scoped role. */
export class Membership {
  private constructor(private props: MembershipProps) { }

  get id() {
    return this.props.id
  }
  get userId() {
    return this.props.userId
  }
  get condominiumId() {
    return this.props.condominiumId
  }
  get roleId() {
    return this.props.roleId
  }
  get active() {
    return this.props.active
  }

  static create(data: MembershipCreate): Membership {
    return new Membership({
      ...data,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  static fromDB(data: MembershipProps) {
    return new Membership(data)
  }

  toDB(): MembershipProps {
    return this.props
  }

  private touch() {
    this.props.updatedAt = new Date()
  }

  changeRole(roleId: string) {
    this.props.roleId = roleId
    this.touch()
  }

  setActive(active: boolean) {
    this.props.active = active
    this.touch()
  }
}
