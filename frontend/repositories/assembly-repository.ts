import type {
  ProposalModel,
  ProposalSaveModel,
} from "@/models/proposal-model"
import type {
  AssemblyCreateModel,
  AssemblyEventModel,
  AssemblyModel,
  ConductStatus,
  AssemblySearchModel,
  AssemblyUpdateModel,
} from "@/models/assembly-model"

import type { AgendaItemSaveModel, AgendaModel } from "@/models/agenda-model"
import type { AssemblyAuditModel } from "@/models/audit-model"
import type { NoticesModel, RollModel } from "@/models/convocation-model"
import type {
  AssemblyDocumentModel,
  ProxiesModel,
  ProxyDecision,
  ProxyHolderInput,
} from "@/models/assembly-files-model"
import { HttpClient, type HttpClientOptions } from "@/lib/http-client"
import type {
  MyAssemblyItemModel,
  MyAssemblyModel,
} from "@/models/my-assembly-model"
import type {
  AttendeesModel,
  DeskCandidateModel,
  DeskInputModel,
  DeskPreviewModel,
  QuorumModel,
} from "@/models/desk-model"
import type {
  MinutesReviewInput,
  MinutesReviewModel,
} from "@/models/minutes-model"
import type { IdResult } from "@/models/id-result"
import type {
  PassInputModel,
  PassModel,
  VerificationCodeModel,
  VerificationsModel,
  VotingModel,
  VotingQuestionModel,
} from "@/models/presence-model"
import type { Result } from "@/models/result"

// Assemblies of the active condominium (F2-01, F2-02); the tenant comes
// from the session.
class AssemblyRepository extends HttpClient {
  async search(params: AssemblySearchModel): Promise<Result<AssemblyModel>> {
    const query = new URLSearchParams({
      skip: String(params.skip),
      take: String(params.take),
    })
    if (params.status) query.set("status", params.status)

    const url = `/assemblies/search?${query.toString()}`
    const response = await this.http("GET", url, { cache: "no-store" })
    const result = await this.getData<Result<AssemblyModel>>(response)
    return result ?? { totalRows: 0, data: [] }
  }

