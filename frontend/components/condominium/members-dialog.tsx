"use client"

import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  EMPTY_PERSON,
  isNamesRequiredError,
  isValidEmail,
  PersonFields,
  type PersonValue,
} from "@/components/common/person-fields"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import type { CondominiumModel, MemberModel } from "@/models/condominium-model"
import type { RoleModel } from "@/models/role-model"
import { createCondominiumRepo } from "@/repositories/condominium-repository"
import { createRoleRepo } from "@/repositories/role-repository"
import { Loader2, Trash2, UserCheck, UserPlus, UserX } from "lucide-react"
import { useCallback, useEffect, useState, type FormEvent } from "react"
import { cn } from "@/lib/utils"

interface Props {
  open: boolean
  condominium: CondominiumModel
  onOpenChange: (open: boolean) => void
}

export function MembersDialog({ open, condominium, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <MembersPanel condominium={condominium} />}
    </Dialog>
  )
}

// Members of a condominium with their condominium-scoped role (administrator,
// owner, resident). Platform administrators use it to appoint who runs each
// condominium.
function MembersPanel({ condominium }: { condominium: CondominiumModel }) {
  const { showError, showMessage } = useAppContext()
  const { run } = useAsync()
  const [members, setMembers] = useState<MemberModel[] | null>(null)
  const [roles, setRoles] = useState<RoleModel[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)

  const [person, setPerson] = useState<PersonValue>(EMPTY_PERSON)
  const [roleId, setRoleId] = useState("")
  const [askNames, setAskNames] = useState(false)
  const [adding, setAdding] = useState(false)

  // Bumped after every change to reload the list.
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((current) => current + 1), [])

  useEffect(() => {
    let cancelled = false
    const loadMembers = async () => {
      const condominiumRepo = createCondominiumRepo()
      const result = await run(condominiumRepo.listMembers(condominium.id))
      if (!cancelled) setMembers(result ?? [])
    }
    void loadMembers()
    return () => {
      cancelled = true
    }
  }, [condominium.id, run, version])

  useEffect(() => {
    let cancelled = false
    const loadRoles = async () => {
      const roleRepo = createRoleRepo()
      const result = await run(roleRepo.listAll("CONDOMINIUM"))
      if (cancelled || !result) return
      setRoles(result)
      setRoleId((current) => current || result[0]?.id || "")
    }
    void loadRoles()
    return () => {
      cancelled = true
    }
  }, [run])

  const roleName = (id: string) =>
    roles.find((role) => role.id === id)?.name ?? "Selecciona un rol"

  const canAdd =
    isValidEmail(person.email) &&
    roleId !== "" &&
    (!askNames ||
      (person.firstName.trim().length >= 2 &&
        person.lastName.trim().length >= 2))

  const handleAdd = async (event: FormEvent) => {
    event.preventDefault()
    if (!canAdd || adding) return
    setAdding(true)
    try {
      const condominiumRepo = createCondominiumRepo()
      const result = await condominiumRepo.addMember(condominium.id, {
        email: person.email.trim(),
        roleId,
        firstName: askNames ? person.firstName.trim() : undefined,
        lastName: askNames ? person.lastName.trim() : undefined,
      })
      if (!result) return
      showMessage(result.message)
      setPerson(EMPTY_PERSON)
      setAskNames(false)
      reload()
    } catch (error) {
      if (isNamesRequiredError(error)) setAskNames(true)
      else showError(error)
    } finally {
      setAdding(false)
    }
  }

  const handleRoleChange = async (member: MemberModel, newRoleId: string) => {
    if (newRoleId === member.roleId) return
    setBusyId(member.id)
    const condominiumRepo = createCondominiumRepo()
    const result = await run(
      condominiumRepo.updateMember(condominium.id, member.id, {
        roleId: newRoleId,
      })
    )
    setBusyId(null)
    if (!result) return
    showMessage(result.message)
    reload()
  }

  // F0-10: inactive members keep their role and units but cannot enter the
  // condominium (D-011); they can be reactivated at any time.
  const handleToggleActive = async (member: MemberModel) => {
    setBusyId(member.id)
    const condominiumRepo = createCondominiumRepo()
    const result = await run(
      condominiumRepo.updateMember(condominium.id, member.id, {
        active: !member.active,
      })
    )
    setBusyId(null)
    if (!result) return
    showMessage(result.message)
    reload()
  }

  const activeCount = members?.filter((member) => member.active).length ?? 0
  const inactiveCount = (members?.length ?? 0) - activeCount
  // Active members first; the backend already sorts by name.
  const sortedMembers = [...(members ?? [])].sort(compareByActive)

  const handleRemove = async (member: MemberModel) => {
    setBusyId(member.id)
    const condominiumRepo = createCondominiumRepo()
    const result = await run(
      condominiumRepo.removeMember(condominium.id, member.id)
    )
    setBusyId(null)
    if (!result) return
    showMessage(result.message)
    reload()
  }

  return (
    <DialogContent
      className={cn(
        "max-h-[calc(100dvh-2rem)] overflow-y-auto",
        "sm:max-w-2xl"
      )}
    >
      <DialogHeader>
        <DialogTitle>Miembros</DialogTitle>
        <DialogDescription>
          Personas con acceso a {condominium.name} y su rol dentro de la
          copropiedad. Un miembro inactivo conserva su rol y sus unidades, pero
          no puede entrar hasta que lo reactives.
        </DialogDescription>
      </DialogHeader>

      <form
        onSubmit={handleAdd}
        className={cn(
          "grid gap-3 rounded-lg border border-border p-3",
          "sm:grid-cols-2"
        )}
      >
        <PersonFields
          idPrefix="member"
          value={person}
          onChange={(value) => {
            setPerson(value)
            if (value.email !== person.email) setAskNames(false)
          }}
          askNames={askNames}
          disabled={adding}
        />
        <div className="flex flex-col gap-2">
          <Label htmlFor="member-role">Rol en la copropiedad</Label>
          <Select
            value={roleId}
            onValueChange={(value) => value !== null && setRoleId(value)}
          >
            <SelectTrigger
              id="member-role"
              className="w-full"
              disabled={adding}
            >
              <SelectValue placeholder="Selecciona un rol">
                {roleName(roleId)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {roles.map((role) => (
                <SelectItem key={role.id} value={role.id}>
                  {role.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Button type="submit" className="w-full" disabled={!canAdd || adding}>
            {adding ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <UserPlus data-icon="inline-start" />
            )}
            {askNames ? "Invitar y agregar" : "Agregar miembro"}
          </Button>
        </div>
      </form>

      <section aria-label="Miembros actuales" className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">
          Miembros actuales{" "}
          {members && (
            <span className="font-normal text-muted-foreground">
              ({memberCountLabel(activeCount, inactiveCount)})
            </span>
          )}
        </h3>
        {members === null ? (
          <div className="flex flex-col gap-2" aria-busy="true">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : members.length === 0 ? (
          <p
            className={cn(
              "rounded-lg border border-dashed border-border p-4",
              "text-center text-sm text-muted-foreground"
            )}
          >
            Esta copropiedad aún no tiene miembros. Agrega a su administrador.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {sortedMembers.map((member) => (
              <li
                key={member.id}
                className={cn(
                  "flex flex-col gap-2 rounded-lg border",
                  "border-border/70 bg-content p-2.5",
                  "sm:flex-row sm:items-center",
                  !member.active && "border-dashed opacity-80"
                )}
              >
                <div className="min-w-0 flex-1">
                  <p
                    className={cn(
                      "flex items-center gap-2 truncate text-sm",
                      "font-medium"
                    )}
                  >
                    {member.fullName}
                    {!member.active && (
                      <Badge variant="destructive">Inactivo</Badge>
                    )}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {member.email}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <Select
                    value={member.roleId}
                    onValueChange={(value) =>
                      value !== null && handleRoleChange(member, value)
                    }
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-full sm:w-64"
                      disabled={busyId === member.id}
                      aria-label={`Rol de ${member.fullName}`}
                    >
                      <SelectValue>
                        {roles.find((r) => r.id === member.roleId)?.name ??
                          member.roleName}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((role) => (
                        <SelectItem key={role.id} value={role.id}>
                          {role.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={
                      member.active
                        ? `Inactivar a ${member.fullName}`
                        : `Reactivar a ${member.fullName}`
                    }
                    title={member.active ? "Inactivar" : "Reactivar"}
                    disabled={busyId === member.id}
                    onClick={() => handleToggleActive(member)}
                  >
                    {member.active ? (
                      <UserX aria-hidden="true" />
                    ) : (
                      <UserCheck aria-hidden="true" />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive hover:text-destructive"
                    aria-label={`Retirar a ${member.fullName}`}
                    title="Retirar"
                    disabled={busyId === member.id}
                    onClick={() => handleRemove(member)}
                  >
                    {busyId === member.id ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <Trash2 aria-hidden="true" />
                    )}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DialogContent>
  )
}

function compareByActive(a: MemberModel, b: MemberModel) {
  if (a.active === b.active) return 0
  return a.active ? -1 : 1
}

function plural(count: number, singular: string, pluralWord: string) {
  const word = count === 1 ? singular : pluralWord
  return `${count} ${word}`
}

function memberCountLabel(active: number, inactive: number) {
  const activeLabel = plural(active, "activo", "activos")
  if (inactive === 0) return activeLabel

  const inactiveLabel = plural(inactive, "inactivo", "inactivos")
  return `${activeLabel} · ${inactiveLabel}`
}
