import {
  CastVoteCommand,
  ConfirmPresenceCommand,
  GetPassQuery,
  LeaveByPassCommand,
  type PassInput,
} from '@/application/assembly/pass.commands'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import { Public } from '@/shared/decorators/public.decorator'
import { Body, Controller, HttpCode, Post } from '@nestjs/common'

/**
 * F3-13/F3-06 (D-032): the personal pass from a phone. Public: the signed
 * QR token is the credential (a proxy holder may have no account), and
 * the device key binds it to one phone.
 */
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly mediator: Mediator) { }

  @Public()
  @Post('pass')
  @HttpCode(200)
  pass(@Body() req: PassInput) {
    return this.mediator.send(new GetPassQuery(req))
  }

  @Public()
  @Post('confirm')
  @HttpCode(200)
  confirm(@Body() req: PassInput): Promise<IdResult> {
    return this.mediator.send(new ConfirmPresenceCommand(req))
  }

  @Public()
  @Post('leave')
  @HttpCode(200)
  leave(@Body() req: PassInput): Promise<IdResult> {
    return this.mediator.send(new LeaveByPassCommand(req))
  }

  /** F3-09 (D-033): the vote, from the phone bound to the pass. */
  @Public()
  @Post('vote')
  @HttpCode(200)
  vote(@Body() req: PassInput): Promise<IdResult> {
    return this.mediator.send(new CastVoteCommand(req))
  }
}
