"use client"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MAX_VOTE_ANSWERS, MIN_VOTE_ANSWERS } from "@/models/agenda-model"
import { Plus, X } from "lucide-react"

type AnswerKind = "YES_NO" | "OPTIONS"

const KIND_LABELS: Record<AnswerKind, string> = {
  YES_NO: "Sí, No o Abstención",
  OPTIONS: "Opción múltiple (una respuesta)",
}

const EMPTY = ["", ""]

// D-034: [] means Sí/No/Abstención; otherwise 2 to 10 distinct answers.
export function answersError(options: string[]): string | null {
  if (options.length === 0) return null
  const trimmed = options.map((option) => option.trim())
  if (trimmed.some((option) => option === "")) return "Escribe cada opción"
  if (trimmed.length < MIN_VOTE_ANSWERS) {
    return `Escribe al menos ${MIN_VOTE_ANSWERS} opciones`
  }
  const keys = new Set(trimmed.map((option) => option.toLocaleLowerCase("es")))
  if (keys.size !== trimmed.length) return "Las opciones no se pueden repetir"
  return null
}

interface Props {
  idPrefix: string
  options: string[]
  disabled?: boolean
  onChange: (options: string[]) => void
}

/**
 * D-034: how the question is answered. Sí/No/Abstención, or answers the
 * moderator writes (one to pick); Abstención is always offered.
 */
export function VoteAnswersField({
  idPrefix,
  options,
  disabled,
  onChange,
}: Props) {
  const kind: AnswerKind = options.length > 0 ? "OPTIONS" : "YES_NO"
  const error = answersError(options)
  const typed = options.some((option) => option.trim() !== "")

  const set = (index: number, value: string) =>
    onChange(options.map((option, i) => (i === index ? value : option)))

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={`${idPrefix}-kind`}>Respuestas</Label>
      <Select
        value={kind}
        onValueChange={(value) =>
          value && onChange(value === "OPTIONS" ? [...EMPTY] : [])
        }
      >
        <SelectTrigger
          id={`${idPrefix}-kind`}
          className="w-full"
          disabled={disabled}
        >
          <SelectValue>{KIND_LABELS[kind]}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {(Object.keys(KIND_LABELS) as AnswerKind[]).map((value) => (
            <SelectItem key={value} value={value}>
              {KIND_LABELS[value]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {kind === "OPTIONS" && (
        <div className="flex flex-col gap-2">
          {options.map((option, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                aria-label={`Opción ${index + 1}`}
                value={option}
                onChange={(e) => set(index, e.target.value)}
                placeholder={`Opción ${index + 1}`}
                maxLength={120}
                autoComplete="off"
                disabled={disabled}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Quitar opción ${index + 1}`}
                disabled={disabled || options.length <= MIN_VOTE_ANSWERS}
                onClick={() => onChange(options.filter((_, i) => i !== index))}
              >
                <X />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            disabled={disabled || options.length >= MAX_VOTE_ANSWERS}
            onClick={() => onChange([...options, ""])}
          >
            <Plus data-icon="inline-start" />
            Agregar opción
          </Button>
          <p className="text-xs text-muted-foreground">
            Cada asistente marca una sola. También puede abstenerse. Gana la
            opción con más votos solo si alcanza la mayoría requerida.
          </p>
          {typed && error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
