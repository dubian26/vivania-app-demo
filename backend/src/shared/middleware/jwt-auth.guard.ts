import { CanActivate, ExecutionContext } from '@nestjs/common'
import { Reflector } from '@nestjs/core'
import { FastifyRequest } from 'fastify'
import jwt from 'jsonwebtoken'

import { BaseError } from '@/base/errors/base-error'
import { CondominiumAccessService } from '@/application/membership/condominium-access.service'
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

    const token = this.verifyToken(accessToken)

    // Read the account again: inactive users are rejected (401) even with a
    // valid token, and the platform role is the current one.
    request.user = await this.accessService.currentUser(token)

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
  }

  private verifyToken(accessToken: string): UserInfo {
    try {
      const jwtSecret = process.env.JWT_SECRET || ''
      return jwt.verify(accessToken, jwtSecret) as UserInfo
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
