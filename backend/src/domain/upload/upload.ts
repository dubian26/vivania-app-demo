import type { UploadType } from '@/base/models/upload'

export type UploadStatus = 'UPLOADING' | 'COMPLETED' | 'USED'

export interface UploadProps {
  id: string
  condominiumId: string
  userId: string
  fileName: string
  size: number
  receivedBytes: number
  /** Start byte of each stored part, in order. */
  parts: number[]
  status: UploadStatus
  contentType: UploadType | null
  storageKey: string | null
  createdAt: Date
  updatedAt: Date
}

interface StartProps {
  id: string
  condominiumId: string
  userId: string
  fileName: string
  size: number
}

/**
 * D-026: a file sent in parts by the FileUpload component. Each user has
 * their own uploads in the active condominium; a paused upload resumes
 * from receivedBytes. Uploading -> Completed (the parts are joined and the
 * type checked) -> Used (taken by a document or a proxy).
 */
export class Upload {
  private constructor(private props: UploadProps) {}

  static start(input: StartProps) {
    const now = new Date()
    return new Upload({
      ...input,
      receivedBytes: 0,
      parts: [],
      status: 'UPLOADING',
      contentType: null,
      storageKey: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  static fromDB(props: UploadProps) {
    return new Upload({ ...props, parts: [...props.parts] })
  }

  get id() {
    return this.props.id
  }
  get condominiumId() {
    return this.props.condominiumId
  }
  get userId() {
    return this.props.userId
  }
  get fileName() {
    return this.props.fileName
  }
  get size() {
    return this.props.size
  }
  get receivedBytes() {
    return this.props.receivedBytes
  }
  get parts() {
    return [...this.props.parts]
  }
  get status() {
    return this.props.status
  }
  get contentType() {
    return this.props.contentType
  }
  get storageKey() {
    return this.props.storageKey
  }
  get isReceived() {
    return this.props.receivedBytes >= this.props.size
  }

  /** Folder of the upload in FileStorage. */
  get folder() {
    return (
      `condominiums/${this.props.condominiumId}/uploads/${this.props.id}`
    )
  }

  partKey(start: number) {
    return `${this.folder}/parts/${start}`
  }

  get fileKey() {
    return `${this.folder}/file`
  }

  /** A part sent again replaces it and every part after it. */
  receive(start: number, length: number) {
    this.props.parts = [...this.props.parts.filter((p) => p < start), start]
    this.props.receivedBytes = start + length
    this.props.updatedAt = new Date()
  }

  complete(contentType: UploadType) {
    this.props.status = 'COMPLETED'
    this.props.contentType = contentType
    this.props.storageKey = this.fileKey
    this.props.parts = []
    this.props.updatedAt = new Date()
  }

  use() {
    this.props.status = 'USED'
    this.props.updatedAt = new Date()
  }

  toDB(): UploadProps {
    return { ...this.props, parts: [...this.props.parts] }
  }
}
