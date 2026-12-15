import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar"

import { AuthPermissionsSync } from "@/components/common/auth-permissions-sync"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { RouteTransitionProvider } from "@/contexts/route-transition"
import { Breadcrumbs } from "@/components/layout/breadcrumbs"
import { Separator } from "@/components/ui/separator"
import { CustomError } from "@/lib/custom-error"
import { buildPermissionTree } from "@/lib/permission-tree"
import { cn } from "@/lib/utils"
import { UserInfoModel } from "@/models/user-info-model"
import { createPermissionRepo } from "@/repositories/permission-repository"
import { createUserRepo } from "@/repositories/user-repository"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { type ReactNode } from "react"

interface Props {
  children: ReactNode
}

export default async function ProtectedLayout({ children }: Props) {
  let userInfo: UserInfoModel | undefined = undefined
  const cookieStore = await cookies()
  const userRepository = createUserRepo({ cookie: cookieStore.toString() })

  try {
    userInfo = await userRepository.refreshToken()
  } catch (error) {
    // Only a rejected refresh token (401) ends the session. A storage or
    // network failure is shown as an error, so a retry keeps the session.
    if (!isSessionExpired(error)) throw error
  }
  if (!userInfo) redirect("/login")

  // Reuse the cookie refreshed above so protected calls do not refresh again.
  // Effective permissions = platform role + role in the active condominium.
  const permRepository = createPermissionRepo({ cookie: userRepository.cookie })
  const [permissions, condominiums] = await Promise.all([
    permRepository.listMine(),
    userRepository.listMyCondominiums(),
  ])

  // The token may still name a condominium whose membership was revoked:
  // only treat it as active when it is in the accessible list.
  const activeCondominiumId = condominiums.some(
    (c) => c.id === userInfo.condominiumId
  )
    ? (userInfo.condominiumId ?? null)
    : null

  const menuItems = buildPermissionTree(
    permissions.filter((per) => per.type === "MENU" && per.active)
  )

  return (
    <RouteTransitionProvider>
      <SidebarProvider>
        <AuthPermissionsSync permissions={permissions} />
        <AppSidebar
          userInfo={userInfo}
          menuItems={menuItems}
          condominiums={condominiums}
          activeCondominiumId={activeCondominiumId}
        />
        <SidebarInset className="overflow-hidden">
          <header
            className={cn(
              "flex h-14 shrink-0 items-center gap-2 border-b",
              "border-dashed border-border/70 bg-background"
            )}
          >
            <div className="flex items-center gap-2 px-4">
              <SidebarTrigger className="-ml-1" />
              <Separator
                orientation="vertical"
                className="mr-2 data-vertical:h-4 data-vertical:self-auto"
              />
              <Breadcrumbs items={permissions} />
            </div>
          </header>
          <main className="flex flex-1 flex-col gap-4 bg-content p-3 md:p-5">
            {children}
          </main>
        </SidebarInset>
      </SidebarProvider>
    </RouteTransitionProvider>
  )
}

const isSessionExpired = (error: unknown) =>
  error instanceof CustomError && error.errorModel.type === "token_expired"
