import type { AssemblyStatus } from "@/models/assembly-model"
import type { IdResult } from "@/models/id-result"
import type {
  MyAssemblyItemModel,
  MyAssemblyModel,
  NoQrReason,
} from "@/models/my-assembly-model"
import {
  authorize,
  requireCondominiumId,
  requireContext,
  type RequestContext,
} from "../access"
import { Errors } from "../errors"
import { getFile } from "../files"
import type { MockContext } from "../http"
import type { MockAssembly, MockProxy } from "../seed"
import { db, findCondominiumById } from "../store"
import { signAssemblyPass } from "../token"
import { fileResponse, OPEN_STATUSES, rollOwners } from "./assembly-files"
import { DESK_STATUSES, saveMove } from "./desk"

// Mirrors backend get-my-assembly / list-my-assemblies handlers and
// domain/assembly/attendee.ts (F2-10, F2-11, D-027).

const QR_STATUSES: AssemblyStatus[] = [
  "CONVENED",
  "REGISTRATION",
  "IN_PROGRESS",
  "SUSPENDED",
]
const QR_DAYS_AFTER = 7

const isActive = (proxy: MockProxy) =>
  proxy.status === "PENDING" || proxy.status === "APPROVED"

const round = (value: number) => Math.round(value * 1e6) / 1e6

function attendanceOf(assembly: MockAssembly, context: RequestContext) {
  const { id: userId, email } = context.user
  const units = db().rollUnits.filter(
    (unit) =>
      unit.assemblyId === assembly.id &&
      unit.owners.some((owner) => owner.userId === userId)
  )
  const proxies = db().proxies.filter(
    (p) => p.assemblyId === assembly.id && isActive(p)
  )
  const granted = proxies.find((p) => p.grantorUserId === userId) ?? null
  const held = proxies.filter(
    (p) =>
      p.holder.userId === userId ||
      p.holder.email === email.trim().toLowerCase()
  )
  const delegated = granted?.status === "APPROVED"
  const enabled =
    (units.length > 0 && !delegated) ||
    held.some((p) => p.status === "APPROVED")
  let reason: NoQrReason | null = null
  if (!enabled) reason = delegated ? "DELEGATED" : "PENDING_PROXY"
  return {
    units,
    granted,
    held,
    participates: units.length > 0 || held.length > 0,
    enabled,
    reason,
  }
}

async function scopedContext(ctx: MockContext) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, "/mis-asambleas/acceso")
  return { context, condominiumId }
}

async function loadMine(ctx: MockContext) {
  const { context, condominiumId } = await scopedContext(ctx)
  const assembly = db().assemblies.find(
    (a) =>
      a.id === ctx.params.id &&
      a.condominiumId === condominiumId &&
      a.status !== "DRAFT"
  )
  if (!assembly) throw Errors.assemblyNotExists()
  const attendance = attendanceOf(assembly, context)
  if (!attendance.participates) throw Errors.assemblyNotExists()
  return { context, assembly, attendance }
}

const myAttendee = (assemblyId: string, userId: string) =>
  db().attendees.find(
    (a) => a.assemblyId === assemblyId && a.subject === `user:${userId}`
  )

// GET /assemblies/mine
export async function listMine(
  ctx: MockContext
): Promise<MyAssemblyItemModel[]> {
  const { context, condominiumId } = await scopedContext(ctx)
  return db()
    .assemblies.filter(
      (a) => a.condominiumId === condominiumId && a.status !== "DRAFT"
    )
    .filter((a) => attendanceOf(a, context).participates)
    .sort((a, b) => b.scheduledAt.localeCompare(a.scheduledAt))
    .map(({ id, type, scheduledAt, location, status }) => ({
      id,
      type,
      scheduledAt,
      location,
      status,
    }))
}

// GET /assemblies/:id/mine
export async function getMine(ctx: MockContext): Promise<MyAssemblyModel> {
  const { context, assembly, attendance } = await loadMine(ctx)
  const owners = rollOwners(assembly.id)
  const showQr = QR_STATUSES.includes(assembly.status)

  let qr: MyAssemblyModel["qr"] = null
  if (showQr && attendance.enabled) {
    const after = QR_DAYS_AFTER * 24 * 60 * 60 * 1000
    const expiresAt = new Date(
      Math.max(
        new Date(assembly.scheduledAt).getTime() + after,
        Date.now() + 60_000
      )
    )
    const token = await signAssemblyPass(
      assembly.id,
      `user:${context.user.id}`,
      expiresAt
    )
    qr = { token, expiresAt: expiresAt.toISOString() }
  }

  const granted = attendance.granted
  const attendee = myAttendee(assembly.id, context.user.id)
  return {
    id: assembly.id,
    condominiumName: findCondominiumById(assembly.condominiumId)?.name ?? "",
    type: assembly.type,
    scheduledAt: assembly.scheduledAt,
    location: assembly.location,
    status: assembly.status,
    agenda: db()
      .agendaItems.filter((item) => item.assemblyId === assembly.id)
      .sort((a, b) => a.position - b.position)
      .map((item) => ({
        position: item.position,
        title: item.title,
        voted: item.vote !== null,
      })),
    documents: db()
      .documents.filter((d) => d.assemblyId === assembly.id)
      .map(({ id, title, fileName, size }) => ({ id, title, fileName, size })),
    units: attendance.units.map(({ type, tower, number, coefficient }) => ({
      type,
      tower,
      number,
      coefficient,
    })),
    coefficient: round(
      attendance.units.reduce((sum, unit) => sum + unit.coefficient, 0)
    ),
    grantedProxy: granted && {
      id: granted.id,
      status: granted.status,
      origin: granted.origin,
      holderName: granted.holder.name,
      holderEmail: granted.holder.email,
    },
    heldProxies: attendance.held.map((proxy) => {
      const owner = owners.get(proxy.grantorUserId)
      return {
        id: proxy.id,
        status: proxy.status,
        grantorName: proxy.grantorName,
        units: owner?.units ?? [],
        coefficient: owner?.coefficient ?? 0,
      }
    }),
    proxiesOpen: OPEN_STATUSES.includes(assembly.status),
    qr,
    noQrReason: showQr ? attendance.reason : "CLOSED",
    presence: attendee
      ? { registeredAt: attendee.registeredAt, leftAt: attendee.leftAt }
      : null,
    canLeave:
      attendee !== undefined &&
      attendee.leftAt === null &&
      DESK_STATUSES.includes(assembly.status),
  }
}

// POST /assemblies/:id/mine/leave: «Me retiro» (F3-05, D-031).
export async function leaveMine(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadMine(ctx)
  if (!DESK_STATUSES.includes(assembly.status)) throw Errors.deskClosed()
  const attendee = myAttendee(assembly.id, context.user.id)
  if (!attendee) throw Errors.deskNotRegistered()
  if (attendee.leftAt) throw Errors.deskNotPresent()
  saveMove(attendee, "LEFT", {
    id: context.user.id,
    name: attendee.fullName,
    selfService: true,
  })
  ctx.status = 200
  return {
    id: attendee.id,
    message:
      "Registramos tu salida. Si vuelves, pasa por la mesa de registro.",
  }
}

// GET /assemblies/:id/mine/documents/:docId/file
export async function downloadMyDocument(ctx: MockContext) {
  const { assembly } = await loadMine(ctx)
  const document = db().documents.find(
    (d) => d.assemblyId === assembly.id && d.id === ctx.params.docId
  )
  if (!document) throw Errors.documentNotExists()
  const file = await getFile(document.storageKey)
  if (!file) throw Errors.documentNotExists()
  return fileResponse(file.data, file.contentType, document.fileName)
}
