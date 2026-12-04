export type PageId = 'executive-overview' | 'quality-assessment' | 'case-management' | 'advisor-scorecard'

export const PAGE_IDS: readonly PageId[] = ['executive-overview', 'quality-assessment', 'case-management', 'advisor-scorecard']

export function pageFromHash(hash: string): PageId {
  const id = hash.replace(/^#/, '')
  return PAGE_IDS.find((page) => page === id) ?? 'executive-overview'
}
