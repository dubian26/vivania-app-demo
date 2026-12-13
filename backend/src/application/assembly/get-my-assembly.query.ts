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
  /** F3-05: registration at the desk; leftAt while out of the room. */
  presence: { registeredAt: Date; leftAt: Date | null } | null
  /** F3-05: «Me retiro» is offered while the desk is open. */
  canLeave: boolean
}

export class GetMyAssemblyQuery extends Query<MyAssemblyResult> {
  readonly handlerType = GetMyAssemblyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
