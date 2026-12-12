import type { AssemblyProxy } from './assembly-proxy'

export abstract class AssemblyProxyRepository {
  /** Newest first. */
  abstract listByAssembly(assemblyId: string): Promise<AssemblyProxy[]>
  /**
   * Assemblies where this person holds a pending or approved proxy, by
   * user or by e-mail (any condominium).
   */
  abstract listAssemblyIdsOfHolder(
    userId: string,
    email: string,
  ): Promise<string[]>
  abstract findById(
    assemblyId: string,
    id: string,
  ): Promise<AssemblyProxy | null>
  abstract insert(proxy: AssemblyProxy): Promise<void>
  abstract update(proxy: AssemblyProxy): Promise<void>
}
