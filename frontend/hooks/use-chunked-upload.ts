"use client"

import { CustomError } from "@/lib/custom-error"
import { UPLOAD_CHUNK_BYTES, type UploadFileModel } from "@/models/upload-model"
import {
  createUploadRepo,
  type UploadRepositoryContract,
} from "@/repositories/upload-repository"
import { useCallback, useRef, useState } from "react"

export interface UseChunkedUploadOptions {
  /** Called when a file finishes; `key` goes with the document or proxy. */
  onFileCompleted?: (fileName: string, type: string, key: string) => void
  /** Called when a file leaves the list. */
  onFileRemoved?: (file: UploadFileModel) => void
  chunkSize?: number
  /** Another repository, for tests. */
  repository?: UploadRepositoryContract
}

const percent = (uploaded: number, total: number) =>
  total === 0 ? 0 : (uploaded / total) * 100

const isAbort = (error: unknown) =>
  error instanceof DOMException && error.name === "AbortError"

const messageOf = (error: unknown) => {
  if (error instanceof CustomError) return error.message
  if (error instanceof Error) return error.message
  return "No se pudo subir el archivo."
}

let nextId = 0

/**
 * D-026: state and sending of the FileUpload files. Each file goes in
 * parts of 1 MB; pausing aborts the part in flight and starting again
 * asks the server how many bytes it already has.
 */
export function useChunkedUpload({
  onFileCompleted,
  onFileRemoved,
  chunkSize = UPLOAD_CHUNK_BYTES,
  repository,
}: UseChunkedUploadOptions = {}) {
  const [files, setFiles] = useState<UploadFileModel[]>([])
  const filesRef = useRef<UploadFileModel[]>([])
  const controllers = useRef(new Map<string, AbortController>())
  const repoRef = useRef(repository)
  const repo = () => (repoRef.current ??= createUploadRepo())

  const commit = (next: UploadFileModel[]) => {
    filesRef.current = next
    setFiles(next)
  }

  const updateFile = useCallback(
    (id: string, changes: Partial<UploadFileModel>) => {
      commit(
        filesRef.current.map((f) => (f.id === id ? { ...f, ...changes } : f))
      )
    },
    []
  )

  const startUpload = useCallback(
    async (id: string) => {
      const item = filesRef.current.find((f) => f.id === id)
      if (!item || item.status === "completed") return
      if (item.status === "uploading") return

      const controller = new AbortController()
      controllers.current.set(id, controller)
      updateFile(id, { status: "uploading", errorMessage: undefined })
      const { file, type } = item
      const ref = { fileName: file.name, size: file.size }

      try {
        // The server keeps what it already received, also after a reload.
        const status = await repo().getStatus(ref)
        let offset = status?.uploadedBytes ?? 0
        updateFile(id, {
          uploadedBytes: offset,
          progress: percent(offset, file.size),
        })

        let key: string | null = null
        while (offset < file.size) {
          const end = Math.min(offset + chunkSize, file.size)
          const result = await repo().uploadChunk(
            {
              file: file.slice(offset, end),
              fileName: file.name,
              start: offset,
              total: file.size,
              type,
            },
            controller.signal
          )
          if (!result) throw new Error("No se pudo subir el archivo.")
          offset = result.uploadedBytes
          key = result.key
          updateFile(id, {
            uploadedBytes: offset,
            progress: percent(offset, file.size),
          })
        }
        // Backup: join the file if the last part did not.
        key ??= (await repo().finalize(ref))?.key ?? null
        if (!key) throw new Error("No se pudo completar la carga.")

        updateFile(id, { status: "completed", key, progress: 100 })
        onFileCompleted?.(file.name, type, key)
      } catch (error) {
        if (controller.signal.aborted || isAbort(error)) {
          updateFile(id, { status: "paused" })
        } else {
          updateFile(id, { status: "error", errorMessage: messageOf(error) })
        }
      } finally {
        controllers.current.delete(id)
      }
    },
    [chunkSize, onFileCompleted, updateFile]
  )

  const pauseUpload = useCallback((id: string) => {
    controllers.current.get(id)?.abort()
  }, [])

  /** Adds files already checked by the component; returns their ids. */
  const addFiles = useCallback((newFiles: File[], defaultType: string) => {
    const added = newFiles.map((file): UploadFileModel => ({
      id: `upload-${++nextId}`,
      file,
      progress: 0,
      status: "pending",
      type: defaultType,
      uploadedBytes: 0,
      key: null,
    }))
    commit([...filesRef.current, ...added])
    return added.map((item) => item.id)
  }, [])

  /** Removes the file from the list and cancels it on the server. */
  const removeFile = useCallback(
    (id: string) => {
      const item = filesRef.current.find((f) => f.id === id)
      if (!item) return
      controllers.current.get(id)?.abort()
      commit(filesRef.current.filter((f) => f.id !== id))
      onFileRemoved?.(item)

      const target = item.key
        ? { key: item.key }
        : { fileName: item.file.name, size: item.file.size }
      const started = item.key !== null || item.uploadedBytes > 0
      // Best effort: an upload left behind is harmless.
      if (started)
        repo()
          .cancel(target)
          .catch(() => undefined)
    },
    [onFileRemoved]
  )

  const updateFileType = useCallback(
    (id: string, type: string) => updateFile(id, { type }),
    [updateFile]
  )

  return {
    files,
    addFiles,
    removeFile,
    startUpload,
    pauseUpload,
    updateFileType,
  }
}
