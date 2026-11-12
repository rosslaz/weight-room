import { useEffect, useState } from 'react'
import type { Row } from './database.types'
import { supabase } from './supabase'
import { readJSON, writeJSON } from './offline'

export type Sport = Row<'sports'>

// One shared copy of the sports list, cached on the phone and refreshed in the background.
const CACHE = 'wr:sports'
let current: Sport[] | null = readJSON<Sport[] | null>(CACHE, null)
let inflight: Promise<void> | null = null
const listeners = new Set<(s: Sport[]) => void>()

export async function refreshSports(): Promise<void> {
  if (inflight) return inflight
  inflight = (async () => {
    const { data, error } = await supabase.from('sports').select('*').order('name')
    if (!error && data) {
      current = data
      writeJSON(CACHE, data)
      listeners.forEach((fn) => fn(data))
    }
  })().finally(() => {
    inflight = null
  })
  return inflight
}

/** All sports (including archived, so old workouts still show names). Null until first loaded. */
export function useSports(): Sport[] | null {
  const [sports, setSports] = useState<Sport[] | null>(current)
  useEffect(() => {
    listeners.add(setSports)
    void refreshSports()
    return () => {
      listeners.delete(setSports)
    }
  }, [])
  return sports
}

export const activeSports = (sports: Sport[] | null) => (sports ?? []).filter((s) => !s.archived)

export function sportNames(sports: Sport[] | null, ids: string[]): string[] {
  return ids
    .map((id) => sports?.find((s) => s.id === id)?.name)
    .filter((n): n is string => !!n)
    .sort((a, b) => a.localeCompare(b))
}

/** A workout with no sports is for everyone. Someone with no sports picked sees everything. */
export function isVisibleTo(workoutSportIds: string[] | undefined, mySportIds: string[] | undefined): boolean {
  const ws = workoutSportIds ?? []
  const mine = mySportIds ?? []
  if (!ws.length || !mine.length) return true
  return ws.some((id) => mine.includes(id))
}

/** The sports whose workouts show on someone's Today screen: the ones they play plus the ones they run.
 *  Empty (a super user who hasn't picked any) means every workout. */
export function viewSportIds(me: { sport_ids?: string[]; admin_sport_ids?: string[] } | null | undefined): string[] {
  return [...new Set([...(me?.sport_ids ?? []), ...(me?.admin_sport_ids ?? [])])].sort()
}

/** Super users manage everything; a sport admin manages workouts whose sports are all theirs. */
export function canManageWorkout(
  workoutSportIds: string[] | undefined,
  me: { is_admin?: boolean; admin_sport_ids?: string[] } | null | undefined,
): boolean {
  if (!me) return false
  if (me.is_admin) return true
  const ws = workoutSportIds ?? []
  const mine = me.admin_sport_ids ?? []
  return ws.length > 0 && ws.every((id) => mine.includes(id))
}
