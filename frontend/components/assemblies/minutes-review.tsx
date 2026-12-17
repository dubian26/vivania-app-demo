"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import {
  freeAttendees,
  reviewInput,
  reviewStatusText,
  signerRoleLabel,
  signersForm,
  signerState,
  type SignersForm,
} from "@/lib/minutes-review"

import {
  MAX_COMMISSION,
  MAX_OBSERVATIONS,
  MAX_SUMMARY,
  MINUTES_STATUS_LABELS,
  type MinutesReviewModel,
} from "@/models/minutes-model"

import {
  CheckCircle2,
  Download,
  FileSignature,
  FileText,
  Loader2,
  NotebookPen,
  Save,
  Send,
  Upload,
  UsersRound,
  X,
} from "lucide-react"

import { FileUpload } from "@/components/common/file-upload"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useAppContext } from "@/contexts/app-context"
import { useRouteTransition } from "@/contexts/route-transition"
import { useAsync } from "@/hooks/use-async"
import { useUploadedFile } from "@/hooks/use-uploaded-file"
import { saveFile } from "@/lib/save-file"
import { cn } from "@/lib/utils"
import { createAssemblyRepo } from "@/repositories/assembly-repository"
import { useState, type ReactNode } from "react"

interface Props {
  review: MinutesReviewModel
  // Name of the PDF when downloaded.
  fileName: string
}

const BUTTON = "h-11 gap-2 rounded-2xl px-4 text-base [&_svg]:size-5!"

function Panel({
  id,
  title,
  icon,
  children,
}: {
  id: string
  title: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl border border-border",
        "bg-card p-3 sm:p-4"
      )}
    >
      <h2
        id={id}
        className={cn(
          "flex items-center gap-2 text-base font-semibold",
          "[&_svg]:size-4 [&_svg]:text-primary"
        )}
      >
        {icon}
        {title}
      </h2>
      {children}
    </section>
  )
}

