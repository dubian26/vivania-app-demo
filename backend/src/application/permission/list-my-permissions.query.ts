import { Query } from '@/base/mediator'
import { PermissionModel } from '@/base/models/permission-model'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { ListMyPermissionsHandler } from './list-my-permissions.handler'

export class ListMyPermissionsQuery extends Query<PermissionModel[]> {
  readonly handlerType = ListMyPermissionsHandler
  readonly behaviorTypes = [LoggingBehavior]
}
