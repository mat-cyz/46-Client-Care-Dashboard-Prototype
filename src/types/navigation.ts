export type PageId = 'quality-assessment' | 'case-management' | 'advisor-scorecard'

export const PAGE_IDS: readonly PageId[] = ['quality-assessment', 'case-management', 'advisor-scorecard']

export function pageFromHash(hash: string): PageId {
  const id = hash.replace(/^#/, '')
  return PAGE_IDS.find((page) => page === id) ?? 'quality-assessment'
}
