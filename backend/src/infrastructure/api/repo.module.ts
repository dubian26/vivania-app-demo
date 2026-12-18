import { RoleRepository } from '@/domain/role/role-repository'
import { UserRepository } from '@/domain/user/user-repository'
import { VerifyCodeRepository } from '@/domain/verify-code/verify-code-repository'
import { PermissionRepository } from '@/domain/permission/permission-repository'
import { PrismaDbContext } from '@/infrastructure/repositories/prisma-db-context'
import { PrismaPermissionRepository } from '@/infrastructure/repositories/prisma-permission-repository'
import { PrismaRoleRepository } from '@/infrastructure/repositories/prisma-role-repository'
import { PrismaTxManager } from '@/infrastructure/repositories/prisma-tx-manager'
import { PrismaUserRepository } from '@/infrastructure/repositories/prisma-user-repository'
import { PrismaVerifyCodeRepository } from '@/infrastructure/repositories/prisma-verify-code-repository'
import { TxManager } from '@/base/contracts/tx-manager'
import { CondominiumRepository } from '@/domain/condominium/condominium-repository'
import { MembershipRepository } from '@/domain/membership/membership-repository'
import { UnitRepository } from '@/domain/unit/unit-repository'
import { PrismaCondominiumRepository } from '@/infrastructure/repositories/prisma-condominium-repository'
import { PrismaMembershipRepository } from '@/infrastructure/repositories/prisma-membership-repository'
import { PrismaUnitRepository } from '@/infrastructure/repositories/prisma-unit-repository'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import { PrismaAssemblyRepository } from '@/infrastructure/repositories/prisma-assembly-repository'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { AssemblyEventRepository } from '@/domain/assembly/assembly-event-repository'
import { AttendeeRepository } from '@/domain/assembly/attendee-repository'
import { VerificationRepository } from '@/domain/assembly/verification-repository'
import { VotingRepository } from '@/domain/assembly/voting-repository'
import { PrismaVotingRepository } from '@/infrastructure/repositories/prisma-voting-repository'
import { ProposalRepository } from '@/domain/assembly/proposal-repository'
import { PrismaProposalRepository } from '@/infrastructure/repositories/prisma-proposal-repository'
import { PrismaVerificationRepository } from '@/infrastructure/repositories/prisma-verification-repository'
import { PrismaAttendeeRepository } from '@/infrastructure/repositories/prisma-attendee-repository'
import { PrismaAssemblyEventRepository } from '@/infrastructure/repositories/prisma-assembly-event-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { PrismaAssemblyRollRepository } from '@/infrastructure/repositories/prisma-assembly-roll-repository'
import { PrismaAgendaRepository } from '@/infrastructure/repositories/prisma-agenda-repository'
import { AssemblyDocumentRepository } from '@/domain/assembly/assembly-document-repository'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { PrismaAssemblyDocumentRepository } from '@/infrastructure/repositories/prisma-assembly-document-repository'
import { PrismaAssemblyProxyRepository } from '@/infrastructure/repositories/prisma-assembly-proxy-repository'
import { UploadRepository } from '@/domain/upload/upload-repository'
import { PrismaUploadRepository } from '@/infrastructure/repositories/prisma-upload-repository'
import { PlatformSettingRepository } from '@/domain/setting/platform-setting-repository'
import { PrismaPlatformSettingRepository } from '@/infrastructure/repositories/prisma-platform-setting-repository'
import { AuditRepository } from '@/domain/assembly/audit-repository'
import { MinutesReviewRepository } from '@/domain/assembly/minutes-review-repository'
import { PrismaMinutesReviewRepository } from '@/infrastructure/repositories/prisma-minutes-review-repository'
import { PrismaAuditRepository } from '@/infrastructure/repositories/prisma-assembly-audit-repository'
import { Global, Module } from '@nestjs/common'

@Global()
@Module({
  providers: [
    PrismaDbContext,
    {
      provide: TxManager,
      useClass: PrismaTxManager,
    },
    {
      provide: AuditRepository,
      useClass: PrismaAuditRepository,
    },
    {
      provide: MinutesReviewRepository,
      useClass: PrismaMinutesReviewRepository,
    },
    {
      provide: UserRepository,
      useClass: PrismaUserRepository,
    },
    {
      provide: RoleRepository,
      useClass: PrismaRoleRepository,
    },
    {
      provide: PermissionRepository,
      useClass: PrismaPermissionRepository,
    },
    {
      provide: VerifyCodeRepository,
      useClass: PrismaVerifyCodeRepository,
    },
    {
      provide: CondominiumRepository,
      useClass: PrismaCondominiumRepository,
    },
    {
      provide: MembershipRepository,
      useClass: PrismaMembershipRepository,
    },
    {
      provide: UnitRepository,
      useClass: PrismaUnitRepository,
    },
    {
      provide: AssemblyRepository,
      useClass: PrismaAssemblyRepository,
    },
    {
      provide: AgendaRepository,
      useClass: PrismaAgendaRepository,
    },
    {
      provide: AssemblyEventRepository,
      useClass: PrismaAssemblyEventRepository,
    },
    {
      provide: AttendeeRepository,
      useClass: PrismaAttendeeRepository,
    },
    {
      provide: VerificationRepository,
      useClass: PrismaVerificationRepository,
    },
    {
      provide: VotingRepository,
      useClass: PrismaVotingRepository,
    },
    {
      provide: ProposalRepository,
      useClass: PrismaProposalRepository,
    },
    {
      provide: AssemblyRollRepository,
      useClass: PrismaAssemblyRollRepository,
    },
    {
      provide: AssemblyDocumentRepository,
      useClass: PrismaAssemblyDocumentRepository,
    },
    {
      provide: AssemblyProxyRepository,
      useClass: PrismaAssemblyProxyRepository,
    },
    {
      provide: UploadRepository,
      useClass: PrismaUploadRepository,
    },
    {
      provide: PlatformSettingRepository,
      useClass: PrismaPlatformSettingRepository,
    },
  ],
  exports: [
    AuditRepository,
    MinutesReviewRepository,
    UserRepository,
    RoleRepository,
    PermissionRepository,
    VerifyCodeRepository,
    CondominiumRepository,
    MembershipRepository,
    UnitRepository,
    AssemblyRepository,
    AgendaRepository,
    AssemblyEventRepository,
    AttendeeRepository,
    VerificationRepository,
    VotingRepository,
    ProposalRepository,
    AssemblyRollRepository,
    AssemblyDocumentRepository,
    AssemblyProxyRepository,
    UploadRepository,
    PlatformSettingRepository,
    TxManager,
  ],
})
export class RepoModule {}
