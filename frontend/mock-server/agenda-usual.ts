import type { MockAgendaItem } from "./seed"

export type UsualItem = Pick<MockAgendaItem, "title" | "description" | "vote">

// Same items and order as backend USUAL_AGENDA_ITEMS.
export const USUAL_AGENDA_ITEMS: UsualItem[] = [
  { title: "Verificación del quórum", description: null, vote: null },
  {
    title: "Lectura y aprobación del orden del día",
    description: null,
    vote: {
      question: "¿Aprueba el orden del día propuesto?",
      majority: "SIMPLE",
    },
  },
  {
    title: "Elección de presidente y secretario de la asamblea",
    description: null,
    vote: {
      question:
        "¿Aprueba a los candidatos propuestos como presidente y " +
        "secretario de la asamblea?",
      majority: "SIMPLE",
    },
  },
  {
    title: "Elección de la comisión verificadora del acta",
    description: null,
    vote: {
      question: "¿Aprueba la comisión verificadora del acta propuesta?",
      majority: "SIMPLE",
    },
  },
]