function AttendeeSelect({
  id,
  label,
  value,
  options,
  placeholder,
  disabled,
  onChange,
}: {
  id: string
  label: string
  value: string | null
  options: MinutesReviewModel["attendees"]
  placeholder: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  const selected = options.find((option) => option.id === value)
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Select
        value={value ?? ""}
        onValueChange={(next) => next && onChange(next)}
      >
        <SelectTrigger id={id} className="w-full" disabled={disabled}>
          <SelectValue placeholder={placeholder}>
            {selected ? (
              <span className="min-w-0 truncate">{selected.fullName}</span>
            ) : undefined}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.fullName}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function SignersPanel({
  review,
  form,
  editable,
  onChange,
}: {
  review: MinutesReviewModel
  form: SignersForm
  editable: boolean
  onChange: (form: SignersForm) => void
}) {
  const name = (id: string) =>
    review.attendees.find((attendee) => attendee.id === id)?.fullName ?? ""
  const commissionFull = form.commissionIds.length >= MAX_COMMISSION

  return (
    <Panel id="signers-heading" title="Firmantes" icon={<UsersRound />}>
      <div className="grid gap-3 sm:grid-cols-2">
        <AttendeeSelect
          id="minutes-president"
          label="Presidente"
          value={form.presidentId}
          options={freeAttendees(review, form, form.presidentId)}
          placeholder="Elige un asistente"
          disabled={!editable}
          onChange={(presidentId) => onChange({ ...form, presidentId })}
        />
        <AttendeeSelect
          id="minutes-secretary"
          label="Secretario"
          value={form.secretaryId}
          options={freeAttendees(review, form, form.secretaryId)}
          placeholder="Elige un asistente"
          disabled={!editable}
          onChange={(secretaryId) => onChange({ ...form, secretaryId })}
        />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm font-medium">Comisión verificadora</span>
        {form.commissionIds.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {form.commissionIds.map((id) => (
              <li key={id}>
                <Badge variant="secondary" className="h-8 gap-1 pr-1">
                  {name(id)}
                  {editable && (
                    <button
                      type="button"
                      aria-label={`Quitar a ${name(id)} de la comisión`}
                      className="rounded-full p-1 hover:bg-background"
                      onClick={() =>
                        onChange({
                          ...form,
                          commissionIds: form.commissionIds.filter(
                            (other) => other !== id
                          ),
                        })
                      }
                    >
                      <X className="size-3.5" aria-hidden="true" />
                    </button>
                  )}
                </Badge>
              </li>
            ))}
          </ul>
        )}
        {editable && !commissionFull && (
          <AttendeeSelect
            id="minutes-commission"
            label="Agregar a la comisión"
            value={null}
            options={freeAttendees(review, form)}
            placeholder="Elige un asistente"
            disabled={false}
            onChange={(id) =>
              onChange({ ...form, commissionIds: [...form.commissionIds, id] })
            }
          />
        )}
        {!editable && form.commissionIds.length === 0 && (
          <p className="text-sm text-muted-foreground">Sin comisión.</p>
        )}
      </div>
      {review.status !== "DRAFT" && review.signers.length > 0 && (
        <ul className="flex flex-col divide-y divide-border text-sm">
          {review.signers.map((signer) => (
            <li
              key={signer.attendeeId}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <span className="min-w-0">
                <span className="font-medium">{signer.fullName}</span>
                <span className="text-muted-foreground">
                  {" · "}
                  {signerRoleLabel(signer.role)}
                </span>
              </span>
              <span
                className={cn(
                  "flex items-center gap-1",
                  signer.approvedAt ? "text-primary" : "text-muted-foreground"
                )}
              >
                {signer.approvedAt && (
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                )}
                {signerState(signer)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function SignedUploadDialog({
  assemblyId,
  open,
  onOpenChange,
}: {
  assemblyId: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <SignedUploadForm assemblyId={assemblyId} onOpenChange={onOpenChange} />
      )}
    </Dialog>
  )
}

function SignedUploadForm({
  assemblyId,
  onOpenChange,
}: {
  assemblyId: string
  onOpenChange: (open: boolean) => void
}) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const { refresh } = useRouteTransition()
  const upload = useUploadedFile()

  const handleSubmit = async () => {
    if (!upload.key) return
    const repo = createAssemblyRepo()
    const result = await run(repo.signedMinutes(assemblyId, upload.key))
    if (!result) return
    upload.markUsed()
    showMessage(result.message)
    onOpenChange(false)
    refresh()
  }

  return (
    <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Subir acta firmada</DialogTitle>
        <DialogDescription>
          El escaneo del acta firmada en papel la aprueba y se publica a los
          propietarios.
        </DialogDescription>
      </DialogHeader>
      <FileUpload {...upload.bind} maxFiles={1} disabled={loading} />
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onOpenChange(false)}
          disabled={loading}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={loading || upload.uploading || !upload.key}
        >
          {loading && (
            <Loader2 className="animate-spin" data-icon="inline-start" />
          )}
          Aprobar y publicar
        </Button>
      </DialogFooter>
    </DialogContent>
  )
}

// F4-02/F4-03 (D-041): the administration chooses the signers, writes
// the summaries, sends the minutes to review and, when someone signs on
// paper, uploads the signed scan.
export function MinutesReview({ review, fileName }: Props) {
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const { refresh } = useRouteTransition()
  const [form, setForm] = useState(() => signersForm(review))
  const [summaries, setSummaries] = useState(review.summaries)
  const [observations, setObservations] = useState(review.observations ?? "")
  const [uploadOpen, setUploadOpen] = useState(false)
  const [busy, setBusy] = useState<"pdf" | "signed" | null>(null)
  const editable = review.status !== "APPROVED"
  const repo = () => createAssemblyRepo()

  const download = async (kind: "pdf" | "signed") => {
    setBusy(kind)
    const blob = await run(
      kind === "pdf"
        ? repo().downloadMinutes(review.assemblyId)
        : repo().downloadSignedMinutes(review.assemblyId)
    )
    setBusy(null)
    if (!blob) return
    saveFile(blob, kind === "pdf" ? fileName : (review.signedFileName ?? ""))
  }

  const save = async () => {
    const input = reviewInput(form, summaries, observations)
    return run(repo().saveMinutesReview(review.assemblyId, input))
  }

  const handleSave = async () => {
    const result = await save()
    if (!result) return
    showMessage(result.message)
    refresh()
  }

  const handleSubmit = async () => {
    if (!(await save())) return
    const result = await run(repo().submitMinutes(review.assemblyId))
    if (!result) return
    showMessage(result.message)
    refresh()
  }

  const treated = review.items.filter((item) => item.treated)
  const pending = review.items.filter((item) => !item.treated)

  return (
    <div className="flex flex-col gap-4">
      <section
        aria-label="Estado del acta"
        className={cn(
          "flex flex-col gap-3 rounded-xl border border-border bg-card",
          "p-3 sm:p-4"
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={review.status === "APPROVED" ? "default" : "secondary"}
          >
            {MINUTES_STATUS_LABELS[review.status]}
          </Badge>
          <p className="text-sm">{reviewStatusText(review)}</p>
        </div>
        {review.pdfHash && (
          <p className="text-xs break-all text-muted-foreground">
            Huella del PDF: {review.pdfHash.slice(0, 16)}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className={BUTTON}
            onClick={() => download("pdf")}
            disabled={busy !== null}
          >
            {busy === "pdf" ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <FileText aria-hidden="true" />
            )}
            {review.status === "APPROVED" ? "Descargar acta" : "Ver borrador"}
          </Button>
          {review.status === "IN_REVIEW" && (
            <Button
              variant={review.onlineApproval ? "outline" : "default"}
              className={BUTTON}
              onClick={() => setUploadOpen(true)}
            >
              <Upload aria-hidden="true" />
              Subir acta firmada
            </Button>
          )}
          {review.signedFileName && (
            <Button
              variant="outline"
              className={BUTTON}
              onClick={() => download("signed")}
              disabled={busy !== null}
            >
              {busy === "signed" ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Download aria-hidden="true" />
              )}
              Acta firmada
            </Button>
          )}
        </div>
      </section>

      <SignersPanel
        review={review}
        form={form}
        editable={editable}
        onChange={setForm}
      />

      <Panel id="texts-heading" title="Resúmenes" icon={<NotebookPen />}>
        {treated.map((item) => (
          <div key={item.id} className="flex flex-col gap-2">
            <Label htmlFor={`summary-${item.id}`}>
              {item.position}. {item.title}
            </Label>
            <Textarea
              id={`summary-${item.id}`}
              value={summaries[item.id] ?? ""}
              onChange={(e) =>
                setSummaries({ ...summaries, [item.id]: e.target.value })
              }
              placeholder="Qué se trató y qué se decidió"
              maxLength={MAX_SUMMARY}
              disabled={!editable || loading}
            />
          </div>
        ))}
        {pending.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Sin tratar:{" "}
            {pending
              .map((item) => `${item.position}. ${item.title}`)
              .join(" · ")}
          </p>
        )}
        <div className="flex flex-col gap-2">
          <Label htmlFor="minutes-observations">Observaciones</Label>
          <Textarea
            id="minutes-observations"
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
            placeholder="Constancias o aclaraciones generales"
            maxLength={MAX_OBSERVATIONS}
            disabled={!editable || loading}
          />
        </div>
      </Panel>

      {editable && (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant={review.status === "DRAFT" ? "outline" : "default"}
            className={BUTTON}
            onClick={handleSave}
            disabled={loading}
          >
            {loading ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            Guardar
          </Button>
          {review.status === "DRAFT" && (
            <Button
              className={BUTTON}
              onClick={handleSubmit}
              disabled={loading}
            >
              <Send aria-hidden="true" />
              Enviar a revisión
            </Button>
          )}
        </div>
      )}
      {review.status === "APPROVED" && (
        <p
          className={cn(
            "flex items-center gap-2 text-sm text-muted-foreground",
            "[&_svg]:size-4"
          )}
        >
          <FileSignature aria-hidden="true" />
          El acta aprobada ya no cambia.
        </p>
      )}

      <SignedUploadDialog
        assemblyId={review.assemblyId}
        open={uploadOpen}
        onOpenChange={setUploadOpen}
      />
    </div>
  )
}
