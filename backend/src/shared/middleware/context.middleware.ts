import { ContextStorage } from '@/base/util/context-storage'
import { Injectable, NestMiddleware } from '@nestjs/common'
import { FastifyReply, FastifyRequest } from 'fastify'

@Injectable()
export class ContextMiddleware implements NestMiddleware {
  constructor(private readonly contextStorage: ContextStorage) { }

  use(req: FastifyRequest, _res: FastifyReply, next: () => void) {
    const header = req.headers['user-agent']
    const userAgent = typeof header === 'string' ? header.slice(0, 300) : null
    const context = { userInfo: undefined, permissions: [], userAgent }
    this.contextStorage.run(context, () => next())
  }
}
