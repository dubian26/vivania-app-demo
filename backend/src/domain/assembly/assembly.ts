export const ASSEMBLY_TYPES = ['ORDINARY', 'EXTRAORDINARY'] as const
export type AssemblyType = (typeof ASSEMBLY_TYPES)[number]

// Only in-person assemblies in the MVP (D-003); mixed/virtual is F5-08.
export const ASSEMBLY_MODALITIES = ['IN_PERSON'] as const
export type AssemblyModality = (typeof ASSEMBLY_MODALITIES)[number]

/**
 * Life cycle (F2-02). Preparation (Phase 2) uses DRAFT and CONVENED; the
 * rest are driven on the day of the assembly (Phase 3).
 */
export const ASSEMBLY_STATUSES = [
  'DRAFT',
  'CONVENED',
  'REGISTRATION',
  'IN_PROGRESS',
  'SUSPENDED',
  'FINISHED',
] as const
export type AssemblyStatus = (typeof ASSEMBLY_STATUSES)[number]

/**
 * Allowed transitions (D-022). REGISTRATION -> FINISHED closes a meeting
 * that never reached quorum; a suspended meeting resumes or ends.
 */
export const ASSEMBLY_TRANSITIONS: Record<AssemblyStatus, AssemblyStatus[]> =
  {
    DRAFT: ['CONVENED'],
    CONVENED: ['REGISTRATION'],
    REGISTRATION: ['IN_PROGRESS', 'FINISHED'],
    IN_PROGRESS: ['SUSPENDED', 'FINISHED'],
    SUSPENDED: ['IN_PROGRESS', 'FINISHED'],
    FINISHED: [],
  }

export const canTransition = (from: AssemblyStatus, to: AssemblyStatus) => {
  const allowed = ASSEMBLY_TRANSITIONS[from]
  return allowed.includes(to)
}

export interface AssemblyCreate {
  id: string
  condominiumId: string
  type: AssemblyType
  modality: AssemblyModality
  scheduledAt: Date
  location: string
}

export interface AssemblyProps extends AssemblyCreate {
  status: AssemblyStatus
  convenedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export type AssemblyUpdate = Partial<
  Pick<AssemblyProps, 'type' | 'scheduledAt' | 'location'>
>

/**
 * Assembly of co-owners of a condominium (Ley 675, arts. 37-39). It is
 * prepared as a draft and its data is fixed once it is convened.
 */
export class Assembly {
  private constructor(private props: AssemblyProps) { }

  get id() {
    return this.props.id
  }
  get condominiumId() {
    return this.props.condominiumId
  }
  get type() {
    return this.props.type
  }
  get modality() {
    return this.props.modality
  }
  get scheduledAt() {
    return this.props.scheduledAt
  }
  get location() {
    return this.props.location
  }
  get status() {
    return this.props.status
  }
  get convenedAt() {
    return this.props.convenedAt
  }
  get isDraft() {
    return this.props.status === 'DRAFT'
  }

  /**
   * D-024: the assembly may still change its agenda when it opens, until
   * the first item is finished. Phase 3 adds that check when items get a
   * state; for now only a finished assembly locks it.
   */
  get agendaEditable() {
    return this.props.status !== 'FINISHED'
  }

  static create(data: AssemblyCreate): Assembly {
    const now = new Date()
    return new Assembly({
      ...data,
      location: data.location.trim(),
      status: 'DRAFT',
      convenedAt: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  static fromDB(data: AssemblyProps) {
    return new Assembly(data)
  }

  toDB(): AssemblyProps {
    return this.props
  }

  toResult() {
    return { ...this.props }
  }

  /** Only drafts change: a convened assembly keeps what was announced. */
  update(data: AssemblyUpdate) {
    if (data.type !== undefined) this.props.type = data.type
    if (data.scheduledAt !== undefined)
      this.props.scheduledAt = data.scheduledAt
    if (data.location !== undefined) this.props.location = data.location.trim()
    this.props.updatedAt = new Date()
  }

  /** Moves to the next status; callers check canTransition first. */
  transitionTo(status: AssemblyStatus, at = new Date()) {
    if (status === 'CONVENED') this.props.convenedAt = at
    this.props.status = status
    this.props.updatedAt = at
  }
}