  async get(id: string): Promise<AssemblyModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}`, {
      cache: "no-store",
    })
    return this.getData<AssemblyModel>(response)
  }

  async create(payload: AssemblyCreateModel): Promise<IdResult | undefined> {
    const response = await this.http("POST", "/assemblies", { body: payload })
    return this.getData<IdResult>(response)
  }

  async update(payload: AssemblyUpdateModel): Promise<IdResult | undefined> {
    const response = await this.http("PUT", "/assemblies", { body: payload })
    return this.getData<IdResult>(response)
  }

  // Borrador -> Convocada.
  async convene(id: string): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/convene`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  // F3-08 (D-029): opens the registration, starts, suspends, resumes or
  // finishes the assembly.
  async transition(
    id: string,
    status: ConductStatus
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/transition`
    const response = await this.http("POST", url, { body: { status } })
    return this.getData<IdResult>(response)
  }

  // F3-08: log of the day of the assembly, oldest first.
  async listEvents(id: string): Promise<AssemblyEventModel[]> {
    const response = await this.http("GET", `/assemblies/${id}/events`, {
      cache: "no-store",
    })
    return (await this.getData<AssemblyEventModel[]>(response)) ?? []
  }

  // F4-04 (D-039): audit trail with the check of its hash chain.
  async getAudit(id: string): Promise<AssemblyAuditModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}/audit`, {
      cache: "no-store",
    })
    return this.getData<AssemblyAuditModel>(response)
  }

  // F3-08: the next item starts; the one in progress finishes.
  async startAgendaItem(
    id: string,
    itemId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/${itemId}/start`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  async finishAgendaItem(
    id: string,
    itemId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/${itemId}/finish`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  // F3-01 (D-030): who the QR or the chosen person is; nothing is saved.
  async previewCheckIn(
    id: string,
    input: DeskInputModel
  ): Promise<DeskPreviewModel | undefined> {
    const url = `/assemblies/${id}/desk/preview`
    const response = await this.http("POST", url, { body: input })
    return this.getData<DeskPreviewModel>(response)
  }

  async registerAttendee(
    id: string,
    input: DeskInputModel
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/desk/attendees`
    const response = await this.http("POST", url, { body: input })
    return this.getData<IdResult>(response)
  }

  async listAttendees(id: string): Promise<AttendeesModel | undefined> {
    const path = `/assemblies/${id}/desk/attendees`
    const response = await this.http("GET", path, {
      cache: "no-store",
    })
    return this.getData<AttendeesModel>(response)
  }

  // F3-05 (D-031): the desk records an exit or a return.
  async moveAttendee(
    id: string,
    attendeeId: string,
    kind: "leave" | "return"
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/desk/attendees/${attendeeId}/${kind}`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  // F3-13 (D-032): frees the pass for a new phone.
  async releaseDevice(
    id: string,
    attendeeId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/desk/attendees/${attendeeId}/release-device`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  // F3-06/F3-14 (D-032): presence checks.
  async listVerifications(id: string): Promise<VerificationsModel | undefined> {
    const url = `/assemblies/${id}/verifications`
    const response = await this.http("GET", url, { cache: "no-store" })
    return this.getData<VerificationsModel>(response)
  }

  async openVerification(id: string): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/verifications`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  async closeVerification(
    id: string,
    verificationId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/verifications/${verificationId}/close`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  async getVerificationCode(
    id: string
  ): Promise<VerificationCodeModel | undefined> {
    const url = `/assemblies/${id}/verifications/current/code`
    const response = await this.http("GET", url, { cache: "no-store" })
    return this.getData<VerificationCodeModel>(response)
  }

  // F3-13: the personal pass on this phone (public: the token is the key).
  async getPass(input: PassInputModel): Promise<PassModel | undefined> {
    const response = await this.http("POST", "/attendance/pass", {
      body: input,
    })
    return this.getData<PassModel>(response)
  }

  async confirmPresence(input: PassInputModel): Promise<IdResult | undefined> {
    const response = await this.http("POST", "/attendance/confirm", {
      body: input,
    })
    return this.getData<IdResult>(response)
  }

  // F3-09 (D-033): the vote from the phone bound to the pass.
  async castVote(input: PassInputModel): Promise<IdResult | undefined> {
    const response = await this.http("POST", "/attendance/vote", {
      body: input,
    })
    return this.getData<IdResult>(response)
  }

  async listVotings(id: string): Promise<VotingModel[]> {
    const url = `/assemblies/${id}/votings`
    const response = await this.http("GET", url, { cache: "no-store" })
    return (await this.getData<VotingModel[]>(response)) ?? []
  }

  // Without a question, the one prepared in the agenda is voted.
  async openVoting(
    id: string,
    itemId: string,
    question?: VotingQuestionModel
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/${itemId}/voting`
    const response = await this.http("POST", url, { body: question ?? {} })
    return this.getData<IdResult>(response)
  }

  async closeVoting(
    id: string,
    itemId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/${itemId}/voting/close`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  // F5-03 (D-044): proposals raised during the session.
  async listProposals(id: string): Promise<ProposalModel[]> {
    const url = `/assemblies/${id}/proposals`
    const response = await this.http("GET", url, { cache: "no-store" })
    return (await this.getData<ProposalModel[]>(response)) ?? []
  }

  async createProposal(
    id: string,
    proposal: ProposalSaveModel
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/proposals`
    const response = await this.http("POST", url, { body: proposal })
    return this.getData<IdResult>(response)
  }

  async withdrawProposal(
    id: string,
    proposalId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/proposals/${proposalId}/withdraw`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  async leaveByPass(input: PassInputModel): Promise<IdResult | undefined> {
    const response = await this.http("POST", "/attendance/leave", {
      body: input,
    })
    return this.getData<IdResult>(response)
  }

  // F3-04 (D-031): quorum in the room right now.
  async getQuorum(id: string): Promise<QuorumModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}/quorum`, {
      cache: "no-store",
    })
    return this.getData<QuorumModel>(response)
  }

  // F3-02: manual back-up by unit, name or document.
  async searchDesk(id: string, q: string): Promise<DeskCandidateModel[]> {
    const query = new URLSearchParams({ q })
    const url = `/assemblies/${id}/desk/search?${query.toString()}`
    const response = await this.http("GET", url, { cache: "no-store" })
    return (await this.getData<DeskCandidateModel[]>(response)) ?? []
  }

  // F2-09: roll frozen when convening.
  async getRoll(id: string): Promise<RollModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}/roll`, {
      cache: "no-store",
    })
    return this.getData<RollModel>(response)
  }

  // F2-06: proof of each notice e-mail (needs /asambleas/convocar).
  async getNotices(id: string): Promise<NoticesModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}/notices`, {
      cache: "no-store",
    })
    return this.getData<NoticesModel>(response)
  }

  async resendNotices(id: string): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/notices/resend`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  // Orden del día (F2-03, F2-04, F2-05).
  async getAgenda(id: string): Promise<AgendaModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}/agenda`, {
      cache: "no-store",
    })
    return this.getData<AgendaModel>(response)
  }

  async createAgendaItem(
    id: string,
    payload: AgendaItemSaveModel
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda`
    const response = await this.http("POST", url, { body: payload })
    return this.getData<IdResult>(response)
  }

  async updateAgendaItem(
    id: string,
    itemId: string,
    payload: AgendaItemSaveModel
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/${itemId}`
    const response = await this.http("PUT", url, { body: payload })
    return this.getData<IdResult>(response)
  }

  async deleteAgendaItem(
    id: string,
    itemId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/${itemId}`
    const response = await this.http("DELETE", url)
    return this.getData<IdResult>(response)
  }

  async reorderAgenda(
    id: string,
    itemIds: string[]
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/order`
    const response = await this.http("PUT", url, { body: { itemIds } })
    return this.getData<IdResult>(response)
  }

  // F2-05: puts the usual items first.
  async addUsualAgendaItems(id: string): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/agenda/usual-items`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  // F2-07: documents shared before the assembly.
  async listDocuments(id: string): Promise<AssemblyDocumentModel[]> {
    const response = await this.http("GET", `/assemblies/${id}/documents`, {
      cache: "no-store",
    })
    return (await this.getData<AssemblyDocumentModel[]>(response)) ?? []
  }

  /** `uploadKey`: file already sent with FileUpload (/uploads). */
  async addDocument(
    id: string,
    title: string,
    uploadKey: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/documents`
    const body = { title, uploadKey }
    const response = await this.http("POST", url, { body })
    return this.getData<IdResult>(response)
  }

  async deleteDocument(
    id: string,
    documentId: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/documents/${documentId}`
    const response = await this.http("DELETE", url)
    return this.getData<IdResult>(response)
  }

  downloadDocument(id: string, documentId: string): Promise<Blob> {
    return this.download(`/assemblies/${id}/documents/${documentId}/file`)
  }

  // F2-08: proxies (poderes).
  async listProxies(id: string): Promise<ProxiesModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}/proxies`, {
      cache: "no-store",
    })
    return this.getData<ProxiesModel>(response)
  }

  /** The administration registers a proxy on behalf of an owner. */
  async registerProxy(
    id: string,
    grantorUserId: string,
    holder: ProxyHolderInput,
    uploadKey: string | null
  ): Promise<IdResult | undefined> {
    const body = { ...holder, grantorUserId, uploadKey }
    const url = `/assemblies/${id}/proxies`
    const response = await this.http("POST", url, { body })
    return this.getData<IdResult>(response)
  }

  /** The signed-in owner grants their own proxy. */
  async grantProxy(
    id: string,
    holder: ProxyHolderInput,
    uploadKey: string | null
  ): Promise<IdResult | undefined> {
    const body = { ...holder, uploadKey }
    const url = `/assemblies/${id}/proxies/mine`
    const response = await this.http("POST", url, { body })
    return this.getData<IdResult>(response)
  }

  async revokeProxy(id: string): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/proxies/mine`
    const response = await this.http("DELETE", url)
    return this.getData<IdResult>(response)
  }

  async reviewProxy(
    id: string,
    proxyId: string,
    decision: ProxyDecision,
    reason: string | null = null
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/proxies/${proxyId}/review`
    const body = { decision, reason }
    const response = await this.http("PUT", url, { body })
    return this.getData<IdResult>(response)
  }

  downloadProxyFile(id: string, proxyId: string): Promise<Blob> {
    return this.download(`/assemblies/${id}/proxies/${proxyId}/file`)
  }

  // F2-11: assemblies where the person owns a unit or holds a proxy.
  async listMine(): Promise<MyAssemblyItemModel[]> {
    const response = await this.http("GET", "/assemblies/mine", {
      cache: "no-store",
    })
    return (await this.getData<MyAssemblyItemModel[]>(response)) ?? []
  }

  async getMine(id: string): Promise<MyAssemblyModel | undefined> {
    const response = await this.http("GET", `/assemblies/${id}/mine`, {
      cache: "no-store",
    })
    return this.getData<MyAssemblyModel>(response)
  }

  downloadMyDocument(id: string, documentId: string): Promise<Blob> {
    return this.download(`/assemblies/${id}/mine/documents/${documentId}/file`)
  }

  // F4-01 (D-040): draft of the minutes as PDF, once it finished.
  downloadMinutes(id: string): Promise<Blob> {
    return this.download(`/assemblies/${id}/minutes`)
  }

  // F4-06 (D-042): attendance and results as an Excel workbook.
  downloadReport(id: string): Promise<Blob> {
    return this.download(`/assemblies/${id}/report`)
  }

  // F4-02/F4-03 (D-041): review and approval of the minutes.
  async getMinutesReview(id: string): Promise<MinutesReviewModel | undefined> {
    const url = `/assemblies/${id}/minutes/review`
    const response = await this.http("GET", url, { cache: "no-store" })
    return this.getData<MinutesReviewModel>(response)
  }

  async saveMinutesReview(
    id: string,
    body: MinutesReviewInput
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/minutes/review`
    const response = await this.http("PUT", url, { body })
    return this.getData<IdResult>(response)
  }

  async submitMinutes(id: string): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/minutes/submit`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  /** The scan signed on paper approves the minutes. */
  async signedMinutes(
    id: string,
    uploadKey: string
  ): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/minutes/signed`
    const response = await this.http("POST", url, { body: { uploadKey } })
    return this.getData<IdResult>(response)
  }

  downloadSignedMinutes(id: string): Promise<Blob> {
    return this.download(`/assemblies/${id}/minutes/signed`)
  }

  downloadMyMinutes(id: string): Promise<Blob> {
    return this.download(`/assemblies/${id}/mine/minutes`)
  }

  async approveMyMinutes(id: string): Promise<IdResult | undefined> {
    const url = `/assemblies/${id}/mine/minutes/approve`
    const response = await this.http("POST", url)
    return this.getData<IdResult>(response)
  }

  private async download(url: string): Promise<Blob> {
    const response = await this.http("GET", url, { cache: "no-store" })
    if (!response.ok) await this.getData(response)
    return response.blob()
  }
}

export const createAssemblyRepo = (options: HttpClientOptions = {}) =>
  new AssemblyRepository(options)
