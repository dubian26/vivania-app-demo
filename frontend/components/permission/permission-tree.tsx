"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { useAuth } from "@/hooks/use-auth"
import type { PermissionTreeModel } from "@/models/permission-model"
import { Loader2, Plus, Save, Settings2 } from "lucide-react"
import { useState } from "react"
import { usePermissionContext } from "./permission-context"
import { matchesPermission, PermissionTreeNode } from "./permission-tree-node"

interface Props {
  loading: boolean
  ready: boolean
  onRetry: () => void
  onAddRoot: () => void
  onAddChild: (parent: PermissionTreeModel) => void
  onEdit: (node: PermissionTreeModel) => void
  onDelete: (node: PermissionTreeModel) => void
  onSave: () => void
}

export function PermissionTree({
  loading,
  ready,
  onRetry,
  onAddRoot,
  onAddChild,
  onEdit,
  onDelete,
  onSave,
}: Props) {
  const {
    permissionTree,
    checkedIds,
    editMode,
    onEditModeChanged
  } = usePermissionContext()

  const { authorizedTo } = useAuth()
  const canSave = authorizedTo("/roles/permisos/guardar")
  const canEditTree = authorizedTo("/roles/permisos/editar-arbol")
  const [search, setSearch] = useState("")
  const filter = search.trim().toLocaleLowerCase()
  const visibleNodes = permissionTree.filter((node) =>
    matchesPermission(node, filter)
  )

  if (!ready) {
    return (
      <div
        className="flex flex-1 flex-col items-center justify-center gap-4 text-muted-foreground"
        role="status"
      >
        {loading ? (
          <>
            <Loader2 className="size-8 animate-spin" />
            <p>Cargando permisos…</p>
          </>
        ) : (
          <>
            <p>No se pudieron cargar los permisos.</p>
            <Button variant="outline" onClick={onRetry}>
              Reintentar
            </Button>
          </>
        )}
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4" aria-busy={loading}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          aria-label="Filtrar permisos"
          placeholder="Filtrar por título o ruta…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="flex-1"
        />
        <div className="flex flex-wrap gap-2">
          {canEditTree &&
            (editMode ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={onAddRoot}
                >
                  <Plus data-icon="inline-start" />
                  Nueva raíz
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() => onEditModeChanged(false)}
                >
                  Finalizar edición
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={() => onEditModeChanged(true)}
              >
                <Settings2 data-icon="inline-start" />
                Editar árbol
              </Button>
            ))}
          {!editMode && canSave && (
            <Button type="button" size="sm" disabled={loading} onClick={onSave}>
              {loading ? (
                <Loader2 className="animate-spin" data-icon="inline-start" />
              ) : (
                <Save data-icon="inline-start" />
              )}
              Guardar
            </Button>
          )}
        </div>
      </div>
      <Separator />
      <div className="min-h-0 flex-1 overflow-auto">
        {visibleNodes.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">
            {filter
              ? "No hay permisos que coincidan con la búsqueda."
              : "No hay permisos configurados."}
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {visibleNodes.map((node) => (
              <PermissionTreeNode
                key={node.id}
                node={node}
                filter={filter}
                disabled={loading}
                readOnly={!canSave}
                onAddChild={onAddChild}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
          </ul>
        )}
      </div>
      <Separator />
      <p className="text-xs text-muted-foreground">
        {checkedIds.size} permisos seleccionados. Los cambios se aplicarán al
        rol seleccionado al guardar.
      </p>
    </div>
  )
}
