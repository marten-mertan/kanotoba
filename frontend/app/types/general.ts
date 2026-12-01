export type Locale = 'en' | 'ru'

export type Pagination = {
  limit: number
  offset: number
  returned: number
  total: number
  page: number
  totalPages: number
  hasPrevious: boolean
  hasMore: boolean
}

export type Formality = 'very_casual' | 'casual' | 'neutral' | 'polite' | 'formal'
export type ContentTier = 'free' | 'premium'
export type PublicationStatus = 'draft' | 'published' | 'archived'
export type EditorialReviewStatus = 'ai_drafted' | 'editorially_reviewed' | 'native_reviewed'
export type JlptLevel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5'
