import type {
  ContentTier,
  EditorialReviewStatus,
  Formality,
  JlptLevel,
  Pagination,
  PublicationStatus,
} from '~/types/general'

export type GrammarTagLabel = {
  slug: string
  labelEn: string
  labelRu: string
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
  reading: string // if not available in the database, API will populate it with the pattern
  romaji: string | null
  meaningEn: string
  meaningRu: string
  explanationEn: string
  explanationRu: string
  jlptLevel: JlptLevel | null
  formality: Formality
  registerNoteEn: string | null
  registerNoteRu: string | null
  learningPriority: number | null
  isCore: boolean
  contentTier: ContentTier
  publicationStatus: PublicationStatus
  editorialReviewStatus: EditorialReviewStatus
  tags: string[]
  tagLabels: GrammarTagLabel[]
  category: GrammarCategory | null
}

export type GrammarSenseData = {
  meaningEn: string
  meaningRu: string
  nuanceEn: string | null
  nuanceRu: string | null
  order: number
}

export type GrammarFormData = {
  key: string
  formality: Formality
  structure: string
  attachesToEn: string | null
  attachesToRu: string | null
  ruleEn: string
  ruleRu: string
  noteEn: string | null
  noteRu: string | null
  order: number
}

export type GrammarExampleData = {
  key: string
  formKey: string | null
  senseOrder: number | null
  japanese: string
  furigana: string | null // format «漢字[かんじ]»
  translationEn: string
  translationRu: string
  formality: Formality
  contextNoteEn: string | null
  contextNoteRu: string | null
  contentTier: ContentTier
  order: number
}

export type GrammarRelationData = {
  id: number
  slug: string
  pattern: string
  meaningEn: string
  meaningRu: string
  relationType: 'contrast' | 'related'
  noteEn: string
  noteRu: string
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

export type GrammarDetailData = GrammarItemData & {
  notesEn: string | null
  notesRu: string | null
  senses: GrammarSenseData[]
  forms: GrammarFormData[]
  examples: GrammarExampleData[]
  related: GrammarRelationData[]
  sources: GrammarSourceData[]
  previewMode?: boolean
}

export type GrammarCollectionResponse = {
  items: GrammarItemData[]
  pagination: Pagination
  previewMode?: boolean
}

export type GrammarFilterSpecsResponse = {
  categories: GrammarCategory[]
  tags: GrammarTagLabel[]
  jlptLevels: JlptLevel[]
  formalities: Formality[]
  coreValues: boolean[]
  previewMode?: boolean
}

export type GrammarFacetCount<TValue extends string | boolean> = {
  value: TValue
  count: number
}

export type GrammarFacetsResponse = {
  jlptLevels: GrammarFacetCount<JlptLevel>[]
  categories: GrammarFacetCount<string>[]
  tags: GrammarFacetCount<string>[]
  formalities: GrammarFacetCount<Formality>[]
  core: GrammarFacetCount<boolean>[]
  previewMode?: boolean
}

export type GrammarFilterKey = 'q' | 'level' | 'category' | 'tag' | 'formality' | 'core'

export type GrammarFilterState = Partial<Record<GrammarFilterKey, string>>

export type GrammarFilterChange = {
  key: GrammarFilterKey
  value: string | null
}
