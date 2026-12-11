import { useQuery } from '@tanstack/react-query'

import { api, type ApiError } from '../../shared/client'
import { stageInfo } from '../stages'
import type { Matches, SearchResults } from '../types'

export type Result = { name: string; detail: string; path: string }

/** One kind's results, and how many more there are than it lists */
export type ResultGroup = { label: string; items: Result[]; more: number }

function group<Match extends { id: number; name: string }>(
  label: string,
  section: string,
  { total, matches }: Matches<Match>,
  detail: (match: Match) => string,
): ResultGroup {
  const items = matches.map((match) => ({ name: match.name, detail: detail(match), path: `/${section}/${match.id}` }))
  return { label, items, more: total - matches.length }
}

const groupsFound = ({ organizations, contacts, deals }: SearchResults) =>
  [
    group('Organizations', 'organizations', organizations, (match) => match.industry),
    group('Contacts', 'contacts', contacts, (match) => match.organization_name),
    group('Deals', 'deals', deals, (match) => `${match.organization_name} · ${stageInfo(match.stage).name}`),
  ].filter((found) => found.items.length > 0)

/** What matches the typed text. Each text is asked for by itself, so a late reply can't replace newer results. */
export function useSearch(text: string) {
  return useQuery<SearchResults, ApiError, ResultGroup[]>({
    queryKey: ['search', text],
    queryFn: () => api<SearchResults>(`/search?q=${encodeURIComponent(text)}`),
    enabled: text !== '',
    select: groupsFound,
    // Nothing is kept for text typed before, since a record may have changed since
    gcTime: 0,
  })
}
