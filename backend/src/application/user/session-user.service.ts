import { Injectable } from '@/base/util/injectable'
import { UserError } from '@/domain/user/user-error'
import { UserRepository } from '@/domain/user/user-repository'

/**
 * Checks, on every authenticated request and on every token refresh, that
 * the user behind a session still exists and is active. Deactivating a user
 * ends their open sessions instead of waiting for the tokens to expire.
 */
@Injectable()
export class SessionUserService {
  constructor(private readonly userRepository: UserRepository) { }

  async ensureActive(userId: string): Promise<void> {
    const user = await this.userRepository.findById(userId)
    if (!user || !user.active) throw UserError.Inactive()
  }
}
