"use client"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { Label } from "@/components/ui/label"
import { CustomError } from "@/lib/custom-error"
import { useEffect, useRef } from "react"

export interface PersonValue {
  email: string
  firstName: string
  lastName: string
}

export const EMPTY_PERSON: PersonValue = {
  email: "",
  firstName: "",
  lastName: "",
}

/** The backend asks for names when the email does not belong to a user yet. */
export const isNamesRequiredError = (error: unknown) =>
  error instanceof CustomError &&
  error.errorModel.code === "User.NamesRequiredToInvite"

export const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

interface Props {
  idPrefix: string
  value: PersonValue
  onChange: (value: PersonValue) => void
  // Shown after the backend reports that the email is not registered.
  askNames: boolean
  disabled?: boolean
}

// Email of the person to link plus the names needed to invite a new user.
export function PersonFields({
  idPrefix,
  value,
  onChange,
  askNames,
  disabled,
}: Props) {
  const firstNameRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (askNames) firstNameRef.current?.focus()
  }, [askNames])

  const set = (key: keyof PersonValue) => (text: string) =>
    onChange({ ...value, [key]: text })

  return (
    <>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-email`}>Correo electrónico</Label>
        <Input
          id={`${idPrefix}-email`}
          type="email"
          value={value.email}
          onChange={(e) => set("email")(e.target.value)}
          placeholder="persona@correo.com"
          autoComplete="off"
          disabled={disabled}
          required
        />
      </div>
      {askNames && (
        <>
          <p
            className={cn(
              "rounded-lg border border-primary/30 bg-primary/5 p-3",
              "text-sm text-muted-foreground",
              "sm:col-span-2"
            )}
            role="status"
          >
            Este correo aún no está registrado. Completa nombre y apellido para
            crear la cuenta; recibirá un correo para activarla.
          </p>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-first-name`}>Nombre</Label>
            <Input
              ref={firstNameRef}
              id={`${idPrefix}-first-name`}
              value={value.firstName}
              onChange={(e) => set("firstName")(e.target.value)}
              autoComplete="off"
              maxLength={50}
              disabled={disabled}
              required
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${idPrefix}-last-name`}>Apellido</Label>
            <Input
              id={`${idPrefix}-last-name`}
              value={value.lastName}
              onChange={(e) => set("lastName")(e.target.value)}
              autoComplete="off"
              maxLength={50}
              disabled={disabled}
              required
            />
          </div>
        </>
      )}
    </>
  )
}
