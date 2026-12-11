import type { AuthService } from '@/base/util/auth-service'
import type { Assembly } from '@/domain/assembly/assembly'
import { AssemblyError } from '@/domain/assembly/assembly-error'
import type { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import type { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import type { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { attendanceOf, type Attendance } from '@/domain/assembly/attendee'

export interface MyAssemblyAccess {
  assembly: Assembly
  attendance: Attendance
}

/**
 * F2-11: an assembly as seen by the current person. Only convened
 * assemblies of the active condominium where the person owns a unit of
 * the roll or holds a proxy; any other id answers NotExists.
 */
export async function loadMyAssembly(
  deps: {
    authService: AuthService
    assemblyRepository: AssemblyRepository
    rollRepository: AssemblyRollRepository
    proxyRepository: AssemblyProxyRepository
  },
  assemblyId: string,
): Promise<MyAssemblyAccess> {
  const condominiumId = deps.authService.requireCondominiumId()
  deps.authService.authorizedTo('/mis-asambleas/acceso')
  const user = deps.authService.currentUser()

  const assembly = await deps.assemblyRepository.findById(
    condominiumId,
    assemblyId,
  )
  if (!assembly || assembly.isDraft) throw AssemblyError.NotExists()
  const roll = await deps.rollRepository.listRoll(assembly.id)
  const proxies = await deps.proxyRepository.listByAssembly(assembly.id)
  const attendance = attendanceOf(roll, proxies, {
    userId: user.id,
    email: user.email,
  })
  if (!attendance.participates) throw AssemblyError.NotExists()
  return { assembly, attendance }
}
