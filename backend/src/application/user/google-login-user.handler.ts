import {
  OauthTokenVerifier,
  type OauthTokenPayload,
} from '@/base/contracts/oauth-token-verifier'
import { Validator } from '@/base/contracts/validator'
import { BaseError } from '@/base/errors/base-error'
import { CustomError } from '@/base/errors/custom-error'
import { RequestHandler } from '@/base/mediator'
import { UserInfo } from '@/base/models/user-info'
import { Injectable } from '@/base/util/injectable'
import { User } from '@/domain/user/user'
import { UserError } from '@/domain/user/user-error'
import { UserRepository } from '@/domain/user/user-repository'
import { randomUUID } from 'node:crypto'
import type { GoogleLoginUserCommand } from './google-login-user.command'
import { googleLoginUserSchema } from './google-login-user.schema'

@Injectable()
export class GoogleLoginUserHandler implements RequestHandler<GoogleLoginUserCommand, UserInfo> {
  constructor(
    private readonly validator: Validator,
    private readonly userRepo: UserRepository,
    private readonly oauthTokenVerifier: OauthTokenVerifier,
  ) { }

  async handle(request: GoogleLoginUserCommand): Promise<UserInfo> {
    const input = this.validator.parse(googleLoginUserSchema, request.input)

    try {
      const payload = await this.oauthTokenVerifier.verify(input.token)

      let user = await this.userRepo.findByEmail(payload.email)
      if (user) await this.claimPending(user)
      else user = await this.createUser(payload)

      // Deactivated by an administrator: no new session.
      if (!user.active) throw UserError.Inactive()

      return user.toUserInfo()
    } catch (error) {
      if (error instanceof CustomError) throw error

      console.error('Error en Google Login:', error)
      throw BaseError.GoogleAuthError(
        error instanceof Error ? error.message : 'Error al autenticar con Google.',
      )
    }
  }

  // Google already proved the email: a pending account (invited by an
  // administrator or never verified) is activated with its memberships.
  // An account deactivated by an administrator stays inactive.
  private async claimPending(user: User): Promise<void> {
    if (!user.pending) return

    user.verifyEmail()
    user.activate()
    await this.userRepo.update(user)
  }

  // No platform role: access comes from condominium memberships.
  private async createUser(payload: OauthTokenPayload): Promise<User> {
    const user = User.create({
      id: randomUUID(),
      email: payload.email.toLowerCase(),
      password: '',
      firstName: payload.givenName || 'Usuario',
      lastName: payload.familyName || 'Google',
    })

    user.activate()
    user.verifyEmail()

    await this.userRepo.insert(user)
    return user
  }
}
