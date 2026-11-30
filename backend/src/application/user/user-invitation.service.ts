import { EmailService } from '@/base/contracts/email-service'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import { TxManager } from '@/base/contracts/tx-manager'
import { escapeHtml } from '@/base/util/helper'
import { Injectable } from '@/base/util/injectable'
import { Role } from '@/domain/role/role'
import { RoleError } from '@/domain/role/role-error'
import { RoleRepository } from '@/domain/role/role-repository'
import { User } from '@/domain/user/user'
import { UserError } from '@/domain/user/user-error'
import { UserRepository } from '@/domain/user/user-repository'
import { VerifyCode } from '@/domain/verify-code/verify-code'
import { VerifyCodeRepository } from '@/domain/verify-code/verify-code-repository'
import { Logger } from '@nestjs/common'
import { randomBytes, randomInt, randomUUID } from 'node:crypto'

const OTP_EXPIRATION_MS = 15 * 60 * 1000

export interface InvitePerson {
  email: string
  firstName?: string
  lastName?: string
}

export interface InviteResult {
  user: User
  invited: boolean
  emailSent: boolean
}

/**
 * Finds a user by email or, when missing, creates an inactive account with
 * the platform "Cliente" role and emails an activation code (same ALTA_ADMIN
 * flow used by the users admin). Used when linking people to condominiums
 * and units.
 */
@Injectable()
export class UserInvitationService {
  private readonly logger = new Logger(UserInvitationService.name)

  constructor(
    private readonly userRepo: UserRepository,
    private readonly roleRepo: RoleRepository,
    private readonly verifyCodeRepo: VerifyCodeRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly txManager: TxManager,
    private readonly emailService: EmailService,
  ) { }

  async findOrInvite(person: InvitePerson): Promise<InviteResult> {
    const email = person.email.trim().toLowerCase()
    const existing = await this.userRepo.findByEmail(email)
    if (existing) return { user: existing, invited: false, emailSent: false }

    const firstName = person.firstName?.trim()
    const lastName = person.lastName?.trim()
    if (!firstName || !lastName) throw UserError.NamesRequiredToInvite()

    const role = await this.roleRepo.findByName(Role.CLIENTE)
    if (!role) throw RoleError.NotExists()

    // Never shared: the owner replaces it during activation.
    const hashedPassword = await this.passwordHasher.hash(
      randomBytes(32).toString('hex'),
    )
    const user = User.create({
      id: randomUUID(),
      email,
      password: hashedPassword,
      firstName,
      lastName,
      roleId: role.id,
    })

    const otp = randomInt(100000, 1000000).toString()
    const verifyCode = VerifyCode.create({
      id: randomUUID(),
      userId: user.id,
      code: otp,
      purpose: 'ALTA_ADMIN',
      expiration: new Date(Date.now() + OTP_EXPIRATION_MS),
    })

    await this.txManager.run(async () => {
      await this.userRepo.insert(user)
      await this.verifyCodeRepo.insert(verifyCode)
    })

    const emailSent = await this.sendInvitation(user.email, otp)
    return { user, invited: true, emailSent }
  }

  private async sendInvitation(email: string, otp: string): Promise<boolean> {
    try {
      const activationUrl = new URL('/activar-cuenta', process.env.FRONTEND_URL)
      activationUrl.searchParams.set('email', email)
      const href = escapeHtml(activationUrl.toString())

      const html =
        '<h1>¡Bienvenido a Vivania!</h1>' +
        '<p>La administración de tu copropiedad te registró en la ' +
        'plataforma. ' +
        'Para activar tu cuenta y elegir tu contraseña, ingresa el ' +
        `código <b>${escapeHtml(otp)}</b> en este enlace:</p>` +
        `<p><a href="${href}">Activar mi cuenta</a></p>` +
        '<p>El código expirará en 15 minutos.</p>'

      await this.emailService.send(email, 'Activa tu cuenta en Vivania', html)
      return true
    } catch {
      this.logger.error('No se pudo enviar el correo de invitación.')
      return false
    }
  }
}
