import type {
  AssemblyCreateModel,
  AssemblyModel,
  AssemblySearchModel,
  AssemblyUpdateModel,
} from "@/models/assembly-model"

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
}

export const createAssemblyRepo = (options: HttpClientOptions = {}) =>
  new AssemblyRepository(options)
