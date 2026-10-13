"use client"

import type {
  PermissionModel,
  PermissionTreeModel,
} from "@/models/permission-model"

import { createContext, useContext } from "react"

export interface PermissionContextProps {
  permissions: PermissionModel[]
  permissionTree: PermissionTreeModel[]
  checkedIds: Set<string>
  indeterminateIds: Set<string>
  expandedIds: Set<string>
  editMode: boolean

  onPermissionsLoaded: (
    catalog: PermissionModel[],
    assignedIds: string[]
  ) => void
  onPermissionCatalogUpdated: (catalog: PermissionModel[]) => void
  onPermissionChecked: (id: string, checked: boolean) => void
  onPermissionExpansionToggled: (id: string) => void
  onEditModeChanged: (enabled: boolean) => void
}

export const PermissionContext = createContext<PermissionContextProps | null>(
  null
)

export function usePermissionContext() {
  const context = useContext(PermissionContext)
  if (!context) {
    throw new Error(
      "usePermissionContext must be used within PermissionProvider"
    )
  }
  return context
}
