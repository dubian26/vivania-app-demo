import { CancelUploadHandler } from '@/application/upload/cancel-upload.handler'
import { FinalizeUploadHandler } from '@/application/upload/finalize-upload.handler'
import { GetUploadStatusHandler } from '@/application/upload/get-upload-status.handler'
import { UploadChunkHandler } from '@/application/upload/upload-chunk.handler'
import { UploadService } from '@/application/upload/upload.service'
import { Module } from '@nestjs/common'
import { UploadController } from './upload.controller'

@Module({
  controllers: [UploadController],
  providers: [
    UploadService,
    UploadChunkHandler,
    GetUploadStatusHandler,
    FinalizeUploadHandler,
    CancelUploadHandler,
  ],
  exports: [UploadService],
})
export class UploadModule { }
