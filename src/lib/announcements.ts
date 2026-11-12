import { useCallback, useEffect, useState } from 'react'
import type { Row } from './database.types'
import { supabase } from './supabase'
import { readJSON, writeJSON } from './offline'

/** sport_ids empty = for everyone. */
export type Announcement = Row<'announcements'> & { sport_ids: string[] }
type RawAnnouncement = Row<'announcements'> & { announcement_sports: { sport_id: string }[] | null }

export const ANNOUNCEMENT_SELECT = '*, announcement_sports(sport_id)'

const cacheKey = (uid: string) => `wr:${uid}:announcements`
const hiddenKey = (uid: string) => `wr:${uid}:hidden-announcements`

export function normalizeAnnouncements(rows: unknown): Announcement[] {
  return ((rows ?? []) as RawAnnouncement[]).map(({ announcement_sports, ...a }) => ({
    ...a,
    sport_ids: (announcement_sports ?? []).map((x) => x.sport_id),
  }))
}

/** Still showing on this date (show_until is the last day it shows). */
export const isCurrent = (a: { show_until: string | null }, today: string) => !a.show_until || a.show_until >= today

/**
 * Announcements that are still showing, kept on the phone so they're there with no signal.
 * Refreshes when the screen opens, when the phone comes back online, and when the app comes to the front.
 */
export function useCurrentAnnouncements(uid: string, today: string) {
  const [items, setItems] = useState<Announcement[]>(() => readJSON<Announcement[]>(cacheKey(uid), []))
  const [hidden, setHidden] = useState<string[]>(() => readJSON<string[]>(hiddenKey(uid), []))

  const refresh = useCallback(async () => {
    if (!navigator.onLine) return
    const { data, error } = await supabase
      .from('announcements')
      .select(ANNOUNCEMENT_SELECT)
      .or(`show_until.is.null,show_until.gte.${today}`)
      .order('created_at', { ascending: false })
      .limit(20)
    if (error) return
    const list = normalizeAnnouncements(data)
    writeJSON(cacheKey(uid), list)
    setItems(list)
    // Forget hidden ids that are gone, so the list doesn't grow forever.
    setHidden((h) => {
      const keep = h.filter((id) => list.some((a) => a.id === id))
      if (keep.length !== h.length) writeJSON(hiddenKey(uid), keep)
      return keep
    })
  }, [uid, today])

  useEffect(() => {
    void refresh()
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [refresh])

  const hide = useCallback(
    (id: string) => {
      setHidden((h) => {
        const next = [...h, id]
        writeJSON(hiddenKey(uid), next)
        return next
      })
    },
    [uid],
  )

  return {
    items: items.filter((a) => isCurrent(a, today) && !hidden.includes(a.id)),
    hide,
    refresh,
  }
}

export function timeAgo(iso: string, now = Date.now()): string {
  const mins = Math.round((now - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
