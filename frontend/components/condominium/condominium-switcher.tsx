"use client"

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

import { useSwitchCondominium } from "@/hooks/use-switch-condominium"
import { cn } from "@/lib/utils"
import type { AccessibleCondominiumModel } from "@/models/condominium-model"
import { Building2, Check, ChevronsUpDown, Loader2 } from "lucide-react"

interface Props {
  condominiums: AccessibleCondominiumModel[]
  activeId: string | null
}

// Tenant selector shown at the top of the sidebar. Hidden when the user has
// no condominium; highlighted when one must still be chosen.
export function CondominiumSwitcher({ condominiums, activeId }: Props) {
  const { isMobile, setOpenMobile } = useSidebar()
  const { switchTo, switchingTo, switching } = useSwitchCondominium()

  if (condominiums.length === 0) return null

  const active = condominiums.find((item) => item.id === activeId)

  const handleSelect = async (id: string) => {
    if (id === activeId || switching) return
    const changed = await switchTo(id)
    if (changed && isMobile) setOpenMobile(false)
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                tooltip={active?.name ?? "Seleccionar copropiedad"}
                aria-label={
                  active
                    ? `Copropiedad activa: ${active.name}. Cambiar copropiedad`
                    : "Seleccionar copropiedad"
                }
                className={cn(
                  "border border-sidebar-border bg-sidebar-accent/40",
                  "aria-expanded:bg-sidebar-accent",
                  !active && "border-dashed border-primary/60 text-primary"
                )}
              />
            }
          >
            <div
              className={cn(
                "flex aspect-square size-8 shrink-0 items-center",
                "justify-center rounded-lg bg-primary/10 text-primary"
              )}
            >
              {switching ? (
                <Loader2
                  className="size-4 motion-safe:animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <Building2 className="size-4" aria-hidden="true" />
              )}
            </div>
            <div
              className={cn(
                "grid min-w-0 flex-1",
                "text-left text-sm leading-tight"
              )}
            >
              <span className="truncate font-medium">
                {active?.name ?? "Selecciona una copropiedad"}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {active
                  ? `${active.roleName} · ${active.city}`
                  : `${condominiums.length} disponibles`}
              </span>
            </div>
            <ChevronsUpDown className="ml-auto size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className={cn(
              "max-h-[min(24rem,var(--available-height))] min-w-64",
              "rounded-lg"
            )}
            side={isMobile ? "bottom" : "right"}
            align="start"
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Copropiedades
              </DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              {condominiums.map((item) => (
                <DropdownMenuItem
                  key={item.id}
                  className="items-start gap-2 py-2"
                  disabled={switching}
                  onClick={() => handleSelect(item.id)}
                >
                  <div
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center",
                      "rounded-md border border-border"
                    )}
                  >
                    {switchingTo === item.id ? (
                      <Loader2
                        className="size-3.5 motion-safe:animate-spin"
                        aria-hidden="true"
                      />
                    ) : (
                      <Building2 className="size-3.5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate text-sm">{item.name}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {item.roleName} · {item.city}
                    </span>
                  </div>
                  {item.id === activeId && (
                    <Check
                      className="ml-auto size-4 text-primary"
                      aria-label="Activa"
                    />
                  )}
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  )
}
