/** F2-04: required majority of a voted item. */
export const MAJORITY_TYPES = ['SIMPLE', 'QUALIFIED'] as const
export type MajorityType = (typeof MAJORITY_TYPES)[number]

/** MVP options of every vote (D-024); Phase 5 may make them editable. */
export const VOTE_OPTIONS = ['YES', 'NO', 'ABSTAIN'] as const
export type VoteOption = (typeof VOTE_OPTIONS)[number]

/** F3-08: progress of an item on the day of the assembly (D-029). */
export const AGENDA_ITEM_STATUSES = [
  'PENDING',
  'IN_PROGRESS',
  'FINISHED',
] as const
export type AgendaItemStatus = (typeof AGENDA_ITEM_STATUSES)[number]

/** Answers of a multiple-choice question (single answer, D-034). */
export const MIN_VOTE_ANSWERS = 2
export const MAX_VOTE_ANSWERS = 10

/**
 * Vote of an item: the question and the majority it needs. With
 * `options` (2 to 10 answers) it is multiple choice with a single
 * answer; without them it is answered Sí, No or Abstención.
 */
export interface AgendaVote {
  question: string
  majority: MajorityType
  options?: string[]
  /** F5-02 (D-044): only who voted is kept, not what. */
  secret?: boolean
}

/** Trimmed answers, or [] for Sí/No/Abstención. */
export const cleanAnswers = (options: string[] | undefined) =>
  (options ?? []).map((option) => option.trim())

export interface AgendaItemCreate {
  id: string
  assemblyId: string
  position: number
  title: string
  description: string | null
  vote: AgendaVote | null
}

export interface AgendaItemProps extends AgendaItemCreate {
  status: AgendaItemStatus
  startedAt: Date | null
  finishedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export type AgendaItemUpdate = Pick<
  AgendaItemCreate,
  'title' | 'description' | 'vote'
>

const clean = (value: string | null) => {
  if (value === null) return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

const cleanVote = (vote: AgendaVote | null): AgendaVote | null => {
  if (!vote) return null
  return {
    question: vote.question.trim(),
    majority: vote.majority,
    options: cleanAnswers(vote.options),
    secret: vote.secret ?? false,
  }
}

/**
 * Item of the agenda (orden del día, F2-03). Items are numbered by
 * `position` (1, 2, 3...); an item with `vote` is put to a vote.
 */
export class AgendaItem {
  private constructor(private props: AgendaItemProps) { }

  get id() {
    return this.props.id
  }
  get assemblyId() {
    return this.props.assemblyId
  }
  get position() {
    return this.props.position
  }
  get title() {
    return this.props.title
  }
  get description() {
    return this.props.description
  }
  get vote() {
    return this.props.vote
  }
  get status() {
    return this.props.status
  }
  /** Started or finished: it can no longer be edited, moved or removed. */
  get isStarted() {
    return this.props.status !== 'PENDING'
  }

  static create(data: AgendaItemCreate): AgendaItem {
    const now = new Date()
    return new AgendaItem({
      ...data,
      title: data.title.trim(),
      description: clean(data.description),
      vote: cleanVote(data.vote),
      status: 'PENDING',
      startedAt: null,
      finishedAt: null,
      createdAt: now,
      updatedAt: now,
    })
  }

  static fromDB(data: AgendaItemProps) {
    return new AgendaItem(data)
  }

  toDB(): AgendaItemProps {
    return this.props
  }

  toResult() {
    // Answers a ballot may carry: Sí/No/Abstención, or one of the
    // answers of a multiple-choice question (D-034) or Abstención.
    const vote = this.props.vote
    const options: (VoteOption | 'OPTION')[] = !vote
      ? []
      : vote.options?.length
        ? ['OPTION', 'ABSTAIN']
        : [...VOTE_OPTIONS]
    return { ...this.props, options }
  }

  update(data: AgendaItemUpdate) {
    this.props.title = data.title.trim()
    this.props.description = clean(data.description)
    this.props.vote = cleanVote(data.vote)
    this.props.updatedAt = new Date()
  }

  /** Callers check the order and the assembly status (F3-08). */
  start(at = new Date()) {
    this.props.status = 'IN_PROGRESS'
    this.props.startedAt = at
    this.props.updatedAt = at
  }

  finish(at = new Date()) {
    this.props.status = 'FINISHED'
    this.props.finishedAt = at
    this.props.updatedAt = at
  }

  moveTo(position: number) {
    if (position === this.props.position) return
    this.props.position = position
    this.props.updatedAt = new Date()
  }
}

type UsualItem = Omit<AgendaItemCreate, 'id' | 'assemblyId' | 'position'>

/** F2-05: usual items of an assembly, in the order they are held. */
export const USUAL_AGENDA_ITEMS: UsualItem[] = [
  {
    title: 'Verificación del quórum',
    description: null,
    vote: null,
  },
  {
    title: 'Lectura y aprobación del orden del día',
    description: null,
    vote: {
      question: '¿Aprueba el orden del día propuesto?',
      majority: 'SIMPLE',
    },
  },
  {
    title: 'Elección de presidente y secretario de la asamblea',
    description: null,
    vote: {
      question: '¿Aprueba a los candidatos propuestos como presidente y ' +
        'secretario de la asamblea?',
      majority: 'SIMPLE',
    },
  },
  {
    title: 'Elección de la comisión verificadora del acta',
    description: null,
    vote: {
      question: '¿Aprueba la comisión verificadora del acta propuesta?',
      majority: 'SIMPLE',
    },
  },
]
