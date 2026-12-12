import { Query } from '@/base/mediator'
import type { AssemblyStatus, AssemblyType } from '@/domain/assembly/assembly'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ListMyAssembliesHandler } from './list-my-assemblies.handler'

export interface MyAssemblyItem {
  id: string
  type: AssemblyType
  scheduledAt: Date
  location: string
  status: AssemblyStatus
}

export class ListMyAssembliesQuery extends Query<MyAssemblyItem[]> {
  readonly handlerType = ListMyAssembliesHandler
  readonly behaviorTypes = [LoggingBehavior]
}
