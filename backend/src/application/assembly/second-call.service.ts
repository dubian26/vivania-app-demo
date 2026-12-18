import { Injectable } from '@/base/util/injectable'
import { AgendaItem } from '@/domain/assembly/agenda-item'
import { AgendaRepository } from '@/domain/assembly/agenda-repository'
import { Assembly } from '@/domain/assembly/assembly'
import { AssemblyRepository } from '@/domain/assembly/assembly-repository'
import {
  rollRecipients,
  type RollUnit,
} from '@/domain/assembly/assembly-roll'
import { AssemblyRollRepository } from '@/domain/assembly/assembly-roll-repository'
import { secondCallAt } from '@/domain/assembly/second-call'
import type { Condominium } from '@/domain/condominium/condominium'
import { randomUUID } from 'node:crypto'
import { ConvocationService } from './convocation.service'

/** What the transition creates and later announces. */
export interface SecondCall {
  assembly: Assembly
  agenda: AgendaItem[]
  roll: RollUnit[]
}

/**
 * F4-05 (D-043): an assembly that closes its registration without
 * quorum is convened again for the third business day at 8:00 p. m.,
 * with the same agenda and the same frozen roll (Ley 675, art. 41).
 */
@Injectable()
export class SecondCallService {
  constructor(
    private readonly assemblyRepository: AssemblyRepository,
    private readonly agendaRepository: AgendaRepository,
    private readonly rollRepository: AssemblyRollRepository,
    private readonly convocationService: ConvocationService,
  ) { }

  /** Builds the new meeting; nothing is stored yet. */
  async prepare(
    firstCall: Assembly,
    condominium: Condominium,
    at: Date,
  ): Promise<SecondCall> {
    const rules = condominium.rules()
    const assembly = Assembly.create({
      id: randomUUID(),
      condominiumId: firstCall.condominiumId,
      type: firstCall.type,
      modality: firstCall.modality,
      scheduledAt: secondCallAt(
        firstCall.scheduledAt,
        rules.saturdayIsBusinessDay,
        at,
      ),
      location: firstCall.location,
      secondCallOf: firstCall.id,
    })
    // Announced by law: no notice period of the rules applies.
    assembly.transitionTo('CONVENED', at)
    const items = await this.agendaRepository.listByAssembly(firstCall.id)
    const agenda = items.map((item) =>
      AgendaItem.create({
        id: randomUUID(),
        assemblyId: assembly.id,
        position: item.position,
        title: item.title,
        description: item.description,
        vote: item.vote,
      }),
    )
    const units = await this.rollRepository.listRoll(firstCall.id)
    const roll = units.map((unit) => ({
      ...unit,
      id: randomUUID(),
      assemblyId: assembly.id,
    }))
    return { assembly, agenda, roll }
  }

  /** Inside the transaction of the transition. */
  async save(call: SecondCall) {
    await this.assemblyRepository.insert(call.assembly)
    if (call.agenda.length > 0) {
      await this.agendaRepository.insertMany(call.agenda)
    }
    await this.rollRepository.insertRoll(call.roll)
  }

  /** After the commit: a failed e-mail can be sent again (D-025). */
  async announce(call: SecondCall, firstCall: Assembly, name: string) {
    const notices = await this.convocationService.send({
      condominiumName: name,
      assembly: call.assembly,
      agenda: call.agenda,
      recipients: rollRecipients(call.roll),
      firstCallAt: firstCall.scheduledAt,
    })
    await this.rollRepository.saveNotices(notices)
  }
}
