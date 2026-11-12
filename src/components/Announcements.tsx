import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentAnnouncements, timeAgo, type Announcement } from '../lib/announcements'
import { isVisibleTo, sportNames, useSports, type Sport } from '../lib/sports'
import { formatShort } from '../lib/dates'
import { IconX } from './Icons'

// Web links in a post become tappable; everything else is plain text.
const URL_RE = /(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g
function withLinks(text: string): ReactNode {
  return text.split(URL_RE).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer noopener">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

function announcementMeta(a: Announcement, sports: Sport[] | null, opts: { until?: boolean } = {}): string {
  const names = sportNames(sports, a.sport_ids)
  const parts = [a.author_name || 'Coach', names.length ? names.join(', ') : 'Everyone', timeAgo(a.created_at)]
  if (opts.until) parts.push(a.show_until ? `shows through ${formatShort(a.show_until)}` : 'until removed')
  return parts.join(' · ')
}

export function AnnouncementCard({
  a,
  sports,
  until,
  action,
}: {
  a: Announcement
  sports: Sport[] | null
  until?: boolean
  action?: ReactNode
}) {
  return (
    <article className="notice">
      <div className="notice-text">
        <p className="notice-body">{withLinks(a.body)}</p>
        <p className="notice-meta">{announcementMeta(a, sports, { until })}</p>
      </div>
      {action}
    </article>
  )
}

/** Pinned to the top of the workout screen: what's current for this person's sports. */
export default function AnnouncementBoard({
  uid,
  today,
  sportIds,
  canPost,
}: {
  uid: string
  today: string
  sportIds: string[]
  canPost: boolean
}) {
  const sports = useSports()
  const { items, hide } = useCurrentAnnouncements(uid, today)
  const mine = items.filter((a) => isVisibleTo(a.sport_ids, sportIds))
  if (!mine.length && !canPost) return null
  return (
    <section className="notices" aria-label="Announcements">
      {mine.map((a) => (
        <AnnouncementCard
          key={a.id}
          a={a}
          sports={sports}
          action={
            <button className="notice-x" onClick={() => hide(a.id)} aria-label="Hide this announcement">
              <IconX />
            </button>
          }
        />
      ))}
      {canPost && (
        <Link to="/admin/announcements" className="btn-link notice-post">
          Post an announcement
        </Link>
      )}
    </section>
  )
}
