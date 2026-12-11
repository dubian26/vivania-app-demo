import { CondominiumAccessService } from '@/application/membership/condominium-access.service'
import { UserInvitationService } from '@/application/user/user-invitation.service'
import { EmailService } from '@/base/contracts/email-service'
import { FileStorage } from '@/base/contracts/file-storage'
import { OauthTokenVerifier } from '@/base/contracts/oauth-token-verifier'
import { PasswordHasher } from '@/base/contracts/password-hasher'
import { Validator } from '@/base/contracts/validator'
import { Mediator } from '@/base/mediator'
import { AuthService } from '@/base/util/auth-service'
import { ContextStorage } from '@/base/util/context-storage'
import { ZodValidator } from '@/base/util/zod-validator'
import { BcryptPasswordHasher } from '@/shared/util/bcrypt-password-hasher'
import { BrevoEmailService } from '@/shared/util/brevo-email-service'
import { LocalFileStorage } from '@/shared/util/local-file-storage'
import { VercelBlobStorage } from '@/shared/util/vercel-blob-storage'
import { GoogleOauthTokenVerifier } from '@/shared/util/google-oauth-token-verifier'
import { NestMediator } from '@/shared/util/nest-mediator'
import { LoggingBehavior } from '@/shared/util/logging-behavior'
import { Global, Module } from '@nestjs/common'

@Global()
@Module({
  providers: [
    {
      provide: PasswordHasher,
      useClass: BcryptPasswordHasher,
    },
    {
      provide: EmailService,
      useClass: BrevoEmailService,
    },
    {
      // D-026: private Vercel Blob when its token is set, else local disk.
      provide: FileStorage,
      useClass: process.env.BLOB_READ_WRITE_TOKEN
        ? VercelBlobStorage
        : LocalFileStorage,
    },
    {
      provide: OauthTokenVerifier,
      useClass: GoogleOauthTokenVerifier,
    },
    {
      provide: Validator,
      useClass: ZodValidator,
    },
    {
      provide: Mediator,
      useClass: NestMediator,
    },
    ContextStorage,
    AuthService,
    CondominiumAccessService,
    UserInvitationService,
    LoggingBehavior,
  ],
  exports: [
    PasswordHasher,
    EmailService,
    FileStorage,
    OauthTokenVerifier,
    Validator,
    ContextStorage,
    AuthService,
    CondominiumAccessService,
    UserInvitationService,
    Mediator,
  ],
})
export class UtilModule {}
