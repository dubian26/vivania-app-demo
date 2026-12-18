import { AddUsualAgendaItemsHandler } from '@/application/assembly/add-usual-agenda-items.handler'
import { ConveneAssemblyHandler } from '@/application/assembly/convene-assembly.handler'
import { CreateAgendaItemHandler } from '@/application/assembly/create-agenda-item.handler'
import { CreateAssemblyHandler } from '@/application/assembly/create-assembly.handler'
import { DeleteAgendaItemHandler } from '@/application/assembly/delete-agenda-item.handler'
import { GetAgendaHandler } from '@/application/assembly/get-agenda.handler'
import { GetAssemblyHandler } from '@/application/assembly/get-assembly.handler'
import { ReorderAgendaHandler } from '@/application/assembly/reorder-agenda.handler'
import { SearchAssembliesHandler } from '@/application/assembly/search-assemblies.handler'
import { UpdateAgendaItemHandler } from '@/application/assembly/update-agenda-item.handler'
import { UpdateAssemblyHandler } from '@/application/assembly/update-assembly.handler'
import { ConvocationService } from '@/application/assembly/convocation.service'
import { SecondCallService } from '@/application/assembly/second-call.service'
import { GetNoticesHandler } from '@/application/assembly/get-notices.handler'
import { GetRollHandler } from '@/application/assembly/get-roll.handler'
import { ResendNoticesHandler } from '@/application/assembly/resend-notices.handler'
import { AddDocumentHandler } from '@/application/assembly/add-document.handler'
import { DeleteDocumentHandler } from '@/application/assembly/delete-document.handler'
import { GetDocumentFileHandler } from '@/application/assembly/get-document-file.handler'
import { GetProxyFileHandler } from '@/application/assembly/get-proxy-file.handler'
import { GrantProxyHandler } from '@/application/assembly/grant-proxy.handler'
import { ListDocumentsHandler } from '@/application/assembly/list-documents.handler'
import { ListProxiesHandler } from '@/application/assembly/list-proxies.handler'
import { ProxyRegistrar } from '@/application/assembly/proxy-registrar.service'
import { RegisterProxyHandler } from '@/application/assembly/register-proxy.handler'
import { ReviewProxyHandler } from '@/application/assembly/review-proxy.handler'
import { RevokeProxyHandler } from '@/application/assembly/revoke-proxy.handler'
import { AttendeeQrService } from '@/application/assembly/attendee-qr.service'
import { GetMyAssemblyHandler } from '@/application/assembly/get-my-assembly.handler'
import { GetMyDocumentFileHandler } from '@/application/assembly/get-my-document-file.handler'
import { ListMyAssembliesHandler } from '@/application/assembly/list-my-assemblies.handler'
import { FinishAgendaItemHandler } from '@/application/assembly/finish-agenda-item.handler'
import { GetAssemblyEventsHandler } from '@/application/assembly/get-assembly-events.handler'
import { GetAssemblyAuditHandler } from '@/application/assembly/get-assembly-audit.handler'
import { AuditService } from '@/application/assembly/audit.service'
import { GetAssemblyMinutesHandler } from '@/application/assembly/get-assembly-minutes.handler'
import { MinutesRenderer } from '@/application/assembly/minutes'
import { ReportRenderer } from '@/application/assembly/assembly-report'
import { GetAssemblyReportHandler } from '@/application/assembly/get-assembly-report.handler'
import { MinutesService } from '@/application/assembly/minutes.service'
import {
  ApproveMyMinutesHandler,
  GetMinutesReviewHandler,
  GetMyMinutesFileHandler,
  GetSignedMinutesHandler,
  MinutesAccess,
  SaveMinutesReviewHandler,
  SignedMinutesHandler,
  SubmitMinutesHandler,
} from '@/application/assembly/minutes-review.handlers'
import { PdfkitMinutesRenderer } from '@/infrastructure/pdf/minutes-pdf'
import { ExcelReportRenderer } from '@/infrastructure/excel/assembly-workbook'
import { StartAgendaItemHandler } from '@/application/assembly/start-agenda-item.handler'
import { TransitionAssemblyHandler } from '@/application/assembly/transition-assembly.handler'
import { DeskService } from '@/application/assembly/desk.service'
import { AssemblyLiveService } from '@/application/assembly/assembly-live.service'
import { LiveGateway } from '../live/live.gateway'
import { GetQuorumHandler } from '@/application/assembly/get-quorum.handler'
import { MoveAttendeeHandler } from '@/application/assembly/move-attendee.handler'
import { QuorumService } from '@/application/assembly/quorum.service'
import { VerificationService } from '@/application/assembly/verification.service'
import {
  CloseVerificationHandler,
  GetVerificationCodeHandler,
  ListVerificationsHandler,
  OpenVerificationHandler,
  VerificationAccess,
} from '@/application/assembly/verification.handlers'
import {
  CastVoteHandler,
  ConfirmPresenceHandler,
  GetPassHandler,
  LeaveByPassHandler,
  PassService,
  PassVotingService,
} from '@/application/assembly/pass.handlers'
import { VotingService } from '@/application/assembly/voting.service'
import {
  CloseVotingHandler,
  ListVotingsHandler,
  OpenVotingHandler,
} from '@/application/assembly/voting.handlers'
import { VotingController } from './voting.controller'
import {
  CreateProposalHandler,
  ListProposalsHandler,
  WithdrawProposalHandler,
} from '@/application/assembly/proposal.handlers'
import { ProposalController } from './proposal.controller'
import { ReleaseDeviceHandler } from '@/application/assembly/release-device.handler'
import { AttendanceController } from './attendance.controller'
import { VerificationController } from './verification.controller'
import { ListAttendeesHandler } from '@/application/assembly/list-attendees.handler'
import { PreviewCheckInHandler } from '@/application/assembly/preview-check-in.handler'
import { RegisterAttendeeHandler } from '@/application/assembly/register-attendee.handler'
import { SearchDeskHandler } from '@/application/assembly/search-desk.handler'
import { Module } from '@nestjs/common'
import { DeskController } from './desk.controller'
import { UploadModule } from '../upload/upload.module'
import { AssemblyDocumentController } from './assembly-document.controller'
import { AssemblyProxyController } from './assembly-proxy.controller'
import { AgendaController } from './agenda.controller'
import { AssemblyController } from './assembly.controller'
import { MyAssemblyController } from './my-assembly.controller'

