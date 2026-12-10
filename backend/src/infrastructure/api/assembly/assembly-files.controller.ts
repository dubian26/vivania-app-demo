import {
  DeleteDocumentCommand,
  DownloadDocumentQuery,
  type DownloadResult,
  ListDocumentsQuery,
  UploadDocumentCommand,
} from '@/application/assembly/assembly-document.handlers'
import {
  DownloadProxyFileQuery,
  GrantProxyCommand,
  ListProxiesQuery,
  RegisterProxyCommand,
  ReviewProxyCommand,
  type ReviewProxyDTO,
  RevokeProxyCommand,
} from '@/application/assembly/assembly-proxy.handlers'
import { Mediator } from '@/base/mediator'
import { type IdResult } from '@/base/models/id-result'
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common'
import { type FastifyReply, type FastifyRequest } from 'fastify'
import { readUpload } from '../read-upload'

/** Sends a stored file inline, with a safe name (RFC 6266). */
function sendFile(reply: FastifyReply, file: DownloadResult) {
  const ascii = file.fileName.normalize('NFD').replace(/[^\x20-\x7e]/g, '')
  reply
    .header('content-type', file.contentType)
    .header(
      'content-disposition',
      `inline; filename="${ascii.replace(/"/g, '')}"; ` +
        `filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    )
    .header('cache-control', 'private, no-store')
    .header('x-content-type-options', 'nosniff')
  return file.data
}

/** Documents (F2-07) and proxies (F2-08) of an assembly, D-026. */
@Controller('assemblies/:assemblyId')
export class AssemblyFilesController {
  constructor(private readonly mediator: Mediator) {}

  @Get('documents')
  documents(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListDocumentsQuery(assemblyId))
  }

  /** Multipart: field `title`, then the file. */
  @Post('documents')
  async upload(
    @Param('assemblyId') assemblyId: string,
    @Req() req: FastifyRequest,
  ): Promise<IdResult> {
    const { fields, file } = await readUpload(req)
    return this.mediator.send(
      new UploadDocumentCommand({ assemblyId, title: fields.title, file }),
    )
  }

  @Get('documents/:id/file')
  async download(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(
      new DownloadDocumentQuery({ assemblyId, id }),
    )
    return sendFile(reply, file)
  }

  @Delete('documents/:id')
  @HttpCode(200)
  removeDocument(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
  ): Promise<IdResult> {
    return this.mediator.send(new DeleteDocumentCommand({ assemblyId, id }))
  }

  @Get('proxies')
  proxies(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListProxiesQuery(assemblyId))
  }

  /** Administration: multipart with the holder fields and the scan. */
  @Post('proxies')
  async register(
    @Param('assemblyId') assemblyId: string,
    @Req() req: FastifyRequest,
  ): Promise<IdResult> {
    const { fields, file } = await readUpload(req)
    return this.mediator.send(
      new RegisterProxyCommand({
        assemblyId,
        grantorUserId: fields.grantorUserId,
        holderName: fields.holderName,
        holderDocument: fields.holderDocument,
        holderEmail: fields.holderEmail,
        file,
      }),
    )
  }

  /** Owner of the roll: grants their own proxy (multipart, file optional). */
  @Post('proxies/mine')
  async grant(
    @Param('assemblyId') assemblyId: string,
    @Req() req: FastifyRequest,
  ): Promise<IdResult> {
    const { fields, file } = await readUpload(req)
    return this.mediator.send(
      new GrantProxyCommand({
        assemblyId,
        holderName: fields.holderName,
        holderDocument: fields.holderDocument,
        holderEmail: fields.holderEmail,
        file,
      }),
    )
  }

  @Delete('proxies/mine')
  @HttpCode(200)
  revoke(@Param('assemblyId') assemblyId: string): Promise<IdResult> {
    return this.mediator.send(new RevokeProxyCommand(assemblyId))
  }

  @Put('proxies/:id/review')
  review(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Body() req: Omit<ReviewProxyDTO, 'assemblyId' | 'id'>,
  ): Promise<IdResult> {
    return this.mediator.send(
      new ReviewProxyCommand({ ...req, assemblyId, id }),
    )
  }

  @Get('proxies/:id/file')
  async proxyFile(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(
      new DownloadProxyFileQuery({ assemblyId, id }),
    )
    return sendFile(reply, file)
  }
}
