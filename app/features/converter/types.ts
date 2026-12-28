export interface BatchFile {
  id: number
  sourceName: string
  outputName: string
  originalSize: number
}

export interface BatchResult {
  outputSize: number
  savings: number
  width: number
  height: number
}

export type BatchItem = BatchFile & (
  | { status: 'pending' | 'processing' }
  | { status: 'done', result: BatchResult }
  | { status: 'error', error: string }
)

export type BatchPhase = 'idle' | 'converting' | 'archiving' | 'complete' | 'archive-error'

export interface BatchView {
  items: BatchItem[]
  phase: BatchPhase
  busy: boolean
  archive: { name: string, url: string, size: number } | null
  archiveError: string
  durationMs: number
  stats: { done: number, errors: number, finished: number, before: number, after: number, savings: number }
}
