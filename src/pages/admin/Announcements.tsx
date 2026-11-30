import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { useUser } from '../../lib/auth'
import { addDays, formatShort, todayISO } from '../../lib/dates'
import { readJSON, writeJSON } from '../../lib/offline'
import { activeSports, canManageWorkout, useSports } from '../../lib/sports'
import { ANNOUNCEMENT_SELECT, isCurrent, normalizeAnnouncements, type Announcement } from '../../lib/announcements'
import { AnnouncementCard } from '../../components/Announcements'
import { Chip } from '../../components/ExerciseFilters'
import SportPicker from '../../components/SportPicker'

const LAST_SPORTS = 'wr:new-announcement-sports'
const MAX = 1000
type Until = 'today' | 'tomorrow' | 'week' | 'date' | 'none'

export default function Announcements() {
  const { profile } = useUser()
  const allSports = useSports()
  const isSuper = !!profile?.is_admin
  const pickable = useMemo(
    () => activeSports(allSports).filter((s) => isSuper || (profile?.admin_sport_ids ?? []).includes(s.id)),
    [allSports, isSuper, profile?.admin_sport_ids],
  )
  const today = todayISO()
  const [rows, setRows] = useState<Announcement[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [body, setBody] = useState('')
  const [forSports, setForSports] = useState<string[] | null>(null)
  const [until, setUntil] = useState<Until>('today')
  const [pickedDate, setPickedDate] = useState(addDays(today, 2))
  const [busy, setBusy] = useState(false)
  const [posted, setPosted] = useState(false)

  // Same default as new workouts: the last sports you picked, or your only sport.
  useEffect(() => {
    if (forSports !== null || !allSports) return
    const allowed = new Set(pickable.map((s) => s.id))
    const last = readJSON<string[]>(LAST_SPORTS, []).filter((id) => allowed.has(id))
    setForSports(last.length || isSuper ? last : pickable.length === 1 ? [pickable[0].id] : [])
  }, [allSports, pickable, isSuper, forSports])

  const load = useCallback(async () => {
    // Everything still showing (however old, so "Until removed" posts can always be removed),
    // plus the last 60 days of ended ones.
    const now = todayISO()
    const { data, error } = await supabase
      .from('announcements')
      .select(ANNOUNCEMENT_SELECT)
      .or(`show_until.is.null,show_until.gte.${now},created_at.gte.${addDays(now, -60)}`)
      .order('created_at', { ascending: false })
      .limit(60)
    if (error) return setError(error.message)
    setRows(normalizeAnnouncements(data))
    setError(null)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const showUntil: string | null =
    until === 'today'
      ? today
      : until === 'tomorrow'
        ? addDays(today, 1)
        : until === 'week'
          ? addDays(today, 6)
          : until === 'date'
            ? pickedDate
            : null

  async function post(e: FormEvent) {
    e.preventDefault()
    const text = body.trim()
    const sportIds = forSports ?? []
    if (!text) return setError('Write something to post.')
    if (!isSuper && sportIds.length === 0) return setError('Pick which sport this is for.')
    if (showUntil && showUntil < today) return setError('Pick a date from today on.')
    setBusy(true)
    setError(null)
    const { error } = await supabase.rpc('post_announcement', {
      p_body: text,
      p_sport_ids: sportIds,
      p_show_until: showUntil,
    })
    setBusy(false)
    if (error) return setError(error.message)
    writeJSON(LAST_SPORTS, sportIds)
    setBody('')
    setPosted(true)
    void load()
  }

  async function remove(id: string) {
    setError(null)
    const { error } = await supabase.from('announcements').delete().eq('id', id)
    if (error) return setError(error.message)
    setRows((rs) => rs?.filter((r) => r.id !== id) ?? rs)
  }

  const current = (rows ?? []).filter((a) => isCurrent(a, today))
  const ended = (rows ?? []).filter((a) => !isCurrent(a, today)).slice(0, 15)
  const untilOptions: { key: Until; label: string }[] = [
    { key: 'today', label: 'Today' },
    { key: 'tomorrow', label: 'Tomorrow' },
    { key: 'week', label: '1 week' },
    { key: 'date', label: 'Pick a date' },
    { key: 'none', label: 'Until removed' },
  ]

  return (
    <>
      <form className="panel stack" onSubmit={post}>
        <h2 className="section-title">New announcement</h2>
        <label className="field">
          <span className="field-label">Message</span>
          <textarea
            rows={3}
            maxLength={MAX}
            value={body}
            onChange={(e) => {
              setBody(e.target.value)
              setPosted(false)
            }}
            placeholder="Today’s lift moves to 3:30 in the main gym."
          />
          {body.length > MAX - 200 && (
            <span className="hint">
              {MAX - body.length} characters left
            </span>
          )}
        </label>
        {pickable.length > 0 && (
          <div className="field">
            <span className="field-label">For</span>
            <SportPicker sports={pickable} value={forSports ?? []} onChange={setForSports} allowEveryone={isSuper} />
          </div>
        )}
        <div className="field">
          <span className="field-label">Show until</span>
          <div className="chip-row" role="group" aria-label="Show until">
            {untilOptions.map((o) => (
              <Chip key={o.key} on={until === o.key} onClick={() => setUntil(o.key)}>
                {o.label}
              </Chip>
            ))}
          </div>
          {until === 'date' && (
            <input
              type="date"
              className="until-date"
              value={pickedDate}
              min={today}
              onChange={(e) => setPickedDate(e.target.value)}
              aria-label="Last day it shows"
            />
          )}
          <span className="hint">
            {showUntil
              ? `Shows through ${showUntil === today ? 'today' : formatShort(showUntil)}, then disappears.`
              : 'Shows until you remove it.'}
          </span>
        </div>
        <button className="btn btn-primary" disabled={busy || !body.trim()}>
          {busy ? 'Posting…' : 'Post'}
        </button>
        {posted && (
          <p className="note" role="status">
            Posted. It’s at the top of the workout screen.
          </p>
        )}
        <p className="hint">
          Players see it the next time they open the app. It doesn’t send a notification to their phones.
        </p>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {rows === null && !error && <div className="loading-lines" aria-busy="true" />}

      {rows && (
        <>
          <h2 className="section-title">Showing now</h2>
          {current.length === 0 ? (
            <p className="muted">Nothing posted right now.</p>
          ) : (
            <div className="notices notices-admin">
              {current.map((a) => (
                <AnnouncementCard
                  key={a.id}
                  a={a}
                  sports={allSports}
                  until
                  action={canManageWorkout(a.sport_ids, profile) && <RemoveButton onRemove={() => void remove(a.id)} />}
                />
              ))}
            </div>
          )}
          {ended.length > 0 && (
            <>
              <h2 className="section-title">Ended</h2>
              <div className="notices notices-admin notices-ended">
                {ended.map((a) => (
                  <AnnouncementCard
                    key={a.id}
                    a={a}
                    sports={allSports}
                    action={canManageWorkout(a.sport_ids, profile) && <RemoveButton onRemove={() => void remove(a.id)} />}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return confirm ? (
    <span className="notice-confirm">
      <button className="btn btn-danger btn-small" onClick={onRemove}>
        Remove
      </button>
      <button className="btn-link" onClick={() => setConfirm(false)}>
        Keep
      </button>
    </span>
  ) : (
    <button className="btn btn-small" onClick={() => setConfirm(true)}>
      Remove
    </button>
  )
}
