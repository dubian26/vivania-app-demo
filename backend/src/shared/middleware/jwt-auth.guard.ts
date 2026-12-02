import { CanActivate, ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { FastifyRequest } from 'fastify'
import jwt from 'jsonwebtoken'

import { BaseError } from '@/base/errors/base-error'
import { CondominiumAccessService } from '@/application/membership/condominium-access.service'
import { SessionUserService } from '@/application/user/session-user.service'
import { UserInfo } from '@/base/models/user-info'
import { ContextStorage } from '@/base/util/context-storage'
import { Injectable } from '@/base/util/injectable'
import { IS_PUBLIC_KEY } from '@/shared/decorators/public.decorator'

type AuthenticatedRequest = FastifyRequest & {
  cookies?: { accessToken?: string }
  user?: UserInfo
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly contextStorage: ContextStorage,
    private readonly accessService: CondominiumAccessService,
    private readonly sessionUser: SessionUserService,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ])

    if (isPublic) {
      return true
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    const accessToken = this.getAccessToken(request)

    if (!accessToken) {
      throw BaseError.TokenNotFound()
    }

    try {
      const jwtSecret = process.env.JWT_SECRET || ''
      request.user = jwt.verify(accessToken, jwtSecret) as UserInfo

      // A user deactivated after login loses access right away (401: the
      // client then tries a refresh, which is rejected too).
      await this.sessionUser.ensureActive(request.user.id)

      // Platform role + role in the active condominium (validated against
      // the current membership, not just trusted from the token).
      const { permissions, condominiumId } =
        await this.accessService.resolveContext(request.user)

      this.contextStorage.set({
        userInfo: request.user,
        permissions,
        condominiumId,
      })

      return true
    } catch {
      throw BaseError.InvalidToken()
    }
  }

  private getAccessToken(request: AuthenticatedRequest): string | undefined {
    const authorizationHeader = request.headers.authorization

    if (
      typeof authorizationHeader === 'string' &&
      authorizationHeader.startsWith('Bearer ')
    ) {
      return authorizationHeader.slice('Bearer '.length).trim()
    }

    return request.cookies?.accessToken
  }
}
