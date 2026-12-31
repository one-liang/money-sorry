export const tools = [
  ['pick', 'pickOn', '全部下載'],
  ['frame', 'frameOn', '全部套框'],
  ['censor', 'censorOn', '全部遮罩'],
  ['fit', 'fitOn', '完整顯示'],
] as const
export type Flag = typeof tools[number][1]
export interface Batch {
  total: number
  counts: Record<Flag, number>
}
export interface Summary extends Batch {
  length: number
  ready: number
  masked: number
  busy: boolean
  detecting: boolean
  importing: boolean
}
export interface Photo {
  url: string
  name: string
  frame: boolean
  censor: boolean
  ready: boolean
}
export interface Controller {
  toggle: (tool: 'frame' | 'censor') => void
  bulkSet: (key: Flag, on: boolean) => void
  step: (by: number) => void
  save: () => Promise<void>
}
declare global {
  interface Window {
    startStudio: (summary: (state: Summary) => void, position: (index: number, photos: Photo[]) => void) => Controller
  }
}
