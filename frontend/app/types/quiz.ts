export type QuizOptionData = {
  id: number
  text: string
  order: number
  // preview-mode only
  isCorrect?: boolean
  explanationEn?: string | null
  explanationRu?: string | null
}

export type QuizQuestionData = {
  id: number
  grammarId: number | null
  kanjiId: number | null // only one of grammarId / kanjiId is not null
  questionType: 'multiple_choice' | 'multi_select'
  promptEn: string
  promptRu: string
  promptJa: string | null
  difficulty: 'beginner' | 'intermediate' | 'advanced'
  editorialReviewStatus: EditorialReviewStatus
  publicationStatus: PublicationStatus
  contentTier: ContentTier
  options: QuizOptionData[]
  // preview-mode only
  explanationEn?: string | null
  explanationRu?: string | null
}

export type QuizCollectionResponse = {
  items: QuizQuestionData[]
  count: number
  previewMode?: boolean
}

export type QuizAnswerResponse = {
  correct: boolean
  explanationEn: string | null
  explanationRu: string | null
  correctOptionIds: number[]
  optionFeedback: {
    optionId: number
    explanationEn: string | null
    explanationRu: string | null
  }[]
  previewMode: boolean
}
