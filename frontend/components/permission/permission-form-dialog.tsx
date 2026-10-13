"use client"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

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
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type {
  PermissionCreateModel,
  PermissionTreeModel,
  PermissionType,
} from "@/models/permission-model"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAppContext } from "@/contexts/app-context"
import { useAsync } from "@/hooks/use-async"
import { useAuth } from "@/hooks/use-auth"
import type { RoleModel } from "@/models/role-model"
import { createPermissionRepo } from "@/repositories/permission-repository"
import { Loader2 } from "lucide-react"
import { usePermissionContext } from "./permission-context"
import { PermissionProvider } from "./permission-provider"
import { PermissionTree } from "./permission-tree"

interface Props {
  open: boolean
  role: RoleModel
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}

export function PermissionFormDialog({
  open,
  role,
  onOpenChange,
  onSaved,
}: Props) {
  const hasSavedChanges = useRef(false)

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen)
    if (!nextOpen && hasSavedChanges.current) {
      hasSavedChanges.current = false
      onSaved()
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {open && (
        <PermissionProvider key={role.id}>
          <PermissionForm
            role={role}
            onSaved={() => {
              // Refreshing the page now would remount the roles table and close
              // both dialogs. The tree refreshes locally; defer the page refresh.
              hasSavedChanges.current = true
            }}
          />
        </PermissionProvider>
      )}
    </Dialog>
  )
}

function PermissionForm({ role, onSaved }: Pick<Props, "role" | "onSaved">) {
  const { showError, showMessage } = useAppContext()
  const { authorizedTo } = useAuth()
  const { run, loading } = useAsync(true)

  const {
    permissions,
    checkedIds,
    onPermissionsLoaded,
    onPermissionCatalogUpdated,
  } = usePermissionContext()

  const [ready, setReady] = useState(false)

  const [editor, setEditor] = useState<{
    node: PermissionTreeModel | null
    parentId: string | null
  } | null>(null)

  const [nodeToDelete, setNodeToDelete] = useState<PermissionTreeModel | null>(null)

  const load = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      const repo = createPermissionRepo()
      const result = await run(
        Promise.all([repo.listAll(), repo.listByRole(role.id)])
      )
      if (!result || !isCurrent()) return
      const [catalog, assigned] = result
      onPermissionsLoaded(
        catalog,
        assigned.map((permission) => permission.id)
      )
      setReady(true)
    },
    [role.id, run, onPermissionsLoaded]
  )

  useEffect(() => {
    let active = true
    // Defer loading so Strict Mode's discarded mount does not issue requests.
    void Promise.resolve().then(() => {
      if (active) return load(() => active)
    })
    return () => {
      active = false
    }
  }, [load])

  // Keep unsaved role selections when the catalog changes.
  const refreshCatalog = async () => {
    const catalog = await run(createPermissionRepo().listAll())
    if (!catalog) return
    onPermissionCatalogUpdated(catalog)
    onSaved()
  }

  const saveRolePermissions = async () => {
    if (loading || !ready || !authorizedTo("/roles/permisos/guardar")) return
    const result = await run(
      createPermissionRepo().saveRolePermissions({
        roleId: role.id,
        permissionIds: [...checkedIds],
      })
    )
    if (!result) return
    showMessage(result.message)
    await load()
    onSaved()
  }

  const deletePermission = async () => {
    if (
      !nodeToDelete ||
      loading ||
      !authorizedTo("/roles/permisos/editar-arbol")
    )
      return
    const result = await run(createPermissionRepo().delete(nodeToDelete.id))
    if (!result) return
    showMessage(result.message)
    setNodeToDelete(null)
    await refreshCatalog()
  }

  const canEditTree = authorizedTo("/roles/permisos/editar-arbol")

  return (
    <DialogContent className="flex h-[85dvh] flex-col overflow-hidden sm:max-w-5xl">
      <DialogHeader>
        <DialogTitle>Gestionar permisos · {role.name}</DialogTitle>
        <DialogDescription>
          Asigna o revoca permisos para este rol y administra la estructura del
          árbol.
        </DialogDescription>
      </DialogHeader>
      <PermissionTree
        loading={loading}
        ready={ready}
        onRetry={() => {
          void load()
        }}
        onSave={() => {
          void saveRolePermissions()
        }}
        onAddRoot={() => {
          if (canEditTree) setEditor({ node: null, parentId: null })
        }}
        onAddChild={(parent) => {
          if (canEditTree) setEditor({ node: null, parentId: parent.id })
        }}
        onEdit={(node) => {
          if (canEditTree) setEditor({ node, parentId: node.parentId })
        }}
        onDelete={(node) => {
          if (!canEditTree) return
          if (node.children.length) {
            showError(
              "No se puede eliminar un permiso que tiene hijos. Elimina primero los hijos."
            )
            return
          }
          setNodeToDelete(node)
        }}
      />
      <Dialog
        open={editor !== null}
        onOpenChange={(open) => {
          if (!open) setEditor(null)
        }}
      >
        {editor && (
          <PermissionEditor
            node={editor.node}
            parentPath={
              permissions.find(
                (permission) => permission.id === editor.parentId
              )?.path ?? ""
            }
            parentId={editor.parentId}
            onClose={() => setEditor(null)}
            onSaved={refreshCatalog}
          />
        )}
      </Dialog>
      <AlertDialog
        open={nodeToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !loading) setNodeToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar permiso</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Seguro que deseas eliminar el permiso {nodeToDelete?.title}? Esta
              acción es permanente y no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>Cancelar</AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={loading}
              onClick={deletePermission}
            >
              {loading && (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              )}
              Eliminar
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DialogContent>
  )
}

