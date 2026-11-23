import { IS_MOCK_MODE } from "@/lib/constants"
import { handleMockRequest } from "@/mock-server/router"

// Demo-mode backend emulator. In mock mode next.config.ts rewrites
// /api/* -> /mock-api/*, so browser requests land here.
export const dynamic = "force-dynamic"

type Context = { params: Promise<{ path: string[] }> }

async function handler(request: Request, { params }: Context) {
  if (!IS_MOCK_MODE) return new Response(null, { status: 404 })
  const { path } = await params
  return handleMockRequest(request, `/${path.join("/")}`)
}

export { handler as DELETE, handler as GET, handler as PATCH, handler as POST, handler as PUT }
