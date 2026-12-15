import {
  AssemblyLiveService,
  concernsPass,
  type LiveChange,
} from '@/application/assembly/assembly-live.service'

describe('AssemblyLiveService (T-09, D-036)', () => {
  it('delivers only the changes of the assembly asked for', () => {
    const live = new AssemblyLiveService()
    const heard: LiveChange[] = []
    const subscription = live.of('a1').subscribe((c) => heard.push(c))
    live.notify('a2', 'assembly')
    live.notify('a1', 'attendance', ['user:u1'])
    subscription.unsubscribe()
    live.notify('a1', 'voting')
    expect(heard).toEqual([
      { assemblyId: 'a1', topic: 'attendance', subjects: ['user:u1'] },
    ])
  })

  it('tells a pass what changes it and its own attendance', () => {
    const change = (topic: LiveChange['topic'], subjects?: string[]) => ({
      assemblyId: 'a1',
      topic,
      subjects,
    })
    expect(concernsPass(change('assembly'), 'user:u1')).toBe(true)
    expect(concernsPass(change('presence'), 'user:u1')).toBe(true)
    expect(concernsPass(change('voting'), 'user:u1')).toBe(true)
    expect(concernsPass(change('ballot', ['user:u2']), 'user:u1')).toBe(false)
    expect(concernsPass(change('attendance', ['user:u2']), 'user:u1')).toBe(
      false,
    )
    expect(concernsPass(change('attendance', ['user:u1']), 'user:u1')).toBe(
      true,
    )
  })
})
