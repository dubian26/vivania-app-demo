import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'

import {
  AssemblyLiveService,
  concernsPass,
  type LiveChange,
} from '@/application/assembly/assembly-live.service'
import { AttendeeQrService } from '@/application/assembly/attendee-qr.service'
import { GetQuorumQuery } from '@/application/assembly/get-quorum.query'
import { CondominiumAccessService } from '@/application/membership/condominium-access.service'
import { Mediator } from '@/base/mediator'
import { UserInfo } from '@/base/models/user-info'
import { ContextStorage } from '@/base/util/context-storage'
import { Injectable } from '@/base/util/injectable'
import { subjectKey } from '@/domain/assembly/desk'
import {
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common'
import { HttpAdapterHost } from '@nestjs/core'
import jwt from 'jsonwebtoken'
import type { Subscription } from 'rxjs'
import { WebSocket, WebSocketServer, type RawData } from 'ws'

/** Path of the socket (the frontend proxies `/api/live` to it). */
export const LIVE_PATH = '/live'
/** Keeps proxies from closing an idle socket and finds dead ones. */
const PING_MS = 25_000
/** Small messages only: a subscription. */
const MAX_PAYLOAD = 4 * 1024

/** What a client asks for: an assembly screen or a pass. */
type SubscribeMessage =
  | { type: 'subscribe'; assemblyId: string }
  | { type: 'subscribe'; pass: string }

/** What the server sends. Nothing private travels: only what changed. */
export type LiveMessage =
  | { type: 'ready'; assemblyId: string }
  | { type: 'change'; assemblyId: string; topic: LiveChange['topic'] }
  | { type: 'denied' }
  | { type: 'ping' }

interface Client {
  socket: WebSocket
  alive: boolean
  subscription: Subscription | null
}

function textOf(data: RawData) {
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8')
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8')
  return data.toString('utf8')
}

function parse(data: RawData): SubscribeMessage | null {
  try {
    const text = textOf(data)
    const value = JSON.parse(text) as Record<string, unknown>
    if (value.type !== 'subscribe') return null
    if (typeof value.assemblyId === 'string') {
      return { type: 'subscribe', assemblyId: value.assemblyId }
    }
    if (typeof value.pass === 'string') {
      return { type: 'subscribe', pass: value.pass }
    }
    return null
  } catch {
    return null
  }
}

function cookieValue(header: string | undefined, name: string) {
  for (const part of (header ?? '').split(';')) {
    const separator = part.indexOf('=')
    if (separator === -1) continue
    const key = part.slice(0, separator).trim()
    if (key !== name) continue
    const raw = part.slice(separator + 1).trim()
    return decodeURIComponent(raw)
  }
  return undefined
}

function accessTokenOf(request: IncomingMessage) {
  const authorization = request.headers.authorization
  if (authorization?.startsWith('Bearer ')) {
    return authorization.slice('Bearer '.length).trim()
  }
  return cookieValue(request.headers.cookie, 'accessToken')
}

/**
 * T-09 (D-036): one WebSocket per open screen or pass replaces the
 * periodic queries and the SSE stream of D-031. The client subscribes to
 * one assembly (with its session, same access as the quorum) or to its
 * pass (the signed QR token, no session needed); the server only says
 * what changed and the client reads the new state.
 */
@Injectable()
export class LiveGateway
  implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly server = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD,
  })
  private readonly clients = new Set<Client>()
  private heartbeat: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly live: AssemblyLiveService,
    private readonly qrService: AttendeeQrService,
    private readonly accessService: CondominiumAccessService,
    private readonly contextStorage: ContextStorage,
    private readonly mediator: Mediator,
  ) { }

  onApplicationBootstrap() {
    const httpServer = this.adapterHost.httpAdapter?.getHttpServer() as
      | import('node:http').Server
      | undefined
    if (!httpServer) return
    httpServer.on('upgrade', this.onUpgrade)
    this.heartbeat = setInterval(() => this.ping(), PING_MS)
    this.heartbeat.unref()
  }

  onApplicationShutdown() {
    if (this.heartbeat) clearInterval(this.heartbeat)
    for (const client of this.clients) client.socket.terminate()
    this.server.close()
  }

  private readonly onUpgrade = (
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
  ) => {
    const url = new URL(request.url ?? '/', 'http://localhost')
    if (url.pathname !== LIVE_PATH) return
    this.server.handleUpgrade(request, socket, head, (ws) =>
      this.accept(ws, request),
    )
  }

  private accept(socket: WebSocket, request: IncomingMessage) {
    const client: Client = { socket, alive: true, subscription: null }
    this.clients.add(client)
    socket.on('pong', () => {
      client.alive = true
    })
    socket.on('message', (data) => {
      const message = parse(data)
      if (!message) return
      void this.subscribe(client, message, request)
    })
    socket.on('close', () => {
      client.subscription?.unsubscribe()
      this.clients.delete(client)
    })
    socket.on('error', () => socket.terminate())
  }

  private async subscribe(
    client: Client,
    message: SubscribeMessage,
    request: IncomingMessage,
  ) {
    client.subscription?.unsubscribe()
    client.subscription = null
    const target =
      'pass' in message
        ? this.passTarget(message.pass)
        : await this.screenTarget(message.assemblyId, request)
    if (!target) {
      this.send(client, { type: 'denied' })
      return
    }
    const { assemblyId, subject } = target
    client.subscription = this.live.of(assemblyId).subscribe((change) => {
      if (subject && !concernsPass(change, subject)) return
      this.send(client, { type: 'change', assemblyId, topic: change.topic })
    })
    this.send(client, { type: 'ready', assemblyId })
  }

  /** A pass hears its assembly: the signed token is the credential. */
  private passTarget(token: string) {
    const pass = this.qrService.verify(token)
    if (!pass) return null
    return { assemblyId: pass.assemblyId, subject: subjectKey(pass.subject) }
  }

  /** A screen needs the same access as GET /assemblies/:id/quorum. */
  private async screenTarget(assemblyId: string, request: IncomingMessage) {
    const accessToken = accessTokenOf(request)
    if (!accessToken) return null
    try {
      const secret = process.env.JWT_SECRET || ''
      const token = jwt.verify(accessToken, secret) as UserInfo
      const user = await this.accessService.currentUser(token)
      const { permissions, condominiumId } =
        await this.accessService.resolveContext(user)
      const context = { userInfo: user, permissions, condominiumId }
      await this.contextStorage.run(context, () =>
        this.mediator.send(new GetQuorumQuery(assemblyId)),
      )
      return { assemblyId, subject: null }
    } catch {
      return null
    }
  }

  private send(client: Client, message: LiveMessage) {
    if (client.socket.readyState !== WebSocket.OPEN) return
    client.socket.send(JSON.stringify(message))
  }

  private ping() {
    for (const client of this.clients) {
      if (!client.alive) {
        client.socket.terminate()
        continue
      }
      client.alive = false
      client.socket.ping()
      this.send(client, { type: 'ping' })
    }
  }
}
