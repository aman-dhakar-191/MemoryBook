import { useEffect, useState } from 'react'
import Sheet from '../ui/Sheet'
import Icon from '../ui/Icon'
import {
  setLinkView, getMembers, setMemberRole, removeMember,
  getShares, shareWithEmail, setShareRole, unshareEmail, normalEmail, looksLikeEmail, myEmail,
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
  const [shares, setShares] = useState([])
  const [members, setMembers] = useState([])
  const [email, setEmail] = useState('')
  const [newRole, setNewRole] = useState('viewer')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(null)
  const [flash, setFlash] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    Promise.all([getShares(album.id), getMembers(album.id)])
      .then(([sh, m]) => { setShares(sh); setMembers(m) })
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

  async function addPerson(e) {
    e.preventDefault()
    const addr = normalEmail(email)
    if (!looksLikeEmail(addr)) { setError('That doesn\'t look like an email address.'); return }
    if (addr === myEmail()) { setError("That's your own email. You already own this album."); return }
    await run('add', async () => {
      const sh = await shareWithEmail(album.id, addr, newRole)
      setShares(prev => [...prev.filter(x => x.id !== addr), sh])
      onAlbumUpdate?.({ ...album, sharedEmails: [...new Set([...(album.sharedEmails || []), addr])] })
      setEmail('')
      say(`Shared with ${addr}`)
    })
  }

  async function changeShareRole(addr, role) {
    await run(`srole-${addr}`, async () => {
      await setShareRole(album.id, addr, role)
      setShares(prev => prev.map(x => (x.id === addr ? { ...x, role } : x)))
    })
  }

  async function unshare(addr) {
    await run(`srm-${addr}`, async () => {
      await unshareEmail(album.id, addr)
      setShares(prev => prev.filter(x => x.id !== addr))
      onAlbumUpdate?.({ ...album, sharedEmails: (album.sharedEmails || []).filter(x => x !== addr) })
    })
  }

  async function sendLink() {
    const r = await shareOrCopy(albumUrl, album.title)
    if (r === 'copied') say('Album link copied')
    else if (r === 'failed') setError("Couldn't copy the link on this device.")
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
              <p className="text-xs text-paper-300/60">{linkView ? 'On. Anyone with the link can look.' : 'Off. Only people you add below can open it.'}</p>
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

        {/* Share by email */}
        <section>
          <SectionTitle>Share with people</SectionTitle>
          <p className="-mt-1 mb-2.5 text-xs text-paper-300/60">Add their Google email. Only that account can open it, after they sign in.</p>
          <form onSubmit={addPerson} className="space-y-2 rounded-2xl bg-white/[.05] p-3.5">
            <label className="sr-only" htmlFor="share-email">Their email</label>
            <input id="share-email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
              placeholder="name@gmail.com" value={email} onChange={e => setEmail(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-night-800 px-3 py-2.5 text-sm text-paper-100 placeholder:text-paper-300/40" />
            <div className="flex gap-2">
              <label className="sr-only" htmlFor="share-role">What they can do</label>
              <select id="share-role" value={newRole} onChange={e => setNewRole(e.target.value)}
                className="min-w-0 flex-1 rounded-xl border border-white/15 bg-night-800 px-2 py-2 text-sm text-paper-200">
                {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
              </select>
              <button type="submit" className="btn btn-md btn-brass shrink-0" disabled={loading || busy === 'add' || !email.trim()}>
                {busy === 'add' ? 'Adding…' : 'Add'}
              </button>
            </div>
            <p className="text-xs text-paper-300/60">{ROLES.find(r => r.id === newRole)?.hint}</p>
          </form>
          <button type="button" className="btn btn-md btn-outline-dark mt-2 w-full" onClick={sendLink}>
            <Icon name="share" size={18} />
            Send them the album link
          </button>
        </section>

        {/* People */}
        <section>
          <SectionTitle>People</SectionTitle>
          {loading ? (
            <p className="text-sm text-paper-300/60">Loading…</p>
          ) : members.length === 0 && shares.length === 0 ? (
            <p className="text-sm text-paper-300/60">No one else yet.</p>
          ) : (
            <ul className="space-y-2">
              {shares.map(x => (
                <li key={x.id} className="flex items-center gap-3 rounded-2xl bg-white/[.05] p-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-semibold text-paper-100">
                    {x.id[0].toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-paper-100">{x.id}</p>
                    <label className="sr-only" htmlFor={`srole-${x.id}`}>What {x.id} can do</label>
                    <select id={`srole-${x.id}`} value={x.role} disabled={busy === `srole-${x.id}`} onChange={e => changeShareRole(x.id, e.target.value)}
                      className="mt-0.5 rounded-lg border border-white/15 bg-night-800 px-2 py-1 text-xs text-paper-200">
                      {ROLES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
                    </select>
                  </div>
                  <button type="button" className="icon-btn btn-ghost-dark shrink-0" aria-label={`Stop sharing with ${x.id}`} disabled={busy === `srm-${x.id}`} onClick={() => unshare(x.id)}>
                    <Icon name="close" size={18} />
                  </button>
                </li>
              ))}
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
