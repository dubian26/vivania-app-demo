import { EmailService } from '@/base/contracts/email-service'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import { TxManager } from '@/base/contracts/tx-manager'
import { Validator } from '@/base/contracts/validator'
import { RequestHandler } from '@/base/mediator'
import { IdResult } from '@/base/models/id-result'
import { escapeHtml } from '@/base/util/helper'
import { Injectable } from '@/base/util/injectable'
import { User } from '@/domain/user/user'
import { UserError } from '@/domain/user/user-error'
import { UserRepository } from '@/domain/user/user-repository'
import { VerifyCode } from '@/domain/verify-code/verify-code'
import { VerifyCodeRepository } from '@/domain/verify-code/verify-code-repository'
import { randomInt, randomUUID } from 'node:crypto'
import type { RegisterUserCommand } from './register-user.command'
import { registerUserSchema } from './register-user.schema'

const OTP_EXPIRATION_MS = 15 * 60 * 1000

const PENDING_MESSAGE =
  'Ya existía una cuenta pendiente con este email. Te enviamos un código ' +
  'para verificarlo y activarla con tu contraseña.'

const REGISTERED_MESSAGE =
  'Usuario creado. Por favor verifica tu email con el código OTP enviado.'

/**
 * Self-registration from the login page. The account gets no platform role:
 * what the person can see comes from the memberships the condominium
 * administration grants (before or after this registration).
 *
 * When the email belongs to a pending account (invited by an administrator,
 * or registered before but never verified) nothing is changed here: only a
 * new code is sent to that email. The password is applied by
 * VerifyUserHandler together with the code, so only the owner of the
 * mailbox can claim the account, and its memberships are kept. A verified
 * account is never touched.
 */
@Injectable()
export class RegisterUserHandler
  implements RequestHandler<RegisterUserCommand, IdResult> {
  constructor(
    private readonly validator: Validator,
    private readonly userRepo: UserRepository,
    private readonly verifyCodeRepo: VerifyCodeRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly txManager: TxManager,
    private readonly emailService: EmailService,
  ) { }

  async handle(request: RegisterUserCommand): Promise<IdResult> {
    const input = this.validator.parse(registerUserSchema, request.input)
    const email = input.email.trim().toLowerCase()

    const existing = await this.userRepo.findByEmail(email)
    if (existing && !existing.pending) throw UserError.AlreadyExists()

    let user = existing
    if (!user) user = await this.newUser(email, input)

    const otp = randomInt(100000, 1000000).toString()
    const verifyCode = VerifyCode.create({
      id: randomUUID(),
      userId: user.id,
      code: otp,
      purpose: 'REGISTRO',
      expiration: new Date(Date.now() + OTP_EXPIRATION_MS),
    })

    const isNew = !existing
    await this.txManager.run(async () => {
      if (isNew) await this.userRepo.insert(user)

      await this.verifyCodeRepo.insert(verifyCode)

      const subject = 'Verifica tu correo electrónico'
      const emailHtml =
        '<h1>¡Bienvenido a Vivania!</h1>' +
        `<p>Tu código de verificación es: <b>${escapeHtml(otp)}</b></p>` +
        '<p>Este código expirará en 15 minutos.</p>'

      await this.emailService.send(user.email, subject, emailHtml)
    })

    const message = isNew ? REGISTERED_MESSAGE : PENDING_MESSAGE
    return { id: user.id, message }
  }

  private async newUser(
    email: string,
    input: { password: string; firstName: string; lastName: string },
  ): Promise<User> {
    const hashedPassword = await this.passwordHasher.hash(input.password)
    return User.create({
      id: randomUUID(),
      email,
      password: hashedPassword,
      firstName: input.firstName,
      lastName: input.lastName,
    })
  }
}
