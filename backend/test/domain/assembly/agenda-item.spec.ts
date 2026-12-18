import {
  AgendaItem,
  USUAL_AGENDA_ITEMS,
} from '@/domain/assembly/agenda-item'

const base = {
  id: 'item-1',
  assemblyId: 'asm-1',
  position: 1,
  title: ' Informe de gestión ',
  description: ' ',
  vote: null,
}

describe('AgendaItem', () => {
  it('trims the text and has no options without a vote', () => {
    const item = AgendaItem.create(base)
    expect(item.title).toBe('Informe de gestión')
    expect(item.description).toBeNull()
    expect(item.toResult().options).toEqual([])
  })

  it('offers yes, no and abstain when the item is voted', () => {
    const item = AgendaItem.create(base)
    item.update({
      title: 'Aprobación de estados financieros',
      description: null,
      vote: { question: ' ¿Aprueba los estados? ', majority: 'SIMPLE' },
    })
    expect(item.vote).toEqual({
      question: '¿Aprueba los estados?',
      majority: 'SIMPLE',
      options: [],
      secret: false,
    })
    expect(item.toResult().options).toEqual(['YES', 'NO', 'ABSTAIN'])
  })

  it('starts the usual items with the quorum check, not voted', () => {
    expect(USUAL_AGENDA_ITEMS).toHaveLength(4)
    expect(USUAL_AGENDA_ITEMS[0]).toMatchObject({
      title: 'Verificación del quórum',
      vote: null,
    })
    const voted = USUAL_AGENDA_ITEMS.slice(1)
    expect(voted.every((i) => i.vote?.majority === 'SIMPLE')).toBe(true)
  })
})
