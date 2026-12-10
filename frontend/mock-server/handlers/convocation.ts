import type {
  NoticeModel,
  NoticesModel,
  RollModel,
  RollOwnerModel,
  RollUnitModel,
} from "@/models/convocation-model"
import type { IdResult } from "@/models/id-result"
import { authorize, requireCondominiumId, requireContext } from "../access"
import { Errors } from "../errors"
import type { MockContext } from "../http"
import type { MockAssembly } from "../seed"
import { db, findUserById } from "../store"

// Mirrors backend convene-assembly.handler.ts, get-roll, get-notices and
// resend-notices (F2-06, F2-09, D-025). Demo mode sends no e-mail: each
// notice is recorded as sent with a demo message id.

const DAY_MS = 24 * 60 * 60 * 1000
const COLOMBIA_OFFSET_MS = 5 * 60 * 60 * 1000

const colombiaDay = (instant: Date) => {
  const local = new Date(instant.getTime() - COLOMBIA_OFFSET_MS)
  return Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate()
  )
}

export const noticeDaysUntil = (scheduledAt: Date, now: Date) =>
  Math.round((colombiaDay(scheduledAt) - colombiaDay(now)) / DAY_MS)

export const lastDayToConvene = (scheduledAt: Date, days: number) =>
  new Date(colombiaDay(scheduledAt) - days * DAY_MS)
    .toISOString()
    .slice(0, 10)

const today = () => new Date().toISOString().slice(0, 10)

/** Active units and their current owners, by tower and number. */
export function buildRoll(assembly: MockAssembly): RollUnitModel[] {
  const store = db()
  const day = today()
  const units = store.units
    .filter((u) => u.condominiumId === assembly.condominiumId && u.active)
    .sort(
      (a, b) =>
        a.tower.localeCompare(b.tower) ||
        a.number.localeCompare(b.number, "es", { numeric: true })
    )
  return units.map((unit) => {
    const owners = store.unitResidents
      .filter(
        (r) =>
          r.unitId === unit.id &&
          r.relation === "OWNER" &&
          (!r.endDate || r.endDate.slice(0, 10) >= day)
      )
      .flatMap((r): RollOwnerModel[] => {
        const user = findUserById(r.userId)
        if (!user) return []
        const fullName = `${user.firstName} ${user.lastName}`
        return [{ userId: user.id, fullName, email: user.email }]
      })
    return {
      id: crypto.randomUUID(),
      assemblyId: assembly.id,
      unitId: unit.id,
      type: unit.type,
      tower: unit.tower,
      number: unit.number,
      coefficient: unit.coefficient,
      owners,
    }
  })
}

export function recipientsOf(units: RollUnitModel[]) {
  const byUser = new Map<string, RollOwnerModel>()
  for (const unit of units) {
    for (const owner of unit.owners) {
      if (!byUser.has(owner.userId)) byUser.set(owner.userId, owner)
    }
  }
  return [...byUser.values()]
}

/** Demo delivery: always accepted, with a demo message id. */
export function sendNotices(
  assemblyId: string,
  recipients: RollOwnerModel[]
): NoticeModel[] {
  const store = db()
  const sentAt = new Date().toISOString()
  return recipients.map((owner) => {
    const previous = store.notices.find(
      (n) => n.assemblyId === assemblyId && n.userId === owner.userId
    )
    const notice: NoticeModel = {
      id: previous?.id ?? crypto.randomUUID(),
      assemblyId,
      ...owner,
      status: "SENT",
      messageId: `demo-${crypto.randomUUID()}`,
      error: null,
      attempts: (previous?.attempts ?? 0) + 1,
      sentAt,
    }
    if (previous) Object.assign(previous, notice)
    else store.notices.push(notice)
    return notice
  })
}

async function loadAssembly(ctx: MockContext, path: string) {
  const context = await requireContext(ctx)
  const condominiumId = requireCondominiumId(context)
  authorize(context, path)
  const assembly = db().assemblies.find(
    (a) => a.id === ctx.params.id && a.condominiumId === condominiumId
  )
  if (!assembly) throw Errors.assemblyNotExists()
  return assembly
}

const roundCoefficient = (value: number) => Math.round(value * 1e6) / 1e6

// ---------------------------------------------------------------------------
// Endpoints

// GET /assemblies/:id/roll
export async function roll(ctx: MockContext): Promise<RollModel> {
  const assembly = await loadAssembly(ctx, "/asambleas/acceso")
  const units = db().rollUnits.filter((u) => u.assemblyId === assembly.id)
  const total = units.reduce((sum, u) => sum + u.coefficient, 0)
  return {
    assemblyId: assembly.id,
    frozenAt: assembly.status === "DRAFT" ? null : assembly.convenedAt,
    totalCoefficient: roundCoefficient(total),
    totalUnits: units.length,
    unitsWithoutOwner: units.filter((u) => u.owners.length === 0).length,
    units,
  }
}

// GET /assemblies/:id/notices: shows e-mails, needs the convene permission.
export async function notices(ctx: MockContext): Promise<NoticesModel> {
  const assembly = await loadAssembly(ctx, "/asambleas/convocar")
  const list = db()
    .notices.filter((n) => n.assemblyId === assembly.id)
    .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"))
  return {
    assemblyId: assembly.id,
    sent: list.filter((n) => n.status === "SENT").length,
    failed: list.filter((n) => n.status === "FAILED").length,
    notices: list,
  }
}

// POST /assemblies/:id/notices/resend
export async function resend(ctx: MockContext): Promise<IdResult> {
  const assembly = await loadAssembly(ctx, "/asambleas/convocar")
  const failed = db().notices.filter(
    (n) => n.assemblyId === assembly.id && n.status === "FAILED"
  )
  if (failed.length === 0) throw Errors.noFailedNotices()

  const resent = sendNotices(
    assembly.id,
    failed.map(({ userId, fullName, email }) => ({ userId, fullName, email }))
  )
  ctx.status = 200
  const sent = resent.filter((n) => n.status === "SENT").length
  return {
    id: assembly.id,
    message: `Convocatoria reenviada a ${sent} de ${failed.length} ` +
      "propietarios.",
  }
}
