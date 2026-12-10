export type ProxyStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'REVOKED'
export type ProxyOrigin = 'OWNER' | 'ADMIN'

/** Person who represents the owner; anyone (D-026). */
export interface ProxyHolder {
  userId: string | null
  name: string
  document: string
  email: string
}

export interface ProxyFile {
  key: string
  name: string
  contentType: string
}

export interface AssemblyProxyProps {
  id: string
  assemblyId: string
  grantorUserId: string
  grantorName: string
  holder: ProxyHolder
  status: ProxyStatus
  origin: ProxyOrigin
  file: ProxyFile | null
  reviewedBy: string | null
  reviewedAt: Date | null
  rejectReason: string | null
  createdAt: Date
  updatedAt: Date
}

/** Statuses that still count: one per owner and assembly. */
export const ACTIVE_PROXY_STATUSES: ProxyStatus[] = ['PENDING', 'APPROVED']

const normalize = (value: string) => value.trim().toLowerCase()

/**
 * F2-08: proxy (poder). The owner grants it in the app or the
 * administration registers the signed one; the administration approves
 * or rejects it. Pending -> Approved | Rejected; the owner may revoke it
 * while pending or approved.
 */
export class AssemblyProxy {
  private constructor(private props: AssemblyProxyProps) {}

  get id() {
    return this.props.id
  }
  get assemblyId() {
    return this.props.assemblyId
  }
  get grantorUserId() {
    return this.props.grantorUserId
  }
  get holder() {
    return this.props.holder
  }
  get status() {
    return this.props.status
  }
  get file() {
    return this.props.file
  }
  get isActive() {
    return ACTIVE_PROXY_STATUSES.includes(this.props.status)
  }

  static create(
    data: Omit<
      AssemblyProxyProps,
      | 'status'
      | 'reviewedBy'
      | 'reviewedAt'
      | 'rejectReason'
      | 'createdAt'
      | 'updatedAt'
    >,
  ) {
    const now = new Date()
    return new AssemblyProxy({
      ...data,
      holder: {
        ...data.holder,
        name: data.holder.name.trim(),
        document: data.holder.document.trim(),
        email: normalize(data.holder.email),
      },
      status: 'PENDING',
      reviewedBy: null,
      reviewedAt: null,
      rejectReason: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  static fromDB(data: AssemblyProxyProps) {
    return new AssemblyProxy(data)
  }

  toDB(): AssemblyProxyProps {
    return this.props
  }

  /** Same person: same e-mail or same identity document. */
  heldBy(holder: Pick<ProxyHolder, 'email' | 'document'>) {
    return (
      this.props.holder.email === normalize(holder.email) ||
      this.props.holder.document === holder.document.trim()
    )
  }

  approve(reviewerId: string) {
    this.review('APPROVED', reviewerId, null)
  }

  reject(reviewerId: string, reason: string) {
    this.review('REJECTED', reviewerId, reason.trim())
  }

  revoke() {
    this.props.status = 'REVOKED'
    this.props.updatedAt = new Date()
  }

  private review(
    status: ProxyStatus,
    reviewerId: string,
    reason: string | null,
  ) {
    const now = new Date()
    this.props.status = status
    this.props.reviewedBy = reviewerId
    this.props.reviewedAt = now
    this.props.rejectReason = reason
    this.props.updatedAt = now
  }
}

export abstract class AssemblyProxyRepository {
  /** Newest first. */
  abstract listByAssembly(assemblyId: string): Promise<AssemblyProxy[]>
  abstract findById(
    assemblyId: string,
    id: string,
  ): Promise<AssemblyProxy | null>
  abstract insert(proxy: AssemblyProxy): Promise<void>
  abstract update(proxy: AssemblyProxy): Promise<void>
}
