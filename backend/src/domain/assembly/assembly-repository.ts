import { SearchModel } from '@/base/models/search-model'
import { Assembly, AssemblyStatus } from './assembly'

export interface AssemblySearchModel extends Omit<SearchModel, 'search'> {
  condominiumId: string
  status?: AssemblyStatus
}

/** Every method is scoped by condominiumId (tenant isolation). */
export abstract class AssemblyRepository {
  abstract findById(
    condominiumId: string,
    id: string,
  ): Promise<Assembly | null>
  /**
   * Only after verifying a signed personal QR (D-027), which carries the
   * assembly: the pass of a person without a session (F3-13).
   */
  abstract findForPass(id: string): Promise<Assembly | null>
  /** Most recent date first. */
  abstract search(params: AssemblySearchModel): Promise<Assembly[]>
  abstract totalRows(
    params: Omit<AssemblySearchModel, 'skip' | 'take'>,
  ): Promise<number>
  /** F4-05: the second call created for a meeting without quorum. */
  abstract findSecondCall(
    condominiumId: string,
    firstCallId: string,
  ): Promise<Assembly | null>
  abstract insert(assembly: Assembly): Promise<void>
  abstract update(assembly: Assembly): Promise<void>
}
