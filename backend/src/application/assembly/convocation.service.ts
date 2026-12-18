import { EmailService } from '@/base/contracts/email-service'
import { Injectable } from '@/base/util/injectable'
import type { AgendaItem } from '@/domain/assembly/agenda-item'
import type { Assembly } from '@/domain/assembly/assembly'
import type {
  AssemblyNotice,
  RollOwner,
} from '@/domain/assembly/assembly-roll'
import { randomUUID } from 'node:crypto'
import { convocationEmail } from './convocation-email'

/** Messages sent at the same time, so a big roll does not flood. */
const BATCH_SIZE = 5

export interface ConvocationInput {
  condominiumName: string
  assembly: Assembly
  agenda: AgendaItem[]
  recipients: RollOwner[]
  /** F2-07: titles of the documents of the assembly. */
  documents?: string[]
  /** Earlier notices of these owners (resend keeps their id). */
  previous?: Map<string, AssemblyNotice>
  /** F4-05: date of the meeting without quorum (second call). */
  firstCallAt?: Date | null
}

/** F2-06: sends the notice to each owner and keeps the proof. */
@Injectable()
export class ConvocationService {
  constructor(private readonly emailService: EmailService) { }

  async send(input: ConvocationInput): Promise<AssemblyNotice[]> {
    const notices: AssemblyNotice[] = []
    for (let i = 0; i < input.recipients.length; i += BATCH_SIZE) {
      const batch = input.recipients.slice(i, i + BATCH_SIZE)
      const sent = await Promise.all(
        batch.map((owner) => this.sendOne(input, owner)),
      )
      notices.push(...sent)
    }
    return notices
  }

  private async sendOne(
    input: ConvocationInput,
    owner: RollOwner,
  ): Promise<AssemblyNotice> {
    const { subject, html } = convocationEmail(
      input.condominiumName,
      input.assembly,
      input.agenda,
      owner.fullName,
      input.documents,
      input.firstCallAt ?? null,
    )
    const receipt = await this.emailService
      .send(owner.email, subject, html)
      .catch(() => ({
        accepted: false,
        messageId: null,
        error: 'No se pudo enviar el correo.',
      }))

    const previous = input.previous?.get(owner.userId)
    return {
      id: previous?.id ?? randomUUID(),
      assemblyId: input.assembly.id,
      userId: owner.userId,
      fullName: owner.fullName,
      email: owner.email,
      status: receipt.accepted ? 'SENT' : 'FAILED',
      messageId: receipt.messageId,
      error: receipt.accepted ? null : receipt.error,
      attempts: (previous?.attempts ?? 0) + 1,
      sentAt: new Date(),
    }
  }
}
