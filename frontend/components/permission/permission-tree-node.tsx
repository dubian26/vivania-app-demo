"use client"

import {
  ChevronDown,
  ChevronRight,
  LayoutGrid,
  MousePointer2,
  Pencil,
  Plus,
  Trash2,
  icons,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"
import type { PermissionTreeModel } from "@/models/permission-model"
import { usePermissionContext } from "./permission-context"

interface Props {
  node: PermissionTreeModel
  disabled: boolean
  readOnly: boolean
  filter: string
  onAddChild: (parent: PermissionTreeModel) => void
  onEdit: (node: PermissionTreeModel) => void
  onDelete: (node: PermissionTreeModel) => void
}

export function matchesPermission(
  node: PermissionTreeModel,
  filter: string
): boolean {
  return (
    node.title.toLocaleLowerCase().includes(filter) ||
    node.path.toLocaleLowerCase().includes(filter) ||
    node.children.some((child) => matchesPermission(child, filter))
  )
}

export function PermissionTreeNode({
  node,
  disabled,
  readOnly,
  filter,
  onAddChild,
  onEdit,
  onDelete,
}: Props) {
  const {
    checkedIds,
    onPermissionChecked,
    indeterminateIds,
    expandedIds,
    onPermissionExpansionToggled,
    editMode,
  } = usePermissionContext()

  const isExpanded = Boolean(filter) || expandedIds.has(node.id)
  const isChecked = checkedIds.has(node.id)

  const Icon =
    node.icon && Object.hasOwn(icons, node.icon)
      ? icons[node.icon as keyof typeof icons]
      : node.type === "MENU"
        ? LayoutGrid
        : MousePointer2

  return (
    <li className="flex flex-col gap-1">
      <div
        className={cn(
          "group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/50",
          isChecked && "bg-primary/5"
        )}
      >
        <div className="flex size-6 shrink-0 items-center justify-center">
          {node.children.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`${isExpanded ? "Contraer" : "Expandir"} ${node.title}`}
              aria-expanded={isExpanded}
              onClick={() => onPermissionExpansionToggled(node.id)}
              disabled={Boolean(filter)}
            >
              {isExpanded ? <ChevronDown /> : <ChevronRight />}
            </Button>
          )}
        </div>
        {!editMode && (
          <Checkbox
            checked={isChecked}
            indeterminate={indeterminateIds.has(node.id)}
            onCheckedChange={(checked) => onPermissionChecked(node.id, checked)}
            disabled={disabled || readOnly}
            aria-label={`Asignar ${node.title}`}
          />
        )}
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-sm" title={node.path}>
          {node.title}
        </span>
        <Badge variant="outline">
          {node.type === "MENU" ? "Menú" : "Acción"}
        </Badge>
        {!node.active && <Badge variant="secondary">Inactivo</Badge>}
        {editMode && (
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Agregar hijo a ${node.title}`}
              disabled={disabled}
              onClick={() => onAddChild(node)}
            >
              <Plus />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Editar ${node.title}`}
              disabled={disabled}
              onClick={() => onEdit(node)}
            >
              <Pencil />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={`Eliminar ${node.title}`}
              disabled={disabled}
              onClick={() => onDelete(node)}
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </div>
      {node.children.length > 0 && isExpanded && (
        <ul className="ml-6 flex flex-col gap-1 border-l border-border pl-2">
          {node.children
            .filter((child) => matchesPermission(child, filter))
            .map((child) => (
              <PermissionTreeNode
                key={child.id}
                node={child}
                disabled={disabled}
                readOnly={readOnly}
                filter={filter}
                onAddChild={onAddChild}
                onEdit={onEdit}
                onDelete={onDelete}
              />
            ))}
        </ul>
      )}
    </li>
  )
}
