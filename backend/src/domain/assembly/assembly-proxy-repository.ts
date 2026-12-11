import type { AssemblyProxy } from './assembly-proxy'

export abstract class AssemblyProxyRepository {
  /** Newest first. */
  abstract listByAssembly(assemblyId: string): Promise<AssemblyProxy[]>
  abstract findById(
    assemblyId: string,
    id: string,
  ): Promise<AssemblyProxy | null>
  abstract insert(proxy: AssemblyProxy): Promise<void>
  abstract update(proxy: AssemblyProxy): Promise<void>
}
