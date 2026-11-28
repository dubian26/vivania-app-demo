import { SearchModel } from '@/base/models/search-model'
import { Condominium } from './condominium'

export abstract class CondominiumRepository {
  abstract findById(id: string): Promise<Condominium | null>
  abstract findByTaxId(taxId: string): Promise<Condominium | null>
  abstract listActive(): Promise<Condominium[]>
  abstract search(params: SearchModel): Promise<Condominium[]>
  abstract totalRows(params: Pick<SearchModel, 'search'>): Promise<number>
  abstract insert(condominium: Condominium): Promise<void>
  abstract update(condominium: Condominium): Promise<void>
}
