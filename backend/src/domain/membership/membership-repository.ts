import { Membership, MembershipDetail } from './membership'

export abstract class MembershipRepository {
  abstract findById(id: string): Promise<Membership | null>
  abstract findByUserAndCondominium(
    userId: string,
    condominiumId: string,
  ): Promise<Membership | null>
  /** Active memberships of a user whose condominium is also active. */
  abstract listActiveByUser(userId: string): Promise<MembershipDetail[]>
  abstract listByCondominium(condominiumId: string): Promise<MembershipDetail[]>
  abstract insert(membership: Membership): Promise<void>
  abstract update(membership: Membership): Promise<void>
  abstract delete(id: string): Promise<void>
}
