import type { AssemblyDocument } from './assembly-document'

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
