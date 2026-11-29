export type KanjiData = {
  id: number
  character: string
  strokeCount: number
  meaningEn: string
  schoolGrade: number | null
}

export type AttributionObject = {
  dataset: string
  license: string
  licenseUrl: string
  notice: string
  repository: string
  revision: string
}

export type ExampleObject = {
  meaningEn: string
  order: number
  word: string
}

export type RadicalObject = {
  character: string
  meaningEn: string
  nameJa: string
  nameRomaji: string
  oreder: number
  positionJa: string
  positionRomaji: string
  strokeCount: number
}

export type YomiObject = {
  kana: string
  order: number
  romaji: string
}

export type KanjiItemReadingsData = {
  kunyomi: YomiObject[]
  onyomi: YomiObject[]
}

export type KanjiItemData = {
  id: number
  character: string
  sourceKey: string
  strokeCount: number
  meaningEn: string
  schoolGrade: number | null
  readings: KanjiItemReadingsData
  radical: RadicalObject
  examples: ExampleObject[]
  attribution: AttributionObject
}

export type GrammarTagLabel = {
  slug: string
  label_en: string
  label_ru: string
}

export type GrammarCategory = {
  slug: string
  nameEn: string
  nameRu: string
}

export type GrammarItemData = {
  id: number
  slug: string
  pattern: string
  reading: string
  romaji: string
  meaningEn: string
  meaningRu: string
  explanationEn: string
  explanationRu: string
  jlptLevel: string
  jlptLevelBasis: string
  register: string[]
  registerLabelEn: string
  registerLabelRu: string
  learningPriority: number
  isCore: boolean
  contentTier: string
  publicationStatus: string
  editorialReviewStatus: string
  tags: string[]
  tagLabels: GrammarTagLabel[]
  category: GrammarCategory
}

export type GrammarSenseData = {
  meaningEn: string | null
  meaningRu: string | null
  nuanceEn: string | null
  nuanceRu: string | null
  order: number
}

export type GrammarConnectionData = {
  targetType: string
  precedingFormEn: string | null
  precedingFormRu: string | null
  resultPattern: string | null
  ruleEn: string | null
  ruleRu: string | null
  order: number
}

export type GrammarExampleData = {
  japanese: string
  romaji: string | null
  translationEn: string | null
  translationRu: string | null
  register: string | null
  registerLabelEn: string | null
  registerLabelRu: string | null
  contextNoteEn: string | null
  contextNoteRu: string | null
  order: number
}

export type GrammarRelationData = {
  id: number
  slug: string
  pattern: string
  meaningEn: string
  meaningRu: string
  relationType: string
  noteEn: string | null
  noteRu: string | null
}

export type GrammarSourceData = {
  name: string
  version: string | null
  url: string | null
  license: string | null
  licenseUrl: string | null
  attribution: string | null
  relationship: string | null
  sourceRecordRef: string | null
  modifications: string | null
}

export type GrammarDetailData = Omit<GrammarItemData, 'category'> & {
  category: GrammarCategory | null
  formationCasualEn: string | null
  formationCasualRu: string | null
  formationPoliteEn: string | null
  formationPoliteRu: string | null
  connectionSummaryEn: string | null
  connectionSummaryRu: string | null
  notesEn: string | null
  notesRu: string | null
  senses: GrammarSenseData[]
  connections: GrammarConnectionData[]
  examples: GrammarExampleData[]
  related: GrammarRelationData[]
  sources: GrammarSourceData[]
  previewMode?: boolean
}

export type Pagination = {
  limit: number
  offset: number
  returned: number
}

export type GrammarCollectionResponse = {
  items: GrammarItemData[]
  pagination: Pagination
  previewMode?: boolean
}

export type Locale = 'en' | 'ru'
