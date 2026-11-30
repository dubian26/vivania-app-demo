import type {
  CondominiumCreateModel,
  CondominiumModel,
  CondominiumRulesModel,
  CondominiumUpdateModel,
  MemberCreateModel,
  MemberModel,
  MemberUpdateModel,
} from "@/models/condominium-model"

import { HttpClient, type HttpClientOptions } from "@/lib/http-client"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"
import type { SearchModel } from "@/models/search-model"

class CondominiumRepository extends HttpClient {
  async search(params: SearchModel): Promise<Result<CondominiumModel>> {
    const query = new URLSearchParams({
      skip: String(params.skip),
      take: String(params.take),
    })
    if (params.search) query.set("search", params.search)

    const url = `/condominiums/search?${query.toString()}`
    const response = await this.http("GET", url, { cache: "no-store" })
    const result = await this.getData<Result<CondominiumModel>>(response)
    return result ?? { totalRows: 0, data: [] }
  }

  async create(payload: CondominiumCreateModel): Promise<IdResult | undefined> {
    const response = await this.http("POST", "/condominiums", { body: payload })
    return this.getData<IdResult>(response)
  }

  async update(payload: CondominiumUpdateModel): Promise<IdResult | undefined> {
    const response = await this.http("PUT", "/condominiums", { body: payload })
    return this.getData<IdResult>(response)
  }

  // Soft delete: the condominium can be reactivated from the edit form.
  async deactivate(id: string): Promise<IdResult | undefined> {
    const response = await this.http("DELETE", `/condominiums/${id}`)
    return this.getData<IdResult>(response)
  }

  // Rules (reglamento) of the active condominium.
  async getRules(): Promise<CondominiumRulesModel | undefined> {
    const response = await this.http("GET", "/condominiums/current/rules", {
      cache: "no-store",
    })
    return this.getData<CondominiumRulesModel>(response)
  }

  async updateRules(
    payload: CondominiumRulesModel
  ): Promise<IdResult | undefined> {
    const response = await this.http("PUT", "/condominiums/current/rules", {
      body: payload,
    })
    return this.getData<IdResult>(response)
  }

  async listMembers(condominiumId: string): Promise<MemberModel[]> {
    const url = `/condominiums/${condominiumId}/members`
    const response = await this.http("GET", url, { cache: "no-store" })
    return (await this.getData<MemberModel[]>(response)) ?? []
  }

  async addMember(
    condominiumId: string,
    payload: MemberCreateModel
  ): Promise<IdResult | undefined> {
    const url = `/condominiums/${condominiumId}/members`
    const response = await this.http("POST", url, { body: payload })
    return this.getData<IdResult>(response)
  }

  async updateMember(
    condominiumId: string,
    membershipId: string,
    payload: MemberUpdateModel
  ): Promise<IdResult | undefined> {
    const url = `/condominiums/${condominiumId}/members/${membershipId}`
    const response = await this.http("PUT", url, { body: payload })
    return this.getData<IdResult>(response)
  }

  async removeMember(
    condominiumId: string,
    membershipId: string
  ): Promise<IdResult | undefined> {
    const url = `/condominiums/${condominiumId}/members/${membershipId}`
    const response = await this.http("DELETE", url)
    return this.getData<IdResult>(response)
  }
}

export const createCondominiumRepo = (options: HttpClientOptions = {}) =>
  new CondominiumRepository(options)
