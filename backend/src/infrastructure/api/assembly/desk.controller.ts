import { ReleaseDeviceCommand } from '@/application/assembly/release-device.command'
import { MoveAttendeeCommand } from '@/application/assembly/move-attendee.command'
import { ListAttendeesQuery } from '@/application/assembly/list-attendees.query'
import { PreviewCheckInQuery } from '@/application/assembly/preview-check-in.query'
import { RegisterAttendeeCommand } from '@/application/assembly/register-attendee.command'
import { SearchDeskQuery } from '@/application/assembly/search-desk.query'
import type { DeskInput } from '@/application/assembly/desk.service'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
} from '@nestjs/common'

type DeskBody = Omit<DeskInput, 'assemblyId'>

/** F3-01/F3-02/F3-03 (D-030): registration desk of an assembly. */
@Controller('assemblies/:assemblyId/desk')
export class DeskController {
  constructor(private readonly mediator: Mediator) { }

  /** Who the QR or the chosen person is; nothing is saved. */
  @Post('preview')
  @HttpCode(200)
  preview(
    @Param('assemblyId') assemblyId: string,
    @Body() req: DeskBody,
  ) {
    return this.mediator.send(
      new PreviewCheckInQuery({ ...req, assemblyId }),
    )
  }

  @Post('attendees')
  register(
    @Param('assemblyId') assemblyId: string,
    @Body() req: DeskBody,
  ): Promise<IdResult> {
    return this.mediator.send(
      new RegisterAttendeeCommand({ ...req, assemblyId }),
    )
  }

  @Get('attendees')
  list(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListAttendeesQuery(assemblyId))
  }

  /** F3-05 (D-031): the person leaves the room. */
  @Post('attendees/:attendeeId/leave')
  @HttpCode(200)
  leave(
    @Param('assemblyId') assemblyId: string,
    @Param('attendeeId') attendeeId: string,
  ): Promise<IdResult> {
    return this.mediator.send(
      new MoveAttendeeCommand({ assemblyId, attendeeId, kind: 'LEFT' }),
    )
  }

  /** F3-05: the person comes back. */
  @Post('attendees/:attendeeId/return')
  @HttpCode(200)
  return(
    @Param('assemblyId') assemblyId: string,
    @Param('attendeeId') attendeeId: string,
  ): Promise<IdResult> {
    return this.mediator.send(
      new MoveAttendeeCommand({ assemblyId, attendeeId, kind: 'RETURNED' }),
    )
  }

  /** F3-13 (D-032): frees the pass for a new phone. */
  @Post('attendees/:attendeeId/release-device')
  @HttpCode(200)
  releaseDevice(
    @Param('assemblyId') assemblyId: string,
    @Param('attendeeId') attendeeId: string,
  ): Promise<IdResult> {
    return this.mediator.send(
      new ReleaseDeviceCommand({ assemblyId, attendeeId }),
    )
  }

  /** F3-02: manual back-up by unit, name or document. */
  @Get('search')
  search(
    @Param('assemblyId') assemblyId: string,
    @Query('q') q: string,
  ) {
    return this.mediator.send(new SearchDeskQuery({ assemblyId, q }))
  }
}
