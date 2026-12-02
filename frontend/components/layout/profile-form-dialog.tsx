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
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import type { UserInfoModel } from "@/models/user-info-model"
import type { UserUpdateProfileRequest } from "@/models/user-model"
import { createUserRepo } from "@/repositories/user-repository"
import { Loader2 } from "lucide-react"
import { useRouteTransition } from "@/contexts/route-transition"
import { useRef, useState, type RefObject, type SubmitEvent } from "react"

interface Props {
  open: boolean
  user: UserInfoModel
  onOpenChange: (open: boolean) => void
}

export function ProfileFormDialog({ open, user, onOpenChange }: Props) {
  const submittingRef = useRef(false)
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submittingRef.current) onOpenChange(nextOpen)
      }}
    >
      {open && (
        <ProfileForm
          user={user}
          onOpenChange={onOpenChange}
          submittingRef={submittingRef}
        />
      )}
    </Dialog>
  )
}

function ProfileForm({
  user,
  onOpenChange,
  submittingRef,
}: Omit<Props, "open"> & { submittingRef: RefObject<boolean> }) {
  const [values, setValues] = useState({
    firstName: user.firstName,
    lastName: user.lastName,
    password: "",
    confirmPassword: "",
  })

  const [submitted, setSubmitted] = useState(false)
  const { run, loading } = useAsync()
  const { showMessage } = useAppContext()
  const { refresh } = useRouteTransition()

  const passwordsMismatch = values.password !== values.confirmPassword
  const request: UserUpdateProfileRequest = {}
  const firstName = values.firstName.trim()
  const lastName = values.lastName.trim()

  if (firstName !== user.firstName) request.firstName = firstName
  if (lastName !== user.lastName) request.lastName = lastName
  if (values.password) request.password = values.password

  const isDirty = Object.keys(request).length > 0
  const update = (name: keyof typeof values, value: string) => {
    setValues((current) => ({ ...current, [name]: value }))
  }

  const handleSubmit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (submittingRef.current) return
    setSubmitted(true)
    if (!isDirty || passwordsMismatch) return
    submittingRef.current = true
    try {
      const result = await run(createUserRepo().updateProfile(request))
      if (!result) return
      showMessage(result.message)
      onOpenChange(false)
      refresh()
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <DialogContent
      className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
      showCloseButton={!loading}
    >
      <DialogHeader>
        <DialogTitle>Mi cuenta</DialogTitle>
        <DialogDescription>
          Actualiza tus datos personales y tu contraseña.
        </DialogDescription>
      </DialogHeader>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-6"
        aria-busy={loading}
      >
        <FieldSet disabled={loading}>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="profile-email">
                Correo electrónico
              </FieldLabel>
              <Input
                id="profile-email"
                type="email"
                value={user.email}
                readOnly
                autoComplete="username"
                aria-describedby="profile-email-help"
              />
              <FieldDescription id="profile-email-help">
                El correo electrónico no se puede modificar.
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-first-name">Nombre</FieldLabel>
              <Input
                id="profile-first-name"
                value={values.firstName}
                onChange={(event) => update("firstName", event.target.value)}
                autoComplete="given-name"
                required
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="profile-last-name">Apellido</FieldLabel>
              <Input
                id="profile-last-name"
                value={values.lastName}
                onChange={(event) => update("lastName", event.target.value)}
                autoComplete="family-name"
                required
              />
            </Field>
          </FieldGroup>
        </FieldSet>
        <FieldSet disabled={loading}>
          <FieldLegend variant="label">Cambiar contraseña</FieldLegend>
          <FieldDescription>
            Deja estos campos vacíos para conservar tu contraseña actual.
          </FieldDescription>
          <FieldGroup className="gap-4">
            <Field>
              <FieldLabel htmlFor="profile-password">
                Nueva contraseña
              </FieldLabel>
              <PasswordInput
                id="profile-password"
                password={values.password}
                disabled={loading}
                onChange={(password) => update("password", password)}
                autoComplete="new-password"
              />
            </Field>
            <Field data-invalid={submitted && passwordsMismatch}>
              <FieldLabel htmlFor="profile-confirm-password">
                Confirmar nueva contraseña
              </FieldLabel>
              <PasswordInput
                id="profile-confirm-password"
                password={values.confirmPassword}
                disabled={loading}
                onChange={(password) => update("confirmPassword", password)}
                autoComplete="new-password"
                aria-invalid={submitted && passwordsMismatch}
                aria-describedby={
                  submitted && passwordsMismatch
                    ? "profile-confirm-password-error"
                    : undefined
                }
              />
              {submitted && passwordsMismatch && (
                <FieldError id="profile-confirm-password-error">
                  Las contraseñas no coinciden.
                </FieldError>
              )}
            </Field>
          </FieldGroup>
        </FieldSet>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={loading || !isDirty}>
            {loading && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            {loading ? "Guardando…" : "Guardar cambios"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