@Module({
  imports: [UploadModule],
  controllers: [
    // Before AssemblyController: GET /assemblies/mine is not an id.
    MyAssemblyController,
    AssemblyController,
    AgendaController,
    DeskController,
    VerificationController,
    AttendanceController,
    VotingController,
    ProposalController,
    AssemblyDocumentController,
    AssemblyProxyController,
  ],
  providers: [
    LiveGateway,
    SearchAssembliesHandler,
    GetAssemblyHandler,
    CreateAssemblyHandler,
    UpdateAssemblyHandler,
    ConveneAssemblyHandler,
    TransitionAssemblyHandler,
    DeskService,
    AssemblyLiveService,
    QuorumService,
    VerificationService,
    VerificationAccess,
    OpenVerificationHandler,
    CloseVerificationHandler,
    ListVerificationsHandler,
    GetVerificationCodeHandler,
    PassService,
    GetPassHandler,
    ConfirmPresenceHandler,
    LeaveByPassHandler,
    PassVotingService,
    CastVoteHandler,
    VotingService,
    OpenVotingHandler,
    CloseVotingHandler,
    ListVotingsHandler,
    CreateProposalHandler,
    WithdrawProposalHandler,
    ListProposalsHandler,
    ReleaseDeviceHandler,
    GetQuorumHandler,
    MoveAttendeeHandler,
    PreviewCheckInHandler,
    RegisterAttendeeHandler,
    ListAttendeesHandler,
    SearchDeskHandler,
    GetAssemblyEventsHandler,
    GetAssemblyAuditHandler,
    AuditService,
    GetAssemblyMinutesHandler,
    { provide: MinutesRenderer, useClass: PdfkitMinutesRenderer },
    { provide: ReportRenderer, useClass: ExcelReportRenderer },
    GetAssemblyReportHandler,
    MinutesService,
    MinutesAccess,
    GetMinutesReviewHandler,
    SaveMinutesReviewHandler,
    SubmitMinutesHandler,
    SignedMinutesHandler,
    GetSignedMinutesHandler,
    ApproveMyMinutesHandler,
    GetMyMinutesFileHandler,
    StartAgendaItemHandler,
    FinishAgendaItemHandler,
    GetAgendaHandler,
    CreateAgendaItemHandler,
    UpdateAgendaItemHandler,
    DeleteAgendaItemHandler,
    ReorderAgendaHandler,
    AddUsualAgendaItemsHandler,
    ConvocationService,
    SecondCallService,
    GetRollHandler,
    GetNoticesHandler,
    ResendNoticesHandler,
    ListDocumentsHandler,
    AddDocumentHandler,
    GetDocumentFileHandler,
    DeleteDocumentHandler,
    ProxyRegistrar,
    ListProxiesHandler,
    RegisterProxyHandler,
    GrantProxyHandler,
    RevokeProxyHandler,
    ReviewProxyHandler,
    GetProxyFileHandler,
    AttendeeQrService,
    ListMyAssembliesHandler,
    GetMyAssemblyHandler,
    GetMyDocumentFileHandler,
  ],
})
export class AssemblyModule {}