interface EditorProps {
  node: PermissionTreeModel | null
  parentPath: string
  parentId: string | null
  onClose: () => void
  onSaved: () => Promise<void>
}

const permissionTypes = [
  { label: "Menú", value: "MENU" },
  { label: "Acción", value: "ACTION" },
]

function PermissionEditor({
  node,
  parentPath,
  parentId,
  onClose,
  onSaved,
}: EditorProps) {
  const { run, loading } = useAsync()
  const { showError, showMessage } = useAppContext()
  const { authorizedTo } = useAuth()
  const prefix = parentPath ? `${parentPath}/` : "/"
  const [title, setTitle] = useState(node?.title ?? "")
  const [suffix, setSuffix] = useState(
    node?.path.startsWith(prefix)
      ? node.path.slice(prefix.length)
      : (node?.path ?? "")
  )
  const [type, setType] = useState<PermissionType>(
    node?.type ?? (parentId ? "ACTION" : "MENU")
  )
  const [icon, setIcon] = useState(node?.icon ?? "")
  const [order, setOrder] = useState(String(node?.order ?? 0))
  const hasChildren = Boolean(node?.children.length)

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (loading || !authorizedTo("/roles/permisos/editar-arbol")) return
    const path = `${prefix}${suffix}`
    if (!title.trim() || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(suffix)) {
      showError(
        "El título es obligatorio y la ruta debe contener letras minúsculas, números y guiones entre palabras."
      )
      return
    }
    if (order.trim() === "" || !Number.isSafeInteger(Number(order))) {
      showError("El orden debe ser un número entero.")
      return
    }
    if (hasChildren && path !== node?.path) {
      showError("No se puede cambiar la ruta de un permiso que tiene hijos.")
      return
    }
    const payload: PermissionCreateModel = {
      title: title.trim(),
      path,
      type,
      icon: icon.trim() || null,
      order: Number(order),
      active: node?.active ?? true,
      parentId,
    }
    const repo = createPermissionRepo()
    const result = await run(
      node ? repo.update({ ...payload, id: node.id }) : repo.create(payload)
    )
    if (!result) return
    showMessage(`Permiso ${node ? "actualizado" : "creado"}`)
    onClose()
    await onSaved()
  }

  return (
    <DialogContent className="max-h-[85dvh] overflow-auto">
      <DialogHeader>
        <DialogTitle>{node ? "Editar permiso" : "Nuevo permiso"}</DialogTitle>
        <DialogDescription>
          {hasChildren
            ? "La ruta no se puede modificar porque este permiso tiene hijos."
            : "Configura los detalles del permiso."}
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="permission-title">Título</Label>
          <Input
            id="permission-title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            disabled={loading}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="permission-path">Ruta</Label>
          <p
            id="permission-path-prefix"
            className="text-xs break-all text-muted-foreground"
          >
            Prefijo: {prefix}
          </p>
          <Input
            id="permission-path"
            aria-describedby="permission-path-prefix"
            value={suffix}
            onChange={(event) => setSuffix(event.target.value)}
            placeholder="ej: editar-arbol"
            required
            disabled={loading || hasChildren}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="permission-type">Tipo</Label>
          <Select
            items={permissionTypes}
            value={type}
            onValueChange={(value) => {
              if (value === "MENU" || value === "ACTION") setType(value)
            }}
            disabled={loading}
          >
            <SelectTrigger id="permission-type" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {permissionTypes.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="permission-icon">Icono</Label>
          <Input
            id="permission-icon"
            placeholder="Nombre de icono Lucide"
            value={icon}
            onChange={(event) => setIcon(event.target.value)}
            disabled={loading}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="permission-order">Orden</Label>
          <Input
            id="permission-order"
            type="number"
            step="1"
            value={order}
            onChange={(event) => setOrder(event.target.value)}
            required
            disabled={loading}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={onClose}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={loading}>
            {loading && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            Guardar
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
