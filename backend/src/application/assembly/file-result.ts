/** Stored file sent to the browser (documents and proxies, D-026). */
export interface FileResult {
  fileName: string
  contentType: string
  data: Buffer
}
