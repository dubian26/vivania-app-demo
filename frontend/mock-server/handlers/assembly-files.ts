import type {
  AssemblyDocumentModel,
  ProxiesModel,
  ProxyGrantorModel,
  ProxyStatus,
} from "@/models/assembly-files-model"
import type { IdResult } from "@/models/id-result"
import {
  authorize,
  requireCondominiumId,
  requireContext,
  type RequestContext,
} from "../access"
import { Errors } from "../errors"
import { deleteFile, getFile, MOCK_MAX_UPLOAD_BYTES, putFile } from "../files"
import type { MockContext } from "../http"
import type { MockAssembly, MockProxy } from "../seed"
import { db, findCondominiumById, findUserByEmail } from "../store"
import type { ErrorDetail } from "@/models/error-model"

type FieldErrors = Record<string, string>

/** Throws a Schema.ValidationError with every failing property. */
function validate(errors: FieldErrors) {
  const details: ErrorDetail[] = Object.entries(errors).map(
    ([property, message]) => ({ property, message })
  )
  if (details.length > 0) throw Errors.validation(details)
}

// Mirrors backend assembly-document.handlers.ts and
// assembly-proxy.handlers.ts (F2-07, F2-08, D-026).

const MAX_DOCUMENTS = 20
const OPEN_STATUSES = ["CONVENED", "REGISTRATION"]
const STATUS_NAMES: Record<ProxyStatus, string> = {
  PENDING: "pendiente",
  APPROVED: "aprobado",
  REJECTED: "rechazado",
  REVOKED: "revocado",
}
const EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
}

interface Loaded {
  context: RequestContext
  assembly: MockAssembly
}

async function loadAssembly(ctx: MockContext, path?: string) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  if (path) authorize(context, path)
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()
  return { context, assembly } satisfies Loaded
}

// --- Uploads -----------------------------------------------------------

interface Upload {
  fields: Map<string, string>
  file: File | null
}

async function readUpload(ctx: MockContext): Promise<Upload> {
  const form = await ctx.request.formData()
  const fields = new Map<string, string>()
  let file: File | null = null
  for (const [name, value] of form.entries()) {
    if (typeof value === "string") fields.set(name, value)
    else if (!file) file = value
  }
  return { fields, file }
}

const startsWith = (data: Uint8Array, bytes: number[]) =>
  bytes.every((byte, i) => data[i] === byte)

/** Real type from the first bytes, as the backend does. */
function sniff(data: Uint8Array) {
  if (startsWith(data, [0x25, 0x50, 0x44, 0x46])) return "application/pdf"
  if (startsWith(data, [0xff, 0xd8, 0xff])) return "image/jpeg"
  if (startsWith(data, [0x89, 0x50, 0x4e, 0x47])) return "image/png"
  return null
}

async function checkUpload(file: File | null) {
  if (!file || file.size === 0) throw Errors.uploadMissing()
  if (file.size > MOCK_MAX_UPLOAD_BYTES) throw Errors.uploadTooLarge(4)
  const data = new Uint8Array(await file.arrayBuffer())
  const contentType = sniff(data)
  if (!contentType) throw Errors.uploadInvalidType()
  return { data, contentType }
}

export function cleanFileName(name: string, contentType: string) {
  const base = name
    .replace(/\.[^.]*$/, "")
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100)
  return `${base || "archivo"}.${EXTENSIONS[contentType]}`
}

