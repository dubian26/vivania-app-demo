import type { ErrorDetail } from "@/models/error-model"
import { Errors } from "./errors"

/** Throws a Schema.ValidationError with each property and its message. */
export function validate(errors: Record<string, string>) {
  const details: ErrorDetail[] = Object.entries(errors).map(
    ([property, message]) => ({ property, message })
  )
  if (details.length > 0) throw Errors.validation(details)
}
