import { DOCUMENT_TYPES } from '@/base/models/upload'
import { UploadService } from '@/application/upload/upload.service'
import { IdResult } from '@/base/models/id-result'
import { Injectable } from '@/base/util/injectable'
import type { Assembly } from '@/domain/assembly/assembly'
import {
  AssemblyProxy,
  type ProxyFile,
  type ProxyOrigin,
} from '@/domain/assembly/assembly-proxy'
import { AssemblyProxyRepository } from '@/domain/assembly/assembly-proxy-repository'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { ProxyError } from '@/domain/assembly/proxy-error'
import { UserRepository } from '@/domain/user/user-repository'
import { randomUUID } from 'node:crypto'
import { PROXY_STATUSES_OPEN } from './assembly-proxy.schema'
import { rollOwners } from './proxy-roll'

export interface RegisterProxyInput {
  assembly: Assembly
  grantorUserId: string
  holderName: string
  holderDocument: string
  holderEmail: string
  origin: ProxyOrigin
  uploadKey: string | null
}

/**
 * F2-08: rules shared by the owner and the administration (D-026). The
 * grantor is an owner of the frozen roll, the holder anyone else, and an
 * owner has at most one pending or approved proxy per assembly.
 */
@Injectable()
export class ProxyRegistrar {
  constructor(
    private readonly rollRepository: AssemblyRollRepository,
    private readonly proxyRepository: AssemblyProxyRepository,
    private readonly userRepository: UserRepository,
    private readonly uploadService: UploadService,
  ) { }

  async register(input: RegisterProxyInput): Promise<IdResult> {
    const { assembly } = input
    if (!PROXY_STATUSES_OPEN.includes(assembly.status)) {
      throw ProxyError.Closed()
    }

    const owners = await rollOwners(this.rollRepository, assembly.id)
    const grantor = owners.get(input.grantorUserId)
    if (!grantor) throw ProxyError.NotOwner()

    const email = input.holderEmail.trim().toLowerCase()
    if (email === grantor.email.toLowerCase()) throw ProxyError.SelfGrant()
    const proxies = await this.proxyRepository.listByAssembly(assembly.id)
    const active = proxies.some(
      (proxy) => proxy.grantorUserId === grantor.userId && proxy.isActive,
    )
    if (active) throw ProxyError.AlreadyGranted()
    const holderUser = await this.userRepository.findByEmail(email)
    if (holderUser?.id === grantor.userId) throw ProxyError.SelfGrant()

    let file: ProxyFile | null = null
    if (input.uploadKey) {
      const uploaded = await this.uploadService.take(input.uploadKey, DOCUMENT_TYPES)
      file = {
        key: uploaded.storageKey,
        name: uploaded.fileName,
        contentType: uploaded.contentType,
      }
    }

    const id = randomUUID()
    const proxy = AssemblyProxy.create({
      id,
      assemblyId: assembly.id,
      grantorUserId: grantor.userId,
      grantorName: grantor.fullName,
      holder: {
        userId: holderUser?.id ?? null,
        name: input.holderName,
        document: input.holderDocument,
        email,
      },
      origin: input.origin,
      file,
    })
    await this.proxyRepository.insert(proxy)

    return {
      id,
      message: 'Poder registrado. Queda pendiente de aprobación.',
    }
  }
}
