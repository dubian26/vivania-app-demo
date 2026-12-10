import type {
  AssemblyCreateModel,
  AssemblyModel,
  AssemblySearchModel,
  AssemblyUpdateModel,
} from "@/models/assembly-model"

import type { AgendaItemSaveModel, AgendaModel } from "@/models/agenda-model"
import type { NoticesModel, RollModel } from "@/models/convocation-model"
import { HttpClient, type HttpClientOptions } from "@/lib/http-client"
import type { IdResult } from "@/models/id-result"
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
}

export const createAssemblyRepo = (options: HttpClientOptions = {}) =>
  new AssemblyRepository(options)
