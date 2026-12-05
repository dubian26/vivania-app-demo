import { Title } from "@/components/common/title"
import { PendingMembershipCard } from "@/components/condominium/pending-membership-card"
import { SelectCondominiumCard } from "@/components/condominium/select-condominium-card"
import { Card } from "@/components/ui/card"
import { createUserRepo } from "@/repositories/user-repository"
import { Building2 } from "lucide-react"
import { cookies } from "next/headers"

export default async function DashboardPage() {
  const cookieStore = await cookies()
  const userRepository = createUserRepo({ cookie: cookieStore.toString() })
  const [userInfo, condominiums] = await Promise.all([
    userRepository.refreshToken(),
    userRepository.listMyCondominiums(),
  ])

  const active = condominiums.find((c) => c.id === userInfo?.condominiumId)

  // No membership and no platform role (e.g. registered from the login page
  // before the administration linked them): explain how to get access.
  const hasPlatformRole = Boolean(userInfo?.roleId)
  if (condominiums.length === 0 && !hasPlatformRole) {
    return (
      <PendingMembershipCard
        firstName={userInfo?.firstName}
        email={userInfo?.email}
      />
    )
  }

  // Users with several condominiums choose one right after logging in.
  if (!active && condominiums.length > 0) {
    const firstName = userInfo?.firstName ?? ""
    const description =
      `¡Hola, ${firstName}! Tienes acceso a varias copropiedades. ` +
      "Elige con cuál quieres trabajar; podrás cambiarla luego " +
      "desde el menú lateral."

    return (
      <SelectCondominiumCard
        condominiums={condominiums}
        description={description}
      />
    )
  }

  return (
    <div className="w-full max-w-3xl">
      <Title>¡Hola, {userInfo?.firstName}!</Title>
      <Card className="flex flex-col gap-3 p-4 md:p-6">
        <p className="text-sm text-muted-foreground">
          Has iniciado sesión correctamente como{" "}
          <span className="font-semibold text-foreground">
            {userInfo?.email}
          </span>
          .
        </p>
        {active && (
          <p className="flex items-center gap-2 text-sm">
            <Building2 className="size-4 text-primary" aria-hidden="true" />
            <span>
              Copropiedad activa:{" "}
              <span className="font-semibold">{active.name}</span>
              <span className="text-muted-foreground">
                {" "}
                · {active.roleName}
              </span>
            </span>
          </p>
        )}
        {userInfo?.roleName && (
          <p className="text-xs text-muted-foreground">
            Rol en la plataforma: {userInfo.roleName}
          </p>
        )}
      </Card>
    </div>
  )
}
