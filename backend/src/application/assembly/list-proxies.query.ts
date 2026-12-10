import { Query } from '@/base/mediator'
import type {
  ProxyHolder,
  ProxyOrigin,
  ProxyStatus,
} from '@/domain/assembly/assembly-proxy'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ListProxiesHandler } from './list-proxies.handler'
import type { RollOwnerUnits } from './proxy-roll'

export interface ProxyResult {
  id: string
  grantorUserId: string
  grantorName: string
  grantorUnits: string[]
  grantorCoefficient: number
  holder: ProxyHolder
  status: ProxyStatus
  origin: ProxyOrigin
  file: { name: string; contentType: string } | null
  reviewedAt: Date | null
  rejectReason: string | null
  createdAt: Date
}

export interface ProxiesResult {
  assemblyId: string
  /** Proxies can be registered and reviewed now. */
  open: boolean
  maxProxiesPerPerson: number | null
  proxies: ProxyResult[]
  /** Owners of the roll without a pending or approved proxy. */
  availableGrantors: Omit<RollOwnerUnits, 'email'>[]
}

export class ListProxiesQuery extends Query<ProxiesResult> {
  readonly handlerType = ListProxiesHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly assemblyId: string) {
    super()
  }
}
