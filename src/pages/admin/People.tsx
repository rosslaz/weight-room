import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { supabase } from '../../lib/supabase'
import { useUser } from '../../lib/auth'
import type { Profile } from '../../lib/data'
import { formatMonthDay, toISODate } from '../../lib/dates'
import { activeSports, refreshSports, sportNames, useSports, type Sport } from '../../lib/sports'
import { Chip } from '../../components/ExerciseFilters'
import SportPicker from '../../components/SportPicker'

type Person = Profile & { sport_ids: string[]; admin_sport_ids: string[] }
type RawPerson = Profile & {
  profile_sports: { sport_id: string }[] | null
  sport_admins: { sport_id: string }[] | null
}

export default function People() {
  const { userId, profile, refreshProfile } = useUser()
  const allSports = useSports()
  const isSuper = !!profile?.is_admin
  const mySports = useMemo(
    () => activeSports(allSports).filter((s) => isSuper || (profile?.admin_sport_ids ?? []).includes(s.id)),
    [allSports, isSuper, profile?.admin_sport_ids],
  )
  const [rows, setRows] = useState<Person[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [show, setShow] = useState('all') // 'all' | 'none' | sport id
  const [open, setOpen] = useState<string | null>(null)
  const [codesOn, setCodesOn] = useState(false)

  useEffect(() => {
    if (!isSuper) return
    void supabase.rpc('admin_sign_in_code_status').then(({ data }) => setCodesOn(!!data))
  }, [isSuper])

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*, profile_sports(sport_id), sport_admins(sport_id)')
      .order('display_name', { nullsFirst: false })
    if (error) return setError(error.message)
    setRows(
      (data as unknown as RawPerson[]).map(({ profile_sports, sport_admins, ...p }) => ({
        ...p,
        sport_ids: (profile_sports ?? []).map((x) => x.sport_id),
        admin_sport_ids: (sport_admins ?? []).map((x) => x.sport_id),
      })),
    )
    setError(null)
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function patch(id: string, change: Partial<Person>) {
    setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...change } : r)) ?? rs)
  }

  // Add or remove one row in profile_sports / sport_admins, updating the list right away.
  async function toggle(person: Person, table: 'profile_sports' | 'sport_admins', ids: string[]) {
    const key = table === 'profile_sports' ? 'sport_ids' : 'admin_sport_ids'
    const before = person[key]
    const added = ids.filter((x) => !before.includes(x))
    const removed = before.filter((x) => !ids.includes(x))
    patch(person.id, { [key]: ids })
    setError(null)
    let failed: string | null = null
    if (added.length) {
      const res = await supabase.from(table).insert(added.map((sport_id) => ({ profile_id: person.id, sport_id })))
      if (res.error) failed = res.error.message
    }
    if (!failed && removed.length) {
      const res = await supabase.from(table).delete().eq('profile_id', person.id).in('sport_id', removed)
      if (res.error) failed = res.error.message
    }
    if (failed) {
      setError(failed)
      patch(person.id, { [key]: before })
    }
    if (person.id === userId) void refreshProfile()
  }

  async function setSuper(person: Person, on: boolean) {
    setError(null)
    patch(person.id, { is_admin: on })
    const { error } = await supabase.rpc('set_admin', { p_user_id: person.id, p_is_admin: on })
    if (error) {
      setError(error.message)
      patch(person.id, { is_admin: !on })
    }
  }

  async function deletePerson(person: Person): Promise<boolean> {
    setError(null)
    const { error } = await supabase.rpc('delete_user', { p_user_id: person.id })
    if (error) {
      setError(error.message)
      return false
    }
    setRows((rs) => rs?.filter((r) => r.id !== person.id) ?? rs)
    setOpen(null)
    return true
  }

  const shown = (rows ?? []).filter((p) =>
    show === 'all'
      ? true
      : show === 'none'
        ? p.sport_ids.length === 0
        : p.sport_ids.includes(show) || p.admin_sport_ids.includes(show),
  )
  const filterOptions = [
    { key: 'all', label: 'All' },
    ...mySports.map((s) => ({ key: s.id, label: s.name })),
    ...(isSuper ? [{ key: 'none', label: 'No sport' }] : []),
  ]

  return (
    <>
      <p className="muted">
        {isSuper
          ? 'Everyone who has signed in. Tap Manage to set what someone plays, make them an admin for a sport or a super user, or delete their account. To add someone, send them the app link; they sign in with their email.'
          : `People who play ${sportNames(allSports, mySports.map((s) => s.id)).join(' or ') || 'your sports'}. Ask a super user to change roles.`}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {rows === null && !error && <div className="loading-lines" aria-busy="true" />}

      {rows && (
        <>
          {filterOptions.length > 2 && (
            <div className="chip-row schedule-filter" role="group" aria-label="Show people in">
              {filterOptions.map((o) => (
                <Chip key={o.key} on={show === o.key} onClick={() => setShow(o.key)}>
                  {o.label}
                </Chip>
              ))}
            </div>
          )}
          {shown.length === 0 ? (
            <p className="muted">Nobody here yet.</p>
          ) : (
            <ul className="list">
              {shown.map((p) => (
                <li key={p.id}>
                  <div className="list-row">
                    <span className="list-main">
                      <span className="list-title">
                        {p.display_name || 'No name yet'}
                        {p.is_admin && <span className="tag">Super user</span>}
                      </span>
                      <span className="list-sub">
                        {p.email}, joined {formatMonthDay(toISODate(new Date(p.created_at)))}
                      </span>
                      <PersonTags person={p} sports={allSports} />
                    </span>
                    {isSuper ? (
                      <button
                        className="btn btn-small"
                        aria-expanded={open === p.id}
                        onClick={() => setOpen(open === p.id ? null : p.id)}
                      >
                        {open === p.id ? 'Done' : 'Manage'}
                      </button>
                    ) : (
                      p.id === userId && <span className="list-meta">You</span>
                    )}
                  </div>
                  {isSuper && open === p.id && (
                    <ManagePerson
                      person={p}
                      isSelf={p.id === userId}
                      codesOn={codesOn}
                      sports={allSports}
                      onPlays={(ids) => void toggle(p, 'profile_sports', ids)}
                      onAdminOf={(ids) => void toggle(p, 'sport_admins', ids)}
                      onSuper={(on) => void setSuper(p, on)}
                      onDelete={() => deletePerson(p)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {isSuper && <SportsManager sports={allSports} people={rows} onError={setError} />}
    </>
  )
}

function PersonTags({ person, sports }: { person: Person; sports: Sport[] | null }) {
  const plays = sportNames(sports, person.sport_ids)
  const runs = sportNames(sports, person.admin_sport_ids)
  if (!plays.length && !runs.length) return <span className="tags-empty">No sport picked yet</span>
  return (
    <span className="tags">
      {plays.map((n) => (
        <span key={n} className="tag-s tag-sport">
          {n}
        </span>
      ))}
      {runs.map((n) => (
        <span key={`admin-${n}`} className="tag-s tag-role">
          {n} admin
        </span>
      ))}
    </span>
  )
}

function ManagePerson({
  person,
  isSelf,
  codesOn,
  sports,
  onPlays,
  onAdminOf,
  onSuper,
  onDelete,
}: {
  person: Person
  isSelf: boolean
  codesOn: boolean
  sports: Sport[] | null
  onPlays: (ids: string[]) => void
  onAdminOf: (ids: string[]) => void
  onSuper: (on: boolean) => void
  onDelete: () => Promise<boolean>
}) {
  // Archived sports stay listed if this person still has them, so they can be removed.
  const pickable = (ids: string[]) => (sports ?? []).filter((s) => !s.archived || ids.includes(s.id))
  const name = person.display_name || 'This person'
  return (
    <div className="manage-person stack">
      <div className="field">
        <span className="field-label">Plays</span>
        <SportPicker sports={pickable(person.sport_ids)} value={person.sport_ids} onChange={onPlays} />
      </div>
      <div className="field">
        <span className="field-label">Admin for</span>
        <SportPicker sports={pickable(person.admin_sport_ids)} value={person.admin_sport_ids} onChange={onAdminOf} />
        <span className="hint">
          A sport admin builds that sport’s workouts and announcements, adds exercises, and sees its players.{' '}
          {codesOn
            ? 'Sign-in codes are on, so a new admin is signed out and signs back in with a code from their email.'
            : 'They’ll see the Admin tab the next time they open the app.'}
        </span>
      </div>
      <div className="field">
        <span className="field-label">Super user</span>
        {isSelf ? (
          <span className="hint">You’re a super user. Another super user would have to remove that.</span>
        ) : (
          <div className="super-row">
            <button
              type="button"
              className={person.is_admin ? 'btn btn-small' : 'btn btn-small btn-primary'}
              onClick={() => onSuper(!person.is_admin)}
            >
              {person.is_admin ? 'Remove super user' : 'Make super user'}
            </button>
            <span className="hint">
              {person.is_admin
                ? `${name} can manage every sport, every workout and everyone’s roles.`
                : 'Super users manage every sport, every workout and everyone’s roles.'}
            </span>
          </div>
        )}
      </div>
      {!isSelf && <DeleteAccount person={person} onDelete={onDelete} />}
    </div>
  )
}

function DeleteAccount({ person, onDelete }: { person: Person; onDelete: () => Promise<boolean> }) {
  const [confirming, setConfirming] = useState(false)
  const [summary, setSummary] = useState<{ sets: number; last: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const name = person.display_name || person.email

  async function start() {
    setConfirming(true)
    const { data } = await supabase.rpc('account_summary', { p_user_id: person.id })
    const row = data?.[0]
    setSummary({ sets: Number(row?.sets_logged ?? 0), last: row?.last_logged ?? null })
  }

  if (person.is_admin) {
    return (
      <div className="field delete-account">
        <span className="field-label">Delete account</span>
        <span className="hint">Remove their super user access first.</span>
      </div>
    )
  }
  return (
    <div className="field delete-account">
      <span className="field-label">Delete account</span>
      {!confirming ? (
        <div>
          <button type="button" className="btn btn-small btn-danger-outline" onClick={() => void start()}>
            Delete {name}’s account
          </button>
        </div>
      ) : (
        <div className="delete-confirm stack">
          <p>
            This permanently deletes {name}’s account
            {summary === null
              ? ' and everything they’ve logged.'
              : summary.sets === 0
                ? '. They haven’t logged any sets.'
                : ` and all ${summary.sets} ${summary.sets === 1 ? 'set' : 'sets'} they’ve logged${
                    summary.last ? ` (last on ${formatMonthDay(summary.last)})` : ''
                  }.`}{' '}
            It can’t be undone.
          </p>
          <p className="hint">
            It doesn’t block them: anyone can sign in again with the same email and start a new, empty account.
          </p>
          <div className="row-tight">
            <button
              type="button"
              className="btn btn-small btn-danger"
              disabled={busy || summary === null}
              onClick={async () => {
                setBusy(true)
                const ok = await onDelete()
                if (!ok) setBusy(false)
              }}
            >
              {busy ? 'Deleting…' : 'Delete permanently'}
            </button>
            <button type="button" className="btn-link" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function SportsManager({
  sports,
  people,
  onError,
}: {
  sports: Sport[] | null
  people: Person[] | null
  onError: (e: string | null) => void
}) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [newName, setNewName] = useState('')

  const count = (id: string) => (people ?? []).filter((p) => p.sport_ids.includes(id)).length
  const ordered = [...(sports ?? [])].sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name))

  async function run(fn: () => PromiseLike<{ error: { message: string; code?: string } | null }>) {
    setBusy(true)
    onError(null)
    const { error } = await fn()
    setBusy(false)
    if (error) {
      onError(error.code === '23505' ? 'There’s already a sport with that name.' : error.message)
      return false
    }
    await refreshSports()
    return true
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return
    if (await run(() => supabase.from('sports').insert({ name: n }))) setName('')
  }

  async function rename(e: FormEvent, id: string) {
    e.preventDefault()
    const n = newName.trim()
    if (!n) return
    if (await run(() => supabase.from('sports').update({ name: n }).eq('id', id))) setRenaming(null)
  }

  return (
    <section className="panel stack">
      <h2 className="section-title">Sports</h2>
      <p className="muted">
        People pick from these when they sign up. Archiving hides a sport from new sign-ups and new workouts; old
        workouts keep it.
      </p>
      <ul className="list">
        {ordered.map((s) => (
          <li key={s.id} className="list-row">
            {renaming === s.id ? (
              <form className="inline-form sport-rename" onSubmit={(e) => void rename(e, s.id)}>
                <input value={newName} onChange={(e) => setNewName(e.target.value)} aria-label="Sport name" autoFocus />
                <button className="btn btn-small btn-primary" disabled={busy || !newName.trim()}>
                  Save
                </button>
                <button type="button" className="btn-link" onClick={() => setRenaming(null)}>
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <span className="list-main">
                  <span className="list-title">
                    {s.name}
                    {s.archived && <span className="tag tag-archived">Archived</span>}
                  </span>
                  <span className="list-sub">
                    {count(s.id) === 1 ? '1 person' : `${count(s.id)} people`}
                  </span>
                </span>
                <span className="row-tight">
                  <button
                    className="btn-link"
                    onClick={() => {
                      setRenaming(s.id)
                      setNewName(s.name)
                    }}
                  >
                    Rename
                  </button>
                  <button
                    className="btn btn-small"
                    disabled={busy}
                    onClick={() => void run(() => supabase.from('sports').update({ archived: !s.archived }).eq('id', s.id))}
                  >
                    {s.archived ? 'Restore' : 'Archive'}
                  </button>
                </span>
              </>
            )}
          </li>
        ))}
      </ul>
      <form className="inline-form" onSubmit={(e) => void add(e)}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New sport, e.g. Track"
          aria-label="New sport name"
          maxLength={40}
        />
        <button className="btn btn-primary" disabled={busy || !name.trim()}>
          Add sport
        </button>
      </form>
    </section>
  )
}
