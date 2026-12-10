/** F2-07: document sent with the notice (D-026). */
export interface AssemblyDocument {
  id: string
  assemblyId: string
  title: string
  fileName: string
  contentType: string
  size: number
  storageKey: string
  uploadedBy: string
  createdAt: Date
}

/** Enough for any assembly; keeps the screen usable. */
export const MAX_ASSEMBLY_DOCUMENTS = 20

export abstract class AssemblyDocumentRepository {
  /** Oldest first. */
  abstract listByAssembly(assemblyId: string): Promise<AssemblyDocument[]>
  abstract findById(
    assemblyId: string,
    id: string,
  ): Promise<AssemblyDocument | null>
  abstract insert(document: AssemblyDocument): Promise<void>
  abstract delete(assemblyId: string, id: string): Promise<void>
}
