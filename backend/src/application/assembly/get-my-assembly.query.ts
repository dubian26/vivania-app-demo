import type { SignerRole } from '@/domain/assembly/minutes-review'
import { Query } from '@/base/mediator'
import type {
  AssemblyStatus,
  AssemblyType,
} from '@/domain/assembly/assembly'
import type {
  ProxyOrigin,
  ProxyStatus,
} from '@/domain/assembly/assembly-proxy'
import type { NoQrReason } from '@/domain/assembly/attendee'
import type { UnitType } from '@/domain/unit/unit'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { GetMyAssemblyHandler } from './get-my-assembly.handler'

export interface MyAssemblyResult {
  id: string
  condominiumName: string
  type: AssemblyType
  scheduledAt: Date
  location: string
  status: AssemblyStatus
  /** F4-05: set on a second call (D-043). */
  secondCallOf: string | null
  agenda: { position: number; title: string; voted: boolean }[]
  documents: { id: string; title: string; fileName: string; size: number }[]
  units: {
    type: UnitType
    tower: string
    number: string
    coefficient: number
  }[]
  coefficient: number
  /** Proxy the person granted (pending or approved). */
  grantedProxy: {
    id: string
    status: ProxyStatus
    origin: ProxyOrigin
    holderName: string
    holderEmail: string
  } | null
  /** Proxies the person holds, with what each one brings. */
  heldProxies: {
    id: string
    status: ProxyStatus
    grantorName: string
    units: string[]
    coefficient: number
  }[]
  proxiesOpen: boolean
  /** F2-10: personal QR, while the assembly is convened and not over. */
  qr: { token: string; expiresAt: Date } | null
  noQrReason: NoQrReason | 'CLOSED'
  /**
   * F4-02/F4-03 (D-041): `published` once approved (the PDF is in
   * GET mine/minutes); `role` when the person signs the minutes.
   */
  minutes: {
    published: boolean
    inReview: boolean
    role: SignerRole | null
    approvedAt: Date | null
  }
}

export class GetMyAssemblyQuery extends Query<MyAssemblyResult> {
  readonly handlerType = GetMyAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
