import { Command } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { RegisterProxyHandler } from './register-proxy.handler'

export interface RegisterProxyDTO {
  assemblyId: string
  grantorUserId: string
  holderName: string
  holderDocument: string
  holderEmail: string
  /** Key of the uploaded signed proxy (POST /uploads), optional. */
  uploadKey?: string | null
}

export class RegisterProxyCommand extends Command<IdResult> {
  readonly handlerType = RegisterProxyHandler
  readonly behaviorTypes = [LoggingBehavior]

  constructor(readonly input: RegisterProxyDTO) {
    super()
  }
}
