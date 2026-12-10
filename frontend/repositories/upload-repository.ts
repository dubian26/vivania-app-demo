import { HttpClient, type HttpClientOptions } from "@/lib/http-client"
import type { IdResult } from "@/models/id-result"
import type {
  FinalizeUploadResult,
  UploadChunkModel,
  UploadChunkResult,
  UploadFileRef,
  UploadStatusResult,
} from "@/models/upload-model"

const refQuery = (ref: UploadFileRef) =>
  new URLSearchParams({ fileName: ref.fileName, size: String(ref.size) })

// D-026: uploads in parts of the FileUpload component. Each user works
// with their own uploads in the active condominium.
class UploadRepository extends HttpClient {
  async uploadChunk(
    chunk: UploadChunkModel,
    signal?: AbortSignal
  ): Promise<UploadChunkResult | undefined> {
    // Text fields go before the file: the API reads the parts in order.
    const body = new FormData()
    body.append("fileName", chunk.fileName)
    body.append("start", String(chunk.start))
    body.append("total", String(chunk.total))
    body.append("type", chunk.type)
    body.append("file", chunk.file, chunk.fileName)
    const response = await this.http("POST", "/uploads", { body, signal })
    return this.getData<UploadChunkResult>(response)
  }

  async getStatus(ref: UploadFileRef): Promise<UploadStatusResult | undefined> {
    const url = `/uploads/status?${refQuery(ref).toString()}`
    const response = await this.http("GET", url, { cache: "no-store" })
    return this.getData<UploadStatusResult>(response)
  }

  async finalize(
    ref: UploadFileRef
  ): Promise<FinalizeUploadResult | undefined> {
    const response = await this.http("POST", "/uploads/finalize", {
      body: ref,
    })
    return this.getData<FinalizeUploadResult>(response)
  }

  /** Cancels an upload going on, or a finished one not used yet. */
  async cancel(
    target: UploadFileRef | { key: string }
  ): Promise<IdResult | undefined> {
    const query =
      "key" in target
        ? new URLSearchParams({ key: target.key })
        : refQuery(target)
    const response = await this.http("DELETE", `/uploads?${query.toString()}`)
    return this.getData<IdResult>(response)
  }
}

export type UploadRepositoryContract = Pick<
  UploadRepository,
  "uploadChunk" | "getStatus" | "finalize" | "cancel"
>

export const createUploadRepo = (options: HttpClientOptions = {}) =>
  new UploadRepository(options)
