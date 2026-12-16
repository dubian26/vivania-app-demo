"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar"

import {
  BadgeCheckIcon,
  BellIcon,
  ChevronsUpDownIcon,
  LogOutIcon,
  MoonIcon,
  PaletteIcon,
  SmartphoneIcon,
  SunIcon,
} from "lucide-react"

import { AppearanceDialog } from "@/components/appearance/appearance-dialog"
import { ProfileFormDialog } from "@/components/layout/profile-form-dialog"
import { InstallAppDialog } from "@/components/pwa/install-app-dialog"
import { useAsync } from "@/hooks/use-async"
import { useInstallApp } from "@/hooks/use-install-app"
import { UserInfoModel } from "@/models/user-info-model"
import { createUserRepo } from "@/repositories/user-repository"
import { useTheme } from "next-themes"
import { useState } from "react"

const userRepository = createUserRepo()

interface Props {
  user: UserInfoModel
}

export function NavUser({ user }: Props) {
  const [profileOpen, setProfileOpen] = useState(false)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const { isMobile } = useSidebar()
  const { run, loading } = useAsync()
  const { resolvedTheme, setTheme } = useTheme()
  const installApp = useInstallApp()
  const isDark = resolvedTheme === "dark"
  const fullName = `${user.firstName} ${user.lastName}`
  const avatarIniciales = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`

  const handleToggleTheme = () => {
    setTheme(isDark ? "light" : "dark")
  }

  const handleLogout = async () => {
    const loggedOut = await run(userRepository.logout().then(() => true))
    if (loggedOut) window.location.replace("/login")
  }

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  className="aria-expanded:bg-muted"
                />
              }
            >
              <Avatar>
                <AvatarImage src={avatarIniciales} alt={fullName} />
                <AvatarFallback>{avatarIniciales}</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{fullName}</span>
                <span className="truncate text-xs">{user.email}</span>
              </div>
              <ChevronsUpDownIcon className="ml-auto size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="min-w-56 rounded-lg"
              side={isMobile ? "bottom" : "right"}
              align="end"
              sideOffset={4}
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel className="p-0 font-normal">
                  <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                    <Avatar>
                      <AvatarImage src={avatarIniciales} alt={fullName} />
                      <AvatarFallback>{avatarIniciales}</AvatarFallback>
                    </Avatar>
                    <div className="grid flex-1 text-left text-sm leading-tight">
                      <span className="truncate font-medium">{fullName}</span>
                      <span className="truncate text-xs">{user.email}</span>
                    </div>
                  </div>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setProfileOpen(true)}>
                  <BadgeCheckIcon />
                  Mi cuenta
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <BellIcon />
                  Notifications
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              {installApp.canInstall && (
                <DropdownMenuItem onClick={installApp.install}>
                  <SmartphoneIcon />
                  Instalar aplicación
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => setAppearanceOpen(true)}>
                <PaletteIcon />
                Apariencia
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleToggleTheme}>
                {isDark ? <SunIcon /> : <MoonIcon />}
                {isDark ? "Modo claro" : "Modo oscuro"}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                disabled={loading}
                onClick={handleLogout}
              >
                <LogOutIcon />
                Cerrar sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
      <ProfileFormDialog
        open={profileOpen}
        user={user}
        onOpenChange={setProfileOpen}
      />
      <AppearanceDialog
        open={appearanceOpen}
        onOpenChange={setAppearanceOpen}
      />
      <InstallAppDialog
        open={installApp.helpOpen}
        mode={installApp.mode}
        onOpenChange={installApp.setHelpOpen}
      />
    </>
  )
}
