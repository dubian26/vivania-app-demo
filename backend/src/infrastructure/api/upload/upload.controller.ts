import { CancelUploadCommand } from '@/application/upload/cancel-upload.command'
import { FinalizeUploadCommand } from '@/application/upload/finalize-upload.command'
import { GetUploadStatusQuery } from '@/application/upload/get-upload-status.query'
import { UploadChunkCommand } from '@/application/upload/upload-chunk.command'
import { Mediator } from '@/base/mediator'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
} from '@nestjs/common'
import { type FastifyRequest } from 'fastify'
import { readMultipart } from '../read-multipart'

interface FileRef {
  fileName: string
  size: string
}

/**
 * Uploads in parts of the FileUpload component (D-026). Every user works
 * with their own uploads in the active condominium.
 */
@Controller('uploads')
export class UploadController {
  constructor(private readonly mediator: Mediator) { }

  /** Multipart: `fileName`, `start`, `total`, `type`, then `file`. */
  @Post()
  @HttpCode(200)
  async chunk(@Req() req: FastifyRequest) {
    const { fields, file } = await readMultipart(req)
    return this.mediator.send(
      new UploadChunkCommand({
        fileName: fields.fileName,
        start: fields.start,
        total: fields.total,
        type: fields.type,
        chunk: file,
      }),
    )
  }

  @Get('status')
  status(@Query() query: FileRef) {
    return this.mediator.send(new GetUploadStatusQuery(query))
  }

  @Post('finalize')
  @HttpCode(200)
  finalize(@Body() body: FileRef) {
    return this.mediator.send(new FinalizeUploadCommand(body))
  }

  /** `?key=` for a finished upload or `?fileName=&size=` for one going on. */
  @Delete()
  @HttpCode(200)
  cancel(@Query() query: { key?: string; fileName?: string; size?: string }) {
    const input = query.key
      ? { key: query.key }
      : { fileName: query.fileName ?? '', size: query.size ?? '' }
    return this.mediator.send(new CancelUploadCommand(input))
  }
}
