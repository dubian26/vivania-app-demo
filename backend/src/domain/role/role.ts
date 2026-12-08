// PLATFORM roles go on Users.roleId; CONDOMINIUM roles are granted through
// memberships inside a condominium.
export type RoleScope = 'PLATFORM' | 'CONDOMINIUM'

export interface RoleCreate {
  id: string
  name: string
  description: string | null
  scope?: RoleScope
}

export interface RoleProps {
  id: string
  name: string
  description: string | null
  scope: RoleScope
  createdAt: Date
  updatedAt: Date
}

export class Role {
  private constructor(private props: RoleProps) { }

  get id() {
    return this.props.id
  }
  get name() {
    return this.props.name
  }
  get description() {
    return this.props.description
  }
  get scope() {
    return this.props.scope
  }
  get createdAt() {
    return this.props.createdAt
  }
  get updatedAt() {
    return this.props.updatedAt
  }

  // Constantes y Evaluadores
  // D-023: platform administrator and condominium administrator.
  public static readonly ADMIN = 'Webadmin'
  public static readonly ADMIN_COPROPIEDAD = 'Administrador'
  public static readonly PROPIETARIO = 'Propietario'
  public static readonly RESIDENTE = 'Residente'
  public static readonly OPERADOR_MESA = 'Operador de mesa'
  public static readonly MODERADOR = 'Moderador'

  static create(data: RoleCreate): Role {
    return new Role({
      id: data.id,
      name: data.name,
      description: data.description,
      scope: data.scope ?? 'PLATFORM',
      createdAt: new Date(),
      updatedAt: new Date(),
    })
  }

  static fromDB(data: RoleProps) {
    return new Role(data)
  }

  toDB(): RoleProps {
    return this.props
  }

  toResult() {
    return {
      id: this.props.id,
      name: this.props.name,
      description: this.props.description,
      scope: this.props.scope,
      createdAt: this.props.createdAt,
      updatedAt: this.props.updatedAt,
    }
  }

  private touch() {
    this.props.updatedAt = new Date()
  }

  rename(name: string) {
    this.props.name = name
    this.touch()
  }

  changeScope(scope: RoleScope) {
    this.props.scope = scope
    this.touch()
  }

  updateDescription(description: string | null) {
    this.props.description = description
    this.touch()
  }
}
