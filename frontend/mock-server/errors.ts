import type { ErrorDetail, ErrorModel } from "@/models/error-model"

type ErrorType = "validation" | "token_expired" | "uncontrolled" | "not_found"

const STATUS_BY_TYPE: Record<ErrorType, number> = {
  token_expired: 401,
  not_found: 404,
  validation: 422,
  uncontrolled: 500,
}

/**
 * Mirrors the backend CustomError so responses keep the
 * GlobalExceptionFilter contract (ErrorModel + status by type).
 */
export class MockError extends Error {
  constructor(
    message: string,
    readonly type: ErrorType = "validation",
    readonly code: string = "GenericError",
    readonly details: ErrorDetail[] = []
  ) {
    super(message)
  }

  toResponse(): Response {
    const body: ErrorModel = {
      type: this.type,
      code: this.code,
      message: this.message,
      traceId: crypto.randomUUID(),
      details: this.details,
    }
    return Response.json(body, { status: STATUS_BY_TYPE[this.type] })
  }
}

// Same messages/codes as the backend (BaseError, UserError, VerifyCodeError).
export const Errors = {
  tokenNotFound: () =>
    new MockError("No autorizado. Token inexistente.", "token_expired", "Auth.TokenNotFound"),
  invalidToken: () =>
    new MockError("Token inválido o expirado.", "token_expired", "Auth.InvalidToken"),
  missingRefreshToken: () =>
    new MockError("Token de refresco no encontrado.", "token_expired", "Auth.MissingRefreshToken"),
  googleTokenInvalid: () =>
    new MockError("Token de Google inválido o sin email.", "token_expired", "Auth.GoogleTokenInvalido"),
  validation: (details: ErrorDetail[]) =>
    new MockError("Errores de validación:", "validation", "Schema.ValidationError", details),
  userAlreadyExists: () =>
    new MockError("El usuario ya existe en la base de datos.", "validation", "User.AlreadyExists"),
  userNotExists: () =>
    new MockError("El usuario no existe en la base de datos.", "validation", "User.NotExists"),
  invalidCredentials: () =>
    new MockError("Credenciales inválidas.", "validation", "User.InvalidCredentials"),
  emailNotVerified: () =>
    new MockError("El correo electrónico no ha sido verificado.", "validation", "User.EmailNotVerified"),
  emailAlreadyVerified: () =>
    new MockError("El correo electrónico ya ha sido verificado.", "validation", "User.EmailAlreadyVerified"),
  invalidCode: () =>
    new MockError("Código inválido o ya expirado.", "validation", "VerifyCode.CodigoInvalido"),
  retryVerySoon: (sec: number) =>
    new MockError(
      `Debes esperar ${sec} segundos antes de solicitar otro código.`,
      "validation",
      "VerifyCode.RetryVerySoon"
    ),
  notImplemented: (method: string, path: string) =>
    new MockError(
      `Endpoint ${method} ${path} no implementado en modo demo.`,
      "not_found",
      "Mock.NotImplemented"
    ),
}
