"use client"

import type {
  PermissionModel,
  PermissionTreeModel,
} from "@/models/permission-model"

import {
  PermissionContext,
  type PermissionContextProps,
} from "./permission-context"

import { buildPermissionTree } from "@/lib/permission-tree"
import { useCallback, useMemo, useState, type ReactNode } from "react"

interface Props {
  children: ReactNode
}

export function PermissionProvider({ children }: Props) {
  const [permissions, setPermissions] = useState<PermissionModel[]>([])
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set())
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())
  const [editMode, setEditMode] = useState(false)

  // Derived tree data.
  const permissionTree = useMemo(
    () => buildPermissionTree(permissions),
    [permissions]
  )
  const nodesById = useMemo(() => {
    const index = new Map<string, PermissionTreeModel>()
    const indexBranch = (branch: PermissionTreeModel[]) => {
      for (const node of branch) {
        index.set(node.id, node)
        indexBranch(node.children)
      }
    }
    indexBranch(permissionTree)
    return index
  }, [permissionTree])

  const indeterminateIds = useMemo(() => {
    const partiallyCheckedIds = new Set<string>()
    const getSelectionState = (
      node: PermissionTreeModel
    ): { hasSelection: boolean; fullyChecked: boolean } => {
      const childStates = node.children.map(getSelectionState)
      const isChecked = checkedIds.has(node.id)
      const hasSelection =
        isChecked || childStates.some((state) => state.hasSelection)
      const fullyChecked =
        isChecked && childStates.every((state) => state.fullyChecked)

      if (node.children.length > 0 && hasSelection && !fullyChecked) {
        partiallyCheckedIds.add(node.id)
      }

      return { hasSelection, fullyChecked }
    }

    permissionTree.forEach(getSelectionState)
    return partiallyCheckedIds
  }, [permissionTree, checkedIds])

  // Events exposed to consumers; state setters remain private.
  const onPermissionsLoaded = useCallback(
    (catalog: PermissionModel[], assignedIds: string[]) => {
      setPermissions(catalog)
      setCheckedIds(new Set(assignedIds))
    },
    []
  )

  const onPermissionCatalogUpdated = useCallback(
    (catalog: PermissionModel[]) => {
      const validIds = new Set(catalog.map((permission) => permission.id))
      setPermissions(catalog)
      // Preserve unsaved selections, excluding permissions removed from the catalog.
      setCheckedIds(
        (previous) => new Set([...previous].filter((id) => validIds.has(id)))
      )
    },
    []
  )

  const onPermissionExpansionToggled = useCallback((id: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  const onPermissionChecked = useCallback(
    (id: string, checked: boolean) => {
      const node = nodesById.get(id)
      if (!node) return
      setCheckedIds((previous) => {
        const nextCheckedIds = new Set(previous)
        const updateBranchSelection = (current: PermissionTreeModel) => {
          if (checked) nextCheckedIds.add(current.id)
          else nextCheckedIds.delete(current.id)
          current.children.forEach(updateBranchSelection)
        }
        updateBranchSelection(node)

        // An ancestor is checked only when all its direct children are checked.
        let parent = node.parentId ? nodesById.get(node.parentId) : undefined
        while (parent) {
          const allChildrenChecked = parent.children.every((child) =>
            nextCheckedIds.has(child.id)
          )
          if (allChildrenChecked) nextCheckedIds.add(parent.id)
          else nextCheckedIds.delete(parent.id)
          parent = parent.parentId ? nodesById.get(parent.parentId) : undefined
        }
        return nextCheckedIds
      })
    },
    [nodesById]
  )

  const onEditModeChanged = useCallback((enabled: boolean) => {
    setEditMode(enabled)
  }, [])

  const context = useMemo<PermissionContextProps>(
    () => ({
      permissions,
      permissionTree,
      checkedIds,
      indeterminateIds,
      expandedIds,
      editMode,
      onPermissionsLoaded,
      onPermissionCatalogUpdated,
      onPermissionChecked,
      onPermissionExpansionToggled,
      onEditModeChanged,
    }),
    [
      permissions,
      permissionTree,
      checkedIds,
      indeterminateIds,
      expandedIds,
      editMode,
      onPermissionsLoaded,
      onPermissionCatalogUpdated,
      onPermissionChecked,
      onPermissionExpansionToggled,
      onEditModeChanged,
    ]
  )

  return (
    <PermissionContext.Provider value={context}>
      {children}
    </PermissionContext.Provider>
  )
}
