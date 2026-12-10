import 'dotenv/config'

import { AppModule } from '@/infrastructure/api/app.module'
import { NestFactory } from '@nestjs/core'
import { FastifyAdapter, NestFastifyApplication } from '@nestjs/platform-fastify'

import cookie from '@fastify/cookie'
import multipart from '@fastify/multipart'

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter(),
  )

  app.enableShutdownHooks()
  await app.register(cookie as any)
  // D-026: uploads of up to 10 MB (documents and proxies).
  await app.register(multipart as any)
  await app.listen(process.env.PORT ?? 3000)
}

bootstrap().catch(console.error)
