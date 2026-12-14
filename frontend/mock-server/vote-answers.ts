import { MAX_VOTE_ANSWERS, MIN_VOTE_ANSWERS } from "@/models/agenda-model"

// Mirrors backend voteAnswersSchema (D-034): 2 to 10 distinct answers;
// none means Sí/No/Abstención. Returns the answers and the messages.
export function parseAnswers(raw: unknown): {
  options: string[]
  messages: string[]
} {
  if (raw === undefined || raw === null) return { options: [], messages: [] }
  if (!Array.isArray(raw)) {
    return { options: [], messages: ["Las opciones no son válidas"] }
  }
  const options = raw.map((value) =>
    typeof value === "string" ? value.trim() : ""
  )
  const messages: string[] = []
  if (options.some((option) => option === "")) {
    messages.push("Escribe cada opción")
  }
  if (options.some((option) => option.length > 120)) {
    messages.push("Cada opción admite máximo 120 caracteres")
  }
  if (options.length > MAX_VOTE_ANSWERS) {
    messages.push(`Máximo ${MAX_VOTE_ANSWERS} opciones`)
  }
  if (options.length > 0 && options.length < MIN_VOTE_ANSWERS) {
    messages.push(`Escribe al menos ${MIN_VOTE_ANSWERS} opciones`)
  }
  const keys = new Set(options.map((option) => option.toLocaleLowerCase("es")))
  if (keys.size !== options.length) {
    messages.push("Las opciones no se pueden repetir")
  }
  return { options, messages }
}

// Codes a ballot may carry for an item (backend AgendaItem.toResult).
export const ballotCodes = (vote: { options?: string[] } | null) =>
  !vote
    ? []
    : vote.options?.length
      ? ["OPTION", "ABSTAIN"]
      : ["YES", "NO", "ABSTAIN"]
