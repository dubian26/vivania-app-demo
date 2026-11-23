// Google OAuth2 client id. NEXT_PUBLIC_* is inlined at build time so it
// can be read from Client Components. Empty means Google sign-in is disabled.
export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ""

// Demo mode: the backend is emulated inside Next.js (mock-server/) with an
// in-memory store, so the app can be deployed alone (e.g. Vercel previews).
export const IS_MOCK_MODE = process.env.NEXT_PUBLIC_DATA_MODE === "mock"
