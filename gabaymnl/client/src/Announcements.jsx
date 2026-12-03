import { useState, useEffect } from 'react'
import { API } from './config.js'

const PAGE_SIZE = 5 // ilan ang ipapakita bawat "Show more"

function Announcements({ user, type = 'announcement' }) {
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // May designated health center ba ang user?
  const hasCenter = !!(user && user.centerId)

  const [filter, setFilter] = useState(hasCenter ? 'mine' : 'all')
  const [centerId, setCenterId] = useState('') // '' = lahat ng center sa napiling filter
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    fetch(`${API}/api/announcements?type=${type}`)
      .then((res) => res.json())
      .then((data) => setAnnouncements(data.announcements))
      .catch(() => setError('Cannot load announcements. Is the server running?'))
      .finally(() => setLoading(false))
  }, [type])

  // Sa center ba ng user ang post? Malapit ba (parehong district)?
  const isMine = (a) => hasCenter && a.facility_id === user.centerId
  const isNear = (a) =>
    !!(user && user.district) &&
    !isMine(a) &&
    (a.districts || '').split(',').includes(user.district)

  const matches = (a, f) => {
    if (f === 'mine') return isMine(a)
    if (f === 'near') return isNear(a)
    if (f === 'other') return !isMine(a)
    return true // 'all'
  }

  const filters = hasCenter
    ? [
        { id: 'mine', label: 'My health center' },
        { id: 'near', label: 'Near me' },
        { id: 'other', label: 'Other centers' },
        { id: 'all', label: 'All' },
      ]
    : [{ id: 'all', label: 'All' }]

  const changeFilter = (f) => {
    setFilter(f)
    setCenterId('')
    setVisible(PAGE_SIZE)
  }

    const openPost = (a) => {
    setSelected(a)
    window.scrollTo(0, 0)
  }

  // Mga announcement sa napiling filter
  const inGroup = announcements.filter((a) => matches(a, filter))

  // Listahan ng centers sa loob ng filter na iyon (para sa dropdown)
  const groupCenters = []
  inGroup.forEach((a) => {
    if (!groupCenters.some((c) => c.id === a.facility_id)) {
      groupCenters.push({ id: a.facility_id, name: a.facility_name })
    }
  })

  const filtered = centerId
    ? inGroup.filter((a) => a.facility_id === Number(centerId))
    : inGroup
  const shown = filtered.slice(0, visible)

  const noun = type === 'advisory' ? 'advisories' : 'announcements'
  const emptyText = {
    mine: 'Your health center has not posted anything yet.',
    near: `No ${noun} from other health centers in your district yet.`,
    other: `No ${noun} from other health centers yet.`,
    all: `No ${noun} yet.`,
  }[filter]

    // DETAIL VIEW: ang buong post
  if (selected) {
    return (
      <div className="mx-auto max-w-3xl">
        <button
          onClick={() => setSelected(null)}
          className="text-sm font-semibold text-[#B57C4C] hover:underline"
        >
          &larr; Back to announcements
        </button>

        <article className="mt-4 rounded-xl border border-[#786D5F] bg-white p-6">
          <p className="text-xs font-semibold text-[#B57C4C]">
            {selected.facility_name}
            {isMine(selected) && ' (your health center)'}
          </p>
          <h1 className="mt-2 text-2xl font-bold text-[#4A3B32]">{selected.title}</h1>
          <p className="mt-1 text-xs text-[#786D5F]">
            Posted {new Date(selected.created_at).toLocaleString('en-PH')}
          </p>
          <p className="mt-4 whitespace-pre-line text-sm leading-relaxed">{selected.content}</p>
        </article>
      </div>
    )
  }

  return (
    <div className="mx-auto min-h-[70vh] max-w-3xl">
      <h1 className="text-2xl font-bold text-[#4A3B32]">
        {type === 'advisory' ? 'Health Advisories' : 'Latest Announcements'}
      </h1>
     
      {hasCenter ? (
        <p className="mt-1 text-sm text-[#786D5F]">
          Your health center: <strong>{user.centerName}</strong> <span className="text-[#8B0000]">( District {parseInt(user.district)} )
            </span>
        </p>
      ) : (
        <p className="mt-1 text-sm text-[#786D5F]">
          {user
            ? 'No health center is assigned to your barangay yet.'
            : "Log in to see your own health center's posts first."}
        </p>
      )}

      {/* FILTER BUTTONS */}
      <div className="mt-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => changeFilter(f.id)}
            className={`rounded-full border px-3 py-1 text-sm ${
              filter === f.id
                ? 'border-[#4A3B32] bg-[#4A3B32] text-white'
                : 'border-[#786D5F] bg-white hover:bg-[#F3ECE1]'
            }`}
          >
            {f.label} ({announcements.filter((a) => matches(a, f.id)).length})
          </button>
        ))}
      </div>

      {/* PUMILI NG ISANG CENTER */}
      {groupCenters.length > 1 && (
        <select
          value={centerId}
          onChange={(e) => {
            setCenterId(e.target.value)
            setVisible(PAGE_SIZE)
          }}
          className="mt-3 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">All health centers in this filter</option>
          {groupCenters.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      )}

      {loading && <p className="mt-4 text-sm text-[#786D5F]">Loading...</p>}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!loading && !error && filtered.length === 0 && (
        <p className="mt-4 text-sm text-[#786D5F]">{emptyText}</p>
      )}

      <ul className="mt-4 space-y-3">
        {shown.map((a) => (
          <li key={a.id} className="rounded-xl border border-[#786D5F] bg-white p-4">
            <p className="text-base font-semibold text-[#B57C4C]">
              {a.facility_name}
              {isMine(a) && ' (your health center)'}
            </p>
            <h2 className="-mt-0.5 text-sm font-semibold text-[#4A3B32]">{a.title}</h2>
            <p className="text-xs text-[#786D5F]">{new Date(a.created_at).toLocaleString('en-PH')}</p>
                        <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm">{a.content}</p>
            <button
              onClick={() => openPost(a)}
              className="mt-3 rounded-lg border border-[#786D5F] px-4 py-1 text-sm font-semibold text-[#4A3B32] hover:bg-[#F3ECE1]"
            >
              View
            </button>
          </li>
        ))}
      </ul>

      {filtered.length > shown.length && (
        <button
          onClick={() => setVisible(visible + PAGE_SIZE)}
          className="mt-4 w-full rounded-lg border border-[#786D5F] bg-white py-2 text-sm font-semibold hover:bg-[#F3ECE1]"
        >
          Show more ({filtered.length - shown.length} left)
        </button>
      )}
    </div>
  )
}

export default Announcements