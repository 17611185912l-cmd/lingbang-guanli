import data from './prototype-spec.json'

export type PrototypeSpec = typeof data
export type SpecSection = PrototypeSpec['sections'][number]
export type SpecRequirement = SpecSection['requirements'][number]
export type GuideTopic = keyof PrototypeSpec['topics']
export type GuideTab = 'current' | 'requirements' | 'full'
export type GuideTopicConfig = {
  title: string
  sectionIds: string[]
  actionEntries?: Record<string, string[]>
}
export type GuideContext = { topic: GuideTopic; detail?: string }

export const spec = data
