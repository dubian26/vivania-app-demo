import type {
  CoefficientProposal,
  MyUnitsModel,
  RecalculateCoefficientsResult,
  UnitCreateModel,
  UnitImportResult,
  UnitModel,
  UnitResidentCreateModel,
  UnitResidentEndModel,
  UnitResidentModel,
  UnitSearchModel,
  UnitSummaryModel,
  UnitUpdateModel,
} from "@/models/unit-model"

import { HttpClient, type HttpClientOptions } from "@/lib/http-client"
import type { IdResult } from "@/models/id-result"
import type { Result } from "@/models/result"

// Units of the active condominium: the backend takes the tenant from the
// session, so no condominium id travels in these requests.
class UnitRepository extends HttpClient {
  async search(params: UnitSearchModel): Promise<Result<UnitModel>> {
    const query = new URLSearchParams({
      skip: String(params.skip),
      take: String(params.take),
    })
    if (params.search) query.set("search", params.search)
    if (params.type) query.set("type", params.type)

    const url = `/units/search?${query.toString()}`
    const response = await this.http("GET", url, { cache: "no-store" })
    const result = await this.getData<Result<UnitModel>>(response)
    return result ?? { totalRows: 0, data: [] }
  }

  async summary(): Promise<UnitSummaryModel | undefined> {
    const response = await this.http("GET", "/units/summary", {
      cache: "no-store",
    })
    return this.getData<UnitSummaryModel>(response)
  }

  // F1-14: units linked to the current user in the active condominium.
  async mine(): Promise<MyUnitsModel | undefined> {
    const response = await this.http("GET", "/units/mine", {
      cache: "no-store",
    })
    return this.getData<MyUnitsModel>(response)
  }

  async create(payload: UnitCreateModel): Promise<IdResult | undefined> {
    const response = await this.http("POST", "/units", { body: payload })
    return this.getData<IdResult>(response)
  }

  async update(payload: UnitUpdateModel): Promise<IdResult | undefined> {
    const response = await this.http("PUT", "/units", { body: payload })
    return this.getData<IdResult>(response)
  }

  async deactivate(id: string): Promise<IdResult | undefined> {
    const response = await this.http("DELETE", `/units/${id}`)
    return this.getData<IdResult>(response)
  }

  // All-or-nothing upsert by (tower, number) from a CSV sent first with
  // FileUpload; the server reads the file again.
  async import(uploadKey: string): Promise<UnitImportResult | undefined> {
    const response = await this.http("POST", "/units/import", {
      body: { uploadKey },
    })
    return this.getData<UnitImportResult>(response)
  }

  // Preview: current vs area-based coefficient of every active unit.
  async coefficientProposal(): Promise<CoefficientProposal | undefined> {
    const url = "/units/coefficients/proposal"
    const response = await this.http("GET", url, { cache: "no-store" })
    return this.getData<CoefficientProposal>(response)
  }

  // The backend computes the values again; nothing is sent.
  async recalculateCoefficients(): Promise<
    RecalculateCoefficientsResult | undefined
  > {
    const url = "/units/coefficients/recalculate"
    const response = await this.http("POST", url)
    return this.getData<RecalculateCoefficientsResult>(response)
  }

  async listResidents(unitId: string): Promise<UnitResidentModel[]> {
    const response = await this.http("GET", `/units/${unitId}/residents`, {
      cache: "no-store",
    })
    return (await this.getData<UnitResidentModel[]>(response)) ?? []
  }

  async addResident(
    unitId: string,
    payload: UnitResidentCreateModel
  ): Promise<IdResult | undefined> {
    const response = await this.http("POST", `/units/${unitId}/residents`, {
      body: payload,
    })
    return this.getData<IdResult>(response)
  }

  // F1-08: ends the link (sale, end of lease); it stays as history.
  async endResident(
    unitId: string,
    residentId: string,
    payload: UnitResidentEndModel
  ): Promise<IdResult | undefined> {
    const url = `/units/${unitId}/residents/${residentId}/end`
    const response = await this.http("PATCH", url, { body: payload })
    return this.getData<IdResult>(response)
  }
}

export const createUnitRepo = (options: HttpClientOptions = {}) =>
  new UnitRepository(options)
