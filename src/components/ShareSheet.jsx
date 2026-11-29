import { useEffect, useState } from 'react'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import {
  setLinkView, getInvites, createInvite, deleteInvite, getMembers, setMemberRole, removeMember,
} from '../firebase/firestore'

const ROLES = [
  { id: 'viewer', label: 'Can view', hint: 'Looks through the album' },
  { id: 'contributor', label: 'Can add pages', hint: 'Adds pages and edits only their own' },
  { id: 'editor', label: 'Can edit everything', hint: 'Adds pages and edits every page, yours too' },
]

function siteBase() {
  return `${window.location.origin}${window.location.pathname}`
}

// Share a link: the phone's share menu where there is one, otherwise copy it.
async function shareOrCopy(url, title) {
  if (navigator.share) {
    try { await navigator.share({ title, url }); return 'shared' } catch (e) { if (e?.name === 'AbortError') return null }
  }
  try { await navigator.clipboard.writeText(url); return 'copied' } catch { return 'failed' }
}

export default function ShareSheet({ album, onClose, onAlbumUpdate }) {
  const [linkView, setLinkViewState] = useState(!!album.linkView)
  const [invites, setInvites] = useState([])
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const [flash, setFlash] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([getInvites(album.id), getMembers(album.id)])
      .then(([i, m]) => { setInvites(i); setMembers(m) })
      .catch(() => setError("Couldn't load who this is shared with."))
      .finally(() => setLoading(false))
  }, [album.id])

  function say(msg) {
    setFlash(msg)
    setTimeout(() => setFlash(f => (f === msg ? null : f)), 2500)
  }

  async function run(key, fn) {
    setBusy(key); setError(null)
    try { await fn() } catch { setError("That didn't save. Check your connection and try again.") }
    finally { setBusy(null) }
  }

  const albumUrl = `${siteBase()}#/${album.id}`

  async function toggleLink() {
    await run('link', async () => {
      await setLinkView(album.id, !linkView)
      setLinkViewState(!linkView)
      onAlbumUpdate?.({ ...album, linkView: !linkView })
    })
  }

  async function shareInvite(role) {
    await run(`inv-${role}`, async () => {
      let inv = invites.find(i => i.role === role)
      if (!inv) {
        inv = await createInvite(album.id, role)
        setInvites(prev => [...prev, inv])
      }
      const r = await shareOrCopy(`${siteBase()}#/join/${album.id}/${inv.id}/${role}`, album.title)
      if (r === 'copied') say('Invite link copied')
      else if (r === 'failed') setError("Couldn't copy the link on this device.")
    })
  }

  async function stopInvite(role) {
    await run(`stop-${role}`, async () => {
      const mine = invites.filter(i => i.role === role)
      await Promise.all(mine.map(i => deleteInvite(album.id, i.id)))
      setInvites(prev => prev.filter(i => i.role !== role))
      say('That invite link no longer works')
    })
  }

  async function changeRole(uid, role) {
    await run(`role-${uid}`, async () => {
      await setMemberRole(album.id, uid, role)
      setMembers(prev => prev.map(m => (m.id === uid ? { ...m, role } : m)))
    })
  }

  async function remove(uid) {
    await run(`rm-${uid}`, async () => {
      await removeMember(album.id, uid)
      setMembers(prev => prev.filter(m => m.id !== uid))
      onAlbumUpdate?.({ ...album, memberIds: (album.memberIds || []).filter(x => x !== uid) })
    })
  }

  return (
    <Sheet title="Share album" subtitle={album.title} onClose={onClose} className="max-h-[90dvh] overflow-y-auto">
      <div className="space-y-6 px-5 pb-6">
        {/* Anyone with the link */}
        <section>
          <SectionTitle>Anyone with the link</SectionTitle>
          <div className="flex items-center gap-3 rounded-2xl bg-white/[.05] p-3.5">
            <Icon name="link" size={20} className="shrink-0 text-brass-300" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-paper-100">Can view, no sign-in needed</p>
              <p className="text-xs text-paper-300/60">{linkView ? 'On. Anyone with the link can look.' : 'Off. Only people you invite can open it.'}</p>
            </div>
            <button type="button" role="switch" aria-checked={linkView} aria-label="Anyone with the link can view"
              onClick={toggleLink} disabled={busy === 'link'}
              className={`relative h-7 w-12 shrink-0 rounded-full transition ${linkView ? 'bg-brass-300' : 'bg-white/15'}`}>
              <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${linkView ? 'left-6' : 'left-1'}`} />
            </button>
          </div>
          {linkView && (
            <button type="button" className="btn btn-md btn-outline-dark mt-2 w-full"
              onClick={async () => { const r = await shareOrCopy(albumUrl, album.title); if (r === 'copied') say('Link copied') }}>
              <Icon name="share" size={18} />
              Share view link
            </button>
          )}
        </section>

        {/* Invites */}
        <section>
          <SectionTitle>Invite people</SectionTitle>
          <p className="-mt-1 mb-2.5 text-xs text-paper-300/60">They sign in with Google, then the album shows up for them.</p>
          <div className="space-y-2">
            {ROLES.map(r => {
              const live = invites.some(i => i.role === r.id)
              return (
                <div key={r.id} className="rounded-2xl bg-white/[.05] p-3.5">
                  <div className="flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-paper-100">{r.label}</p>
                      <p className="text-xs text-paper-300/60">{r.hint}</p>
                    </div>
                    <button type="button" className="btn btn-sm btn-brass shrink-0" disabled={loading || busy === `inv-${r.id}`} onClick={() => shareInvite(r.id)}>
                      <Icon name="share" size={16} />
                      {live ? 'Share' : 'Get link'}
                    </button>
                  </div>
                  {live && (
                    <button type="button" className="mt-2 text-xs text-paper-300/70 underline-offset-2 hover:underline" disabled={busy === `stop-${r.id}`} onClick={() => stopInvite(r.id)}>
                      Turn off this link
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* People */}
        <section>
          <SectionTitle>People</SectionTitle>
          {loading ? (
            <p className="text-sm text-paper-300/60">Loading…</p>
          ) : members.length === 0 ? (
            <p className="text-sm text-paper-300/60">No one else yet.</p>
          ) : (
            <ul className="space-y-2">
              {members.map(m => (
                <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-white/[.05] p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 text-sm font-semibold text-paper-100">
                    {m.photo ? <img src={m.photo} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : (m.name || '?')[0].toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-paper-100">{m.name || 'Someone'}</p>
                    <label className="sr-only" htmlFor={`role-${m.id}`}>What {m.name || 'they'} can do</label>
                    <select id={`role-${m.id}`} value={m.role} disabled={busy === `role-${m.id}`} onChange={e => changeRole(m.id, e.target.value)}
                      className="mt-0.5 rounded-lg border border-white/15 bg-night-800 px-2 py-1 text-xs text-paper-200">
                      {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                  </div>
                  <button type="button" className="icon-btn btn-ghost-dark shrink-0" aria-label={`Remove ${m.name || 'this person'}`} disabled={busy === `rm-${m.id}`} onClick={() => remove(m.id)}>
                    <Icon name="close" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {(error || flash) && (
          <p role="status" className={`text-sm ${error ? 'text-danger-400' : 'text-brass-200'}`}>{error || flash}</p>
        )}
      </div>
    </Sheet>
  )
}

function SectionTitle({ children }) {
  return <h3 className="mb-2 text-2xs font-semibold uppercase tracking-[.14em] text-paper-300/55">{children}</h3>
}