const fileResponse = (data: Uint8Array, contentType: string, name: string) =>
  new Response(new Blob([data as BlobPart], { type: contentType }), {
    headers: {
      "content-type": contentType,
      "content-disposition":
        `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  })

const storagePrefix = (assembly: MockAssembly) =>
  `condominiums/${assembly.condominiumId}/assemblies/${assembly.id}`

// --- Documents (F2-07) ---------------------------------------------------

const toDocument = ({
  id,
  assemblyId,
  title,
  fileName,
  contentType,
  size,
  uploadedBy,
  createdAt,
}: AssemblyDocumentModel): AssemblyDocumentModel => ({
  id,
  assemblyId,
  title,
  fileName,
  contentType,
  size,
  uploadedBy,
  createdAt,
})

const documentsOf = (assemblyId: string) =>
  db().documents.filter((d) => d.assemblyId === assemblyId)

// GET /assemblies/:id/documents
export async function listDocuments(
  ctx: MockContext
): Promise<AssemblyDocumentModel[]> {
  const { assembly } = await loadAssembly(ctx, "/asambleas/acceso")
  return documentsOf(assembly.id)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(toDocument)
}

// POST /assemblies/:id/documents (multipart: title, file)
export async function uploadDocument(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadAssembly(ctx, "/asambleas/editar")
  const { fields, file } = await readUpload(ctx)
  const title = (fields.get("title") ?? "").trim()
  const errors: FieldErrors = {}
  if (title.length < 3) errors.title = "El título del documento es obligatorio"
  else if (title.length > 150) {
    errors.title = "El título del documento es demasiado largo"
  }
  validate(errors)
  if (assembly.status === "FINISHED") throw Errors.assemblyFinished()
  const { data, contentType } = await checkUpload(file)
  if (documentsOf(assembly.id).length >= MAX_DOCUMENTS) {
    throw Errors.tooManyDocuments(MAX_DOCUMENTS)
  }

  const id = crypto.randomUUID()
  const storageKey = `${storagePrefix(assembly)}/documents/${id}`
  await putFile(storageKey, { data, contentType })
  db().documents.push({
    id,
    assemblyId: assembly.id,
    title,
    fileName: cleanFileName(file!.name, contentType),
    contentType,
    size: data.length,
    uploadedBy: context.user.id,
    createdAt: new Date().toISOString(),
    storageKey,
  })
  return { id, message: "Documento adjuntado a la asamblea." }
}

function findDocument(assembly: MockAssembly, id: string) {
  const document = documentsOf(assembly.id).find((d) => d.id === id)
  if (!document) throw Errors.documentNotExists()
  return document
}

// GET /assemblies/:id/documents/:docId/file
export async function downloadDocument(ctx: MockContext) {
  const { assembly } = await loadAssembly(ctx, "/asambleas/acceso")
  const document = findDocument(assembly, ctx.params.docId)
  const file = await getFile(document.storageKey)
  if (!file) throw Errors.documentNotExists()
  return fileResponse(file.data, file.contentType, document.fileName)
}

// DELETE /assemblies/:id/documents/:docId
export async function deleteDocument(ctx: MockContext): Promise<IdResult> {
  const { assembly } = await loadAssembly(ctx, "/asambleas/editar")
  if (assembly.status === "FINISHED") throw Errors.assemblyFinished()
  const document = findDocument(assembly, ctx.params.docId)
  const store = db()
  store.documents = store.documents.filter((d) => d.id !== document.id)
  await deleteFile(document.storageKey)
  ctx.status = 200
  return { id: document.id, message: "Documento eliminado." }
}

// --- Proxies (F2-08) -----------------------------------------------------

interface RollOwner extends ProxyGrantorModel {
  email: string
}

/** Owners of the frozen roll with their units and summed coefficient. */
function rollOwners(assemblyId: string) {
  const owners = new Map<string, RollOwner>()
  const units = db().rollUnits.filter((u) => u.assemblyId === assemblyId)
  for (const unit of units) {
    const label = unit.tower ? `${unit.tower} - ${unit.number}` : unit.number
    for (const owner of unit.owners) {
      const current = owners.get(owner.userId) ?? {
        userId: owner.userId,
        fullName: owner.fullName,
        email: owner.email,
        units: [],
        coefficient: 0,
      }
      current.units.push(label)
      current.coefficient =
        Math.round((current.coefficient + unit.coefficient) * 1e6) / 1e6
      owners.set(owner.userId, current)
    }
  }
  return owners
}

const proxiesOf = (assemblyId: string) =>
  db().proxies.filter((p) => p.assemblyId === assemblyId)
const isActive = (proxy: MockProxy) =>
  proxy.status === "PENDING" || proxy.status === "APPROVED"
const heldBySame = (a: MockProxy, b: MockProxy) =>
  a.holder.email === b.holder.email || a.holder.document === b.holder.document

function assertOpen(assembly: MockAssembly) {
  if (!OPEN_STATUSES.includes(assembly.status)) throw Errors.proxyClosed()
}

// GET /assemblies/:id/proxies
export async function listProxies(ctx: MockContext): Promise<ProxiesModel> {
  const { assembly } = await loadAssembly(ctx, "/asambleas/acceso")
  const owners = rollOwners(assembly.id)
  const proxies = proxiesOf(assembly.id).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  )
  const withProxy = new Set(
    proxies.filter(isActive).map((p) => p.grantorUserId)
  )
  const rules = findCondominiumById(assembly.condominiumId)?.rules
  return {
    assemblyId: assembly.id,
    open: OPEN_STATUSES.includes(assembly.status),
    maxProxiesPerPerson: rules?.maxProxiesPerPerson ?? null,
    proxies: proxies.map((proxy) => {
      const owner = owners.get(proxy.grantorUserId)
      return {
        id: proxy.id,
        grantorUserId: proxy.grantorUserId,
        grantorName: proxy.grantorName,
        grantorUnits: owner?.units ?? [],
        grantorCoefficient: owner?.coefficient ?? 0,
        holder: proxy.holder,
        status: proxy.status,
        origin: proxy.origin,
        file: proxy.file
          ? { name: proxy.file.name, contentType: proxy.file.contentType }
          : null,
        reviewedAt: proxy.reviewedAt,
        rejectReason: proxy.rejectReason,
        createdAt: proxy.createdAt,
      }
    }),
    availableGrantors: [...owners.values()]
      .filter((owner) => !withProxy.has(owner.userId))
      .map(({ userId, fullName, units, coefficient }) => ({
        userId,
        fullName,
        units,
        coefficient,
      })),
  }
}

function holderOf(fields: Map<string, string>) {
  const name = (fields.get("holderName") ?? "").trim()
  const document = (fields.get("holderDocument") ?? "").trim()
  const email = (fields.get("holderEmail") ?? "").trim().toLowerCase()
  const errors: FieldErrors = {}
  if (name.length < 5) {
    errors.holderName = "El nombre del apoderado es obligatorio"
  } else if (name.length > 101) {
    errors.holderName = "El nombre del apoderado es demasiado largo"
  }
  if (!/^\d{5,12}$/.test(document)) {
    errors.holderDocument = "La cédula debe tener entre 5 y 12 dígitos"
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.holderEmail = "El correo del apoderado no es válido"
  }
  validate(errors)
  return { name, document, email }
}

async function register(
  ctx: MockContext,
  assembly: MockAssembly,
  grantorUserId: string,
  origin: MockProxy["origin"]
): Promise<IdResult> {
  const { fields, file } = await readUpload(ctx)
  const holder = holderOf(fields)
  assertOpen(assembly)
  const grantor = rollOwners(assembly.id).get(grantorUserId)
  if (!grantor) throw Errors.proxyNotOwner()
  if (holder.email === grantor.email.toLowerCase()) {
    throw Errors.proxySelfGrant()
  }
  const active = proxiesOf(assembly.id).some(
    (p) => p.grantorUserId === grantor.userId && isActive(p)
  )
  if (active) throw Errors.proxyAlreadyGranted()

  const id = crypto.randomUUID()
  let stored: MockProxy["file"] = null
  if (file) {
    const { data, contentType } = await checkUpload(file)
    const key = `${storagePrefix(assembly)}/proxies/${id}`
    await putFile(key, { data, contentType })
    stored = { key, name: cleanFileName(file.name, contentType), contentType }
  }

  const ts = new Date().toISOString()
  db().proxies.push({
    id,
    assemblyId: assembly.id,
    grantorUserId: grantor.userId,
    grantorName: grantor.fullName,
    holder: { userId: findUserByEmail(holder.email)?.id ?? null, ...holder },
    status: "PENDING",
    origin,
    file: stored,
    reviewedBy: null,
    reviewedAt: null,
    rejectReason: null,
    createdAt: ts,
  })
  return { id, message: "Poder registrado. Queda pendiente de aprobación." }
}

// POST /assemblies/:id/proxies: the administration registers it.
export async function registerProxy(ctx: MockContext): Promise<IdResult> {
  const { assembly } = await loadAssembly(ctx, "/asambleas/editar")
  const form = await ctx.request.clone().formData()
  const grantorUserId = String(form.get("grantorUserId") ?? "")
  return register(ctx, assembly, grantorUserId, "ADMIN")
}

// POST /assemblies/:id/proxies/mine: the owner grants it.
export async function grantProxy(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadAssembly(ctx)
  return register(ctx, assembly, context.user.id, "OWNER")
}

// DELETE /assemblies/:id/proxies/mine
export async function revokeProxy(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadAssembly(ctx)
  assertOpen(assembly)
  const mine = proxiesOf(assembly.id).find(
    (p) => p.grantorUserId === context.user.id && isActive(p)
  )
  if (!mine) throw Errors.proxyNotActive()
  mine.status = "REVOKED"
  ctx.status = 200
  return { id: mine.id, message: "Poder revocado." }
}

// PUT /assemblies/:id/proxies/:proxyId/review
export async function reviewProxy(ctx: MockContext): Promise<IdResult> {
  const { context, assembly } = await loadAssembly(ctx, "/asambleas/editar")
  const body = await ctx.body<{ decision?: string; reason?: string | null }>()
  if (body.decision !== "APPROVE" && body.decision !== "REJECT") {
    validate({ decision: "La decisión no es válida" })
  }
  assertOpen(assembly)
  const proxies = proxiesOf(assembly.id)
  const proxy = proxies.find((p) => p.id === ctx.params.proxyId)
  if (!proxy) throw Errors.proxyNotExists()
  if (proxy.status !== "PENDING") {
    throw Errors.proxyNotPending(STATUS_NAMES[proxy.status])
  }
  ctx.status = 200
  const reviewed = () => {
    proxy.reviewedBy = context.user.id
    proxy.reviewedAt = new Date().toISOString()
  }

  if (body.decision === "REJECT") {
    proxy.status = "REJECTED"
    proxy.rejectReason = body.reason?.trim().slice(0, 300) || null
    reviewed()
    return { id: proxy.id, message: "Poder rechazado." }
  }

  const max =
    findCondominiumById(assembly.condominiumId)?.rules.maxProxiesPerPerson ??
    null
  const held = proxies.filter(
    (p) => p.status === "APPROVED" && heldBySame(p, proxy)
  ).length
  if (max !== null && held >= max) throw Errors.proxyLimitReached(max)
  proxy.status = "APPROVED"
  reviewed()
  return { id: proxy.id, message: "Poder aprobado." }
}

// GET /assemblies/:id/proxies/:proxyId/file
export async function downloadProxyFile(ctx: MockContext) {
  const { assembly } = await loadAssembly(ctx, "/asambleas/editar")
  const proxy = proxiesOf(assembly.id).find(
    (p) => p.id === ctx.params.proxyId
  )
  if (!proxy) throw Errors.proxyNotExists()
  if (!proxy.file) throw Errors.proxyNoFile()
  const file = await getFile(proxy.file.key)
  if (!file) throw Errors.proxyNoFile()
  return fileResponse(file.data, file.contentType, proxy.file.name)
}
