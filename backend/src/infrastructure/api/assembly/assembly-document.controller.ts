import {
  AddDocumentCommand,
  type AddDocumentDTO,
} from '@/application/assembly/add-document.command'
import { DeleteDocumentCommand } from '@/application/assembly/delete-document.command'
import { GetDocumentFileQuery } from '@/application/assembly/get-document-file.query'
import { ListDocumentsQuery } from '@/application/assembly/list-documents.query'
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
  Res,
} from '@nestjs/common'
import { type FastifyReply } from 'fastify'
import { sendFile } from '../send-file'

/** Documents of an assembly (F2-07, D-026). */
@Controller('assemblies/:assemblyId/documents')
export class AssemblyDocumentController {
  constructor(private readonly mediator: Mediator) { }

  @Get()
  list(@Param('assemblyId') assemblyId: string) {
    return this.mediator.send(new ListDocumentsQuery(assemblyId))
  }

  /** `{ title, uploadKey }`: the file goes first to POST /uploads. */
  @Post()
  add(
    @Param('assemblyId') assemblyId: string,
    @Body() body: Omit<AddDocumentDTO, 'assemblyId'>,
  ): Promise<IdResult> {
    return this.mediator.send(new AddDocumentCommand({ ...body, assemblyId }))
  }

  @Get(':id/file')
  async file(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const file = await this.mediator.send(
      new GetDocumentFileQuery({ assemblyId, id }),
    )
    return sendFile(reply, file)
  }

  @Delete(':id')
  @HttpCode(200)
  remove(
    @Param('assemblyId') assemblyId: string,
    @Param('id') id: string,
  ): Promise<IdResult> {
    return this.mediator.send(new DeleteDocumentCommand({ assemblyId, id }))
  }
}
