import { CustomError } from "@/lib/custom-error"

/** True when the backend rejected the call because no condominium is active. */
export const isCondominiumNotSelected = (error: unknown) =>
  error instanceof CustomError &&
  error.errorModel.code === "Condominium.NotSelected"

/** Message to show in place of a page whose data could not be loaded. */
export const errorMessage = (error: unknown) =>
  error instanceof CustomError ? error.errorModel.message : undefined
