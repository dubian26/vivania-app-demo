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
    new MockError(
      "No autorizado. Token inexistente.",
      "token_expired",
      "Auth.TokenNotFound"
    ),
  invalidToken: () =>
    new MockError(
      "Token inválido o expirado.",
      "token_expired",
      "Auth.InvalidToken"
    ),
  // Valid token, but the account was deactivated or deleted (401: the
  // session ends and the refresh is rejected too).
  authUserInactive: () =>
    new MockError(
      "Tu cuenta está inactiva. Comunícate con la administración.",
      "token_expired",
      "Auth.UserInactive"
    ),
  missingRefreshToken: () =>
    new MockError(
      "Token de refresco no encontrado.",
      "token_expired",
      "Auth.MissingRefreshToken"
    ),
  googleTokenInvalid: () =>
    new MockError(
      "Token de Google inválido o sin email.",
      "token_expired",
      "Auth.GoogleTokenInvalido"
    ),
  validation: (details: ErrorDetail[]) =>
    new MockError(
      "Errores de validación:",
      "validation",
      "Schema.ValidationError",
      details
    ),
  userAlreadyExists: () =>
    new MockError(
      "El usuario ya existe en la base de datos.",
      "validation",
      "User.AlreadyExists"
    ),
  userNotExists: () =>
    new MockError(
      "El usuario no existe en la base de datos.",
      "validation",
      "User.NotExists"
    ),
  invalidCredentials: () =>
    new MockError(
      "Credenciales inválidas.",
      "validation",
      "User.InvalidCredentials"
    ),
  userInactive: () =>
    new MockError(
      "Tu cuenta está inactiva. Comunícate con la administración.",
      "validation",
      "User.Inactive"
    ),
  emailNotVerified: () =>
    new MockError(
      "El correo electrónico no ha sido verificado.",
      "validation",
      "User.EmailNotVerified"
    ),
  emailAlreadyVerified: () =>
    new MockError(
      "El correo electrónico ya ha sido verificado.",
      "validation",
      "User.EmailAlreadyVerified"
    ),
  invalidCode: () =>
    new MockError(
      "Código inválido o ya expirado.",
      "validation",
      "VerifyCode.CodigoInvalido"
    ),
  retryVerySoon: (sec: number) =>
    new MockError(
      `Debes esperar ${sec} segundos antes de solicitar otro código.`,
      "validation",
      "VerifyCode.RetryVerySoon"
    ),
  notAuthorized: () =>
    new MockError(
      "No cuenta con el permiso para realizar esta acción.",
      "validation",
      "Auth.NoAutorizado"
    ),
  namesRequiredToInvite: () =>
    new MockError(
      "El usuario no existe. Ingresa nombres y apellidos para invitarlo.",
      "validation",
      "User.NamesRequiredToInvite"
    ),
  condominiumNotSelected: () =>
    new MockError(
      "Debes seleccionar una copropiedad para continuar.",
      "validation",
      "Condominium.NotSelected"
    ),
  condominiumNotExists: () =>
    new MockError(
      "La copropiedad no existe en la base de datos.",
      "validation",
      "Condominium.NotExists"
    ),
  condominiumAccessDenied: () =>
    new MockError(
      "No tienes acceso a esta copropiedad.",
      "validation",
      "Condominium.AccessDenied"
    ),
  taxIdAlreadyExists: () =>
    new MockError(
      "Ya existe una copropiedad registrada con ese NIT.",
      "validation",
      "Condominium.TaxIdAlreadyExists"
    ),
  invalidRules: (message: string) =>
    new MockError(message, "validation", "Condominium.InvalidRules"),
  membershipNotExists: () =>
    new MockError(
      "El miembro no existe en esta copropiedad.",
      "validation",
      "Membership.NotExists"
    ),
  membershipAlreadyExists: () =>
    new MockError(
      "El usuario ya es miembro de esta copropiedad.",
      "validation",
      "Membership.AlreadyExists"
    ),
  membershipInvalidRole: () =>
    new MockError(
      "El rol seleccionado no aplica dentro de una copropiedad.",
      "validation",
      "Membership.InvalidRole"
    ),
  unitNotExists: () =>
    new MockError(
      "La unidad no existe en esta copropiedad.",
      "validation",
      "Unit.NotExists"
    ),
  unitAlreadyExists: () =>
    new MockError(
      "Ya existe una unidad con esa torre y número en esta copropiedad.",
      "validation",
      "Unit.AlreadyExists"
    ),
  coefficientOverflow: (total: number) =>
    new MockError(
      `La suma de coeficientes quedaría en ${total.toFixed(6)}%, ` +
        "supera el 100%.",
      "validation",
      "Unit.CoefficientOverflow"
    ),
  noActiveUnits: () =>
    new MockError(
      "No hay unidades activas para recalcular.",
      "validation",
      "Unit.NoActiveUnits"
    ),
  missingArea: (count: number) => {
    const units = count === 1 ? "1 unidad activa" : `${count} unidades activas`
    return new MockError(
      `Hay ${units} sin área privada. Registra el área para poder ` +
        "calcular los coeficientes por área.",
      "validation",
      "Unit.MissingArea"
    )
  },
  invalidImport: (details: ErrorDetail[]) =>
    new MockError(
      "El archivo tiene errores. Corrígelos e inténtalo de nuevo.",
      "validation",
      "Unit.InvalidImport",
      details
    ),
  residentAlreadyExists: () =>
    new MockError(
      "La persona ya tiene una relación vigente con esta unidad.",
      "validation",
      "Unit.ResidentAlreadyExists"
    ),
  residentNotExists: () =>
    new MockError(
      "La persona no está vinculada a esta unidad.",
      "validation",
      "Unit.ResidentNotExists"
    ),
  residentAlreadyEnded: () =>
    new MockError(
      "La relación con la unidad ya terminó y queda en el historial.",
      "validation",
      "Unit.ResidentAlreadyEnded"
    ),
  endBeforeStart: () =>
    new MockError(
      "La fecha de fin no puede ser anterior a la fecha de inicio.",
      "validation",
      "Unit.EndBeforeStart"
    ),
  userNotAuthorized: () =>
    new MockError(
      "No autorizado. Se requieren permisos de administrador.",
      "validation",
      "User.NotAuthorized"
    ),
  roleAlreadyExists: () =>
    new MockError(
      "El rol ya existe en la base de datos.",
      "validation",
      "Role.AlreadyExists"
    ),
  roleNotExists: () =>
    new MockError(
      "El rol no existe en la base de datos.",
      "validation",
      "Role.NotExists"
    ),
  roleNotPlatform: () =>
    new MockError(
      "El rol de plataforma no es válido: los roles de copropiedad se " +
        "asignan como miembro de la copropiedad.",
      "validation",
      "Role.NotPlatform"
    ),
  roleInUse: () =>
    new MockError(
      "No se puede eliminar el rol, es posible que esté en uso.",
      "validation",
      "Role.InUse"
    ),
  permissionNotExists: () =>
    new MockError(
      "El permiso no existe.",
      "validation",
      "Permission.NotExists"
    ),
  permissionHasChildren: () =>
    new MockError(
      "No se puede realizar esta acción porque el permiso tiene " +
        "hijos asociados.",
      "validation",
      "Permission.HasChildren"
    ),
  // Same messages as backend AssemblyError.
  assemblyNotExists: () =>
    new MockError(
      "La asamblea no existe en esta copropiedad.",
      "validation",
      "Assembly.NotExists"
    ),
  // F4-02/F4-03 (D-041).
  minutesApproved: () =>
    new MockError(
      "El acta ya fue aprobada y no cambia.",
      "validation",
      "Minutes.Approved"
    ),
  minutesNotInReview: () =>
    new MockError(
      "El acta no está en revisión.",
      "validation",
      "Minutes.NotInReview"
    ),
  minutesSignersMissing: () =>
    new MockError(
      "Elige el presidente y el secretario de la asamblea.",
      "validation",
      "Minutes.SignersMissing"
    ),
  minutesSignerNotAttendee: () =>
    new MockError(
      "Los firmantes deben ser asistentes de la asamblea.",
      "validation",
      "Minutes.SignerNotAttendee"
    ),
  minutesSignerRepeated: () =>
    new MockError(
      "Cada asistente puede tener un solo papel en el acta.",
      "validation",
      "Minutes.SignerRepeated"
    ),
  minutesItemNotExists: () =>
    new MockError(
      "El punto no es del orden del día de esta asamblea.",
      "validation",
      "Minutes.ItemNotExists"
    ),
  minutesNotSigner: () =>
    new MockError(
      "No eres firmante de esta acta.",
      "validation",
      "Minutes.NotSigner"
    ),
  minutesAlreadyApproved: () =>
    new MockError(
      "Ya aprobaste el acta.",
      "validation",
      "Minutes.AlreadyApproved"
    ),
  minutesNotPublished: () =>
    new MockError(
      "El acta todavía no está aprobada.",
      "validation",
      "Minutes.NotPublished"
    ),
  minutesFileMissing: () =>
    new MockError(
      "No se encontró el archivo del acta.",
      "validation",
      "Minutes.FileMissing"
    ),
  assemblyNotFinished: () =>
    new MockError(
      "El acta está disponible cuando la asamblea termina.",
      "validation",
      "Assembly.NotFinished"
    ),
  assemblyNotDraft: () =>
    new MockError(
      "Solo se pueden modificar asambleas en borrador. Una asamblea " +
        "convocada conserva la fecha, la hora y el lugar anunciados.",
      "validation",
      "Assembly.NotDraft"
    ),
  assemblyDateInPast: () =>
    new MockError(
      "La fecha y hora de la asamblea deben ser posteriores a este momento.",
      "validation",
      "Assembly.DateInPast"
    ),
  assemblyInvalidTransition: (from: string, to: string) =>
    new MockError(
      `Una asamblea en estado «${from}» no puede pasar a «${to}».`,
      "validation",
      "Assembly.InvalidTransition"
    ),
  noticeTooShort: (days: number, lastDay: string) =>
    new MockError(
      `El reglamento exige convocar con ${days} días calendario de ` +
        `antelación: el último día para convocar era el ${lastDay}. ` +
        "Cambia la fecha de la asamblea.",
      "validation",
      "Assembly.NoticeTooShort"
    ),
  pendingCoefficients: (count: number) =>
    new MockError(
      `No se puede convocar: ${
        count === 1 ? "1 unidad tiene" : `${count} unidades tienen`
      } el coeficiente pendiente. Recalcula los coeficientes antes de ` +
        "congelar el padrón.",
      "validation",
      "Assembly.PendingCoefficients"
    ),
  emptyRoll: () =>
    new MockError(
      "No se puede convocar: la copropiedad no tiene unidades activas.",
      "validation",
      "Assembly.EmptyRoll"
    ),
  noFailedNotices: () =>
    new MockError(
      "No hay convocatorias fallidas por reenviar.",
      "validation",
      "Assembly.NoFailedNotices"
    ),
  agendaLocked: () =>
    new MockError(
      "El orden del día ya no se puede cambiar: solo se modifica hasta " +
        "que termine el primer punto de la asamblea.",
      "validation",
      "Assembly.AgendaLocked"
    ),
  agendaItemNotExists: () =>
    new MockError(
      "El punto no existe en el orden del día de esta asamblea.",
      "validation",
      "Assembly.AgendaItemNotExists"
    ),
  agendaOrderMismatch: () =>
    new MockError(
      "El nuevo orden debe incluir todos los puntos del orden del día, " +
        "una sola vez.",
      "validation",
      "Assembly.AgendaOrderMismatch"
    ),
  agendaTooLong: (max: number) =>
    new MockError(
      `El orden del día admite máximo ${max} puntos.`,
      "validation",
      "Assembly.AgendaTooLong"
    ),
  usualItemsPresent: () =>
    new MockError(
      "Los puntos habituales ya están en el orden del día.",
      "validation",
      "Assembly.UsualItemsPresent"
    ),
  // F3-08 (D-029): conducting the assembly.
  assemblyNotInProgress: () =>
    new MockError(
      "Los puntos del orden del día se tratan con la asamblea en curso.",
      "validation",
      "Assembly.NotInProgress"
    ),
  agendaItemStarted: () =>
    new MockError(
      "Ese punto ya se empezó a tratar: no se puede editar, mover ni " +
        "eliminar.",
      "validation",
      "Assembly.AgendaItemStarted"
    ),
  agendaItemInProgress: (position: number) =>
    new MockError(
      `El punto ${position} sigue en curso. Termínalo antes de iniciar ` +
        "otro.",
      "validation",
      "Assembly.AgendaItemInProgress"
    ),
  agendaItemOutOfOrder: (position: number) =>
    new MockError(
      "Los puntos se tratan en orden: el siguiente es el punto " +
        `${position}.`,
      "validation",
      "Assembly.AgendaItemOutOfOrder"
    ),
  agendaItemNotInProgress: () =>
    new MockError(
      "Solo se puede terminar el punto que está en curso.",
      "validation",
      "Assembly.AgendaItemNotInProgress"
    ),
  // F3-04 (D-031): the assembly starts only with quorum.
  assemblyNoQuorum: (summary: string) =>
    new MockError(
      `No hay quórum para iniciar la asamblea: ${summary}.`,
      "validation",
      "Assembly.NoQuorum"
    ),
  // F3-05 (D-031): exits and returns.
  deskNotPresent: () =>
    new MockError(
      "Esta persona no está en la sala: no se puede registrar su salida.",
      "validation",
      "Desk.NotPresent"
    ),
  deskNotLeft: () =>
    new MockError(
      "Esta persona está en la sala: no hay regreso que registrar.",
      "validation",
      "Desk.NotLeft"
    ),
  deskAttendeeNotFound: () =>
    new MockError(
      "El asistente no existe en esta asamblea.",
      "validation",
      "Desk.AttendeeNotFound"
    ),
  deskNotRegistered: () =>
    new MockError(
      "No estás registrada en esta asamblea: pasa primero por la mesa de " +
        "registro.",
      "validation",
      "Desk.NotRegistered"
    ),
  // F3-09/F3-10 (D-033): votings.
  votingNoQuorum: (summary: string) =>
    new MockError(
      `No hay quórum para votar: ${summary}.`,
      "validation",
      "Voting.NoQuorum"
    ),
  votingNoVote: () =>
    new MockError(
      "Este punto no se vota: no tiene pregunta.",
      "validation",
      "Voting.NoVote"
    ),
  votingItemNotInProgress: () =>
    new MockError(
      "La votación se abre en el punto que se está tratando.",
      "validation",
      "Voting.ItemNotInProgress"
    ),
  votingAlreadyOpen: () =>
    new MockError(
      "Ya hay una votación abierta: ciérrala primero.",
      "validation",
      "Voting.AlreadyOpen"
    ),
  votingAlreadyHeld: () =>
    new MockError("Este punto ya se votó.", "validation", "Voting.AlreadyHeld"),
  // F5-03 (D-044): proposals of the session.
  proposalNoItemInProgress: () =>
    new MockError(
      "Las proposiciones se registran en el punto que se está tratando: " +
        "inicia un punto primero.",
      "validation",
      "Proposal.NoItemInProgress"
    ),
  proposalNotExists: () =>
    new MockError(
      "La proposición no existe.",
      "validation",
      "Proposal.NotExists"
    ),
  proposalNotInItem: () =>
    new MockError(
      "La proposición se vota en el punto donde se registró.",
      "validation",
      "Proposal.NotInItem"
    ),
  proposalWithdrawn: () =>
    new MockError(
      "La proposición fue retirada.",
      "validation",
      "Proposal.Withdrawn"
    ),
  proposalAlreadyVoted: () =>
    new MockError(
      "La proposición ya se votó: no se puede retirar.",
      "validation",
      "Proposal.AlreadyVoted"
    ),
  votingInvalidChoice: () =>
    new MockError(
      "Esa respuesta no es una opción de esta votación.",
      "validation",
      "Voting.InvalidChoice"
    ),
  votingNotOpen: () =>
    new MockError(
      "La votación ya se cerró o no existe.",
      "validation",
      "Voting.NotOpen"
    ),
  votingStillOpen: () =>
    new MockError(
      "Cierra la votación antes de terminar el punto.",
      "validation",
      "Voting.StillOpen"
    ),
  votingAlreadyVoted: () =>
    new MockError(
      "Ya votaste en este punto. El voto no se puede cambiar.",
      "validation",
      "Voting.AlreadyVoted"
    ),
  votingNotPresent: () =>
    new MockError(
      "No estás presente en la asamblea: pasa por la mesa de " +
        "registro para votar.",
      "validation",
      "Voting.NotPresent"
    ),
  votingConfirmFirst: () =>
    new MockError(
      "Confirma tu presencia escaneando el QR de la sala y luego " + "vota.",
      "validation",
      "Voting.ConfirmFirst"
    ),
  // F3-06/F3-07/F3-13 (D-032): presence checks and the pass.
  verificationAlreadyOpen: () =>
    new MockError(
      "Ya hay una verificación abierta: espera a que cierre.",
      "validation",
      "Verification.AlreadyOpen"
    ),
  verificationNotOpen: () =>
    new MockError(
      "No hay una verificación de presencia abierta.",
      "validation",
      "Verification.NotOpen"
    ),
  verificationInvalidCode: () =>
    new MockError(
      "El código de la sala ya cambió o no es válido: vuelve a escanear " +
        "el QR que se proyecta.",
      "validation",
      "Verification.InvalidCode"
    ),
  verificationAlreadyConfirmed: () =>
    new MockError(
      "Ya confirmaste tu presencia en esta verificación.",
      "validation",
      "Verification.AlreadyConfirmed"
    ),
  verificationOtherDevice: () =>
    new MockError(
      "Tu pase está activo en otro dispositivo. Si cambiaste de teléfono, " +
        "pide a la mesa de registro que lo libere.",
      "validation",
      "Verification.OtherDevice"
    ),
  verificationLeft: () =>
    new MockError(
      "Saliste de la asamblea: pasa por la mesa de registro para volver.",
      "validation",
      "Verification.Left"
    ),
  verificationNotInProgress: () =>
    new MockError(
      "Las verificaciones de presencia se hacen con la asamblea en curso.",
      "validation",
      "Verification.NotInProgress"
    ),
  // F3-01/F3-02/F3-03 (D-030): registration desk.
  deskClosed: () =>
    new MockError(
      "La mesa de registro funciona con la asamblea en registro, en curso " +
        "o suspendida.",
      "validation",
      "Desk.Closed"
    ),
  deskInvalidQr: () =>
    new MockError(
      "El código QR no es válido o ya venció. Usa el registro manual.",
      "validation",
      "Desk.InvalidQr"
    ),
  deskOtherAssembly: () =>
    new MockError(
      "Este código QR es de otra asamblea.",
      "validation",
      "Desk.OtherAssembly"
    ),
  deskPersonNotFound: () =>
    new MockError(
      "La persona no participa en esta asamblea.",
      "validation",
      "Desk.PersonNotFound"
    ),
  deskAlreadyRegistered: (by: string) =>
    new MockError(
      `Esta persona ya está registrada (la registró ${by}).`,
      "validation",
      "Desk.AlreadyRegistered"
    ),
  deskNothingToRegister: () =>
    new MockError(
      "No hay unidades para registrar: no tiene unidades ni poderes " +
        "aprobados, delegó su voto o sus unidades ya están registradas.",
      "validation",
      "Desk.NothingToRegister"
    ),
  // F2-07/F2-08 (D-026): files and proxies.
  uploadMissing: () =>
    new MockError("Adjunta un archivo.", "validation", "Upload.Missing"),
  uploadTooLarge: (mb: number) =>
    new MockError(
      `El archivo supera el máximo de ${mb} MB.`,
      "validation",
      "Upload.TooLarge"
    ),
  uploadInvalidType: () =>
    new MockError(
      "Solo se admiten archivos PDF, JPG o PNG.",
      "validation",
      "Upload.InvalidType"
    ),
  uploadChunkTooLarge: () =>
    new MockError(
      "Cada parte del archivo puede pesar hasta 2 MB.",
      "validation",
      "Upload.ChunkTooLarge"
    ),
  uploadOutOfOrder: (expected: number) =>
    new MockError(
      `La carga debe continuar desde el byte ${expected}.`,
      "validation",
      "Upload.OutOfOrder"
    ),
  uploadNotExists: () =>
    new MockError(
      "La carga del archivo no existe o ya se usó. Súbelo de nuevo.",
      "validation",
      "Upload.NotExists"
    ),
  uploadIncomplete: () =>
    new MockError(
      "El archivo aún no termina de subir.",
      "validation",
      "Upload.Incomplete"
    ),
  documentNotExists: () =>
    new MockError(
      "El documento no existe en esta asamblea.",
      "validation",
      "Assembly.DocumentNotExists"
    ),
  tooManyDocuments: (max: number) =>
    new MockError(
      `La asamblea admite máximo ${max} documentos.`,
      "validation",
      "Assembly.TooManyDocuments"
    ),
  assemblyFinished: () =>
    new MockError(
      "La asamblea ya finalizó: no admite cambios.",
      "validation",
      "Assembly.Finished"
    ),
  proxyClosed: () =>
    new MockError(
      "Los poderes se registran con la asamblea convocada y antes de que " +
        "empiece.",
      "validation",
      "Proxy.Closed"
    ),
  proxyNotOwner: () =>
    new MockError(
      "Solo un propietario del padrón de la asamblea puede otorgar poder.",
      "validation",
      "Proxy.NotOwner"
    ),
  proxyAlreadyGranted: () =>
    new MockError(
      "Este propietario ya tiene un poder pendiente o aprobado para la " +
        "asamblea. Revócalo o recházalo antes de registrar otro.",
      "validation",
      "Proxy.AlreadyGranted"
    ),
  proxySelfGrant: () =>
    new MockError(
      "El apoderado debe ser una persona distinta del propietario.",
      "validation",
      "Proxy.SelfGrant"
    ),
  proxyNotExists: () =>
    new MockError(
      "El poder no existe en esta asamblea.",
      "validation",
      "Proxy.NotExists"
    ),
  proxyNotPending: (status: string) =>
    new MockError(
      `El poder ya está ${status}.`,
      "validation",
      "Proxy.NotPending"
    ),
  proxyNotActive: () =>
    new MockError(
      "No tienes un poder pendiente o aprobado para revocar.",
      "validation",
      "Proxy.NotActive"
    ),
  proxyLimitReached: (max: number) =>
    new MockError(
      `El apoderado ya tiene ${max} poderes aprobados, el máximo que ` +
        "permite el reglamento.",
      "validation",
      "Proxy.LimitReached"
    ),
  proxyNoFile: () =>
    new MockError(
      "Este poder no tiene documento adjunto.",
      "validation",
      "Proxy.NoFile"
    ),
  notImplemented: (method: string, path: string) =>
    new MockError(
      `Endpoint ${method} ${path} no implementado en modo demo.`,
      "not_found",
      "Mock.NotImplemented"
    ),
}
