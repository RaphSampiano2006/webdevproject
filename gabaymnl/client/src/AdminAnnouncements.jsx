import { useState, useEffect } from 'react'
import { API } from './config.js'

// Tumatawag sa admin API kasama ang token
async function request(token, path, options = {}) {
  const res = await fetch(`${API}/api/admin${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
  const data = await res.json()
  return { ok: res.ok, status: res.status, data }
}

function AdminAnnouncements({ token, onExpired }) {
  const [announcements, setAnnouncements] = useState([])
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [postType, setPostType] = useState('') // 'announcement' o 'advisory'
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }
  const [posting, setPosting] = useState(false)

  const loadAnnouncements = async () => {
    try {
      const r = await request(token, '/announcements')
      if (r.status === 401) return onExpired()
      if (r.ok) setAnnouncements(r.data.announcements)
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
  }

  useEffect(() => {
    loadAnnouncements()
  }, [])

  const handlePost = async (e) => {
    e.preventDefault()
    setMessage(null)

    if (!postType) return setMessage({ type: 'error', text: 'Please select the type of your post.' })
    if (title.trim().length < 3) return setMessage({ type: 'error', text: 'Title must be at least 3 characters.' })
    if (!content.trim()) return setMessage({ type: 'error', text: 'Please write a message.' })

    setPosting(true)
    try {
      const r = await request(token, '/announcements', {
        method: 'POST',
        body: JSON.stringify({ title, content, type: postType }),
      })
      if (r.status === 401) return onExpired()
      if (!r.ok) {
        setMessage({ type: 'error', text: r.data.message })
      } else {
        setTitle('')
        setContent('')
        setPostType('') 
        setMessage({ type: 'ok', text: 'Announcement posted.' })
        loadAnnouncements()
      }
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
    setPosting(false)
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this announcement?')) return
    setMessage(null)
    try {
      const r = await request(token, `/announcements/${id}`, { method: 'DELETE' })
      if (r.status === 401) return onExpired()
      if (!r.ok) return setMessage({ type: 'error', text: r.data.message })

      setMessage({ type: 'ok', text: 'Announcement deleted.' })
      loadAnnouncements()
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
  }

  const inputClass = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2'

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Announcements</h1>
      <p className="mt-1 text-sm text-[#786D5F]">
        Post updates for residents, such as vaccination schedules or service changes.
      </p>

      {message && (
        <p className={`mt-4 rounded-lg p-3 text-sm ${message.type === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </p>
      )}

      <form onSubmit={handlePost} className="mt-5 rounded-xl border border-[#786D5F] bg-white p-5">
        <h2 className="font-semibold">New post</h2>

        <label className="mt-3 block text-sm font-medium">
          Type
          <select value={postType} onChange={(e) => setPostType(e.target.value)} className={inputClass}>
            <option value="" disabled>No option selected</option>
            <option value="announcement">Announcement (schedules, services, events)</option>
            <option value="advisory">Health advisory (health alerts and reminders)</option>
          </select>
        </label>

        <label className="mt-3 block text-sm font-medium">
          Title
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} className={inputClass} />
        </label>

        <label className="mt-3 block text-sm font-medium">
          Message / Body
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            maxLength={2000}
            rows={5}
            className={inputClass}
          />
        </label>
        <p className="mt-1 text-xs text-[#786D5F]">{content.length} / 2000</p>

        <button
          type="submit"
          disabled={posting}
          className="mt-3 rounded-lg bg-[#4A3B32] px-6 py-2 font-semibold text-white hover:bg-[#786D5F] disabled:bg-gray-400"
        >
          {posting ? 'Posting...' : 'Post'}
        </button>
      </form>

      <h2 className="mt-8 font-semibold">Your posted announcements</h2>
      {announcements.length === 0 ? (
        <p className="mt-2 text-sm text-[#786D5F]">Nothing posted yet.</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {announcements.map((a) => (
            <li key={a.id} className="rounded-xl border bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#4A3B32]">
                    <span className={`mr-2 rounded-full px-2 py-0.5 text-xs ${a.type === 'advisory' ? 'bg-red-100 text-red-700' : 'bg-[#F3ECE1] text-[#4A3B32]'}`}>
                      {a.type === 'advisory' ? 'Advisory' : 'Announcement'}
                    </span>
                    {a.title}
                  </h3>
                  <p className="text-xs text-[#786D5F]">{new Date(a.created_at).toLocaleString('en-PH')}</p>
                </div>
                <button onClick={() => handleDelete(a.id)} className="text-sm text-red-600 hover:underline">
                  Delete
                </button>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm">{a.content}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default AdminAnnouncements