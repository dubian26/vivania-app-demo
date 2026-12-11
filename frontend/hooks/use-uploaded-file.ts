"use client"

import type { FileUploadProps } from "@/components/common/file-upload"
import type { UploadFileModel } from "@/models/upload-model"
import { createUploadRepo } from "@/repositories/upload-repository"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

/**
 * D-026: one file of a form sent with FileUpload. Gives the key of the
 * finished upload, the chosen file (e.g. to preview a CSV) and whether a
 * file is still going. When the form goes
 * away without `markUsed` (e.g. the dialog is closed), the finished upload
 * is cancelled so it does not stay in the storage.
 */
export function useUploadedFile() {
  const [key, setKey] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const pending = useRef<string | null>(null)

  const onFileCompleted = useCallback(
    (_name: string, _type: string, uploadKey: string) => {
      pending.current = uploadKey
      setKey(uploadKey)
    },
    []
  )
  const onFileRemoved = useCallback(() => {
    pending.current = null
    setKey(null)
  }, [])
  const onFilesChange = useCallback((files: UploadFileModel[]) => {
    setUploading(files.some((f) => f.status !== "completed"))
    setFile(files[0]?.file ?? null)
  }, [])

  /** The form saved the key: keep the file. */
  const markUsed = useCallback(() => {
    pending.current = null
  }, [])

  useEffect(
    () => () => {
      const unused = pending.current
      if (unused) {
        createUploadRepo()
          .cancel({ key: unused })
          .catch(() => undefined)
      }
    },
    []
  )

  const bind = useMemo(
    (): Partial<FileUploadProps> => ({
      maxFiles: 1,
      autoStart: true,
      onFileCompleted,
      onFileRemoved,
      onFilesChange,
    }),
    [onFileCompleted, onFileRemoved, onFilesChange]
  )

  return { key, file, uploading, markUsed, bind }
}
