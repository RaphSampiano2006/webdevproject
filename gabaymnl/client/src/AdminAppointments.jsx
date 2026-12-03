import { useState, useEffect } from 'react'
import { API } from './config.js'

// Tumatawag sa admin API kasama ang token
async function request(token, path, options = {}) {
  const res = await fetch(`${API}/api/admin${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
  let data = {}
  try {
    data = await res.json()
  } catch {
    // hindi JSON ang sagot
  }
  return { ok: res.ok, status: res.status, data }
}

const STATUS_STYLE = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-800',
  completed: 'bg-gray-200 text-gray-700',
  cancelled: 'bg-red-100 text-red-700',
  declined: 'bg-red-100 text-red-700',
}

const STATUSES = ['all', 'pending', 'approved', 'completed', 'cancelled', 'declined']
const WHEN = [
  { id: 'upcoming', label: 'Today & upcoming' },
  { id: 'past', label: 'Past' },
  { id: 'all', label: 'All dates' },
]

function formatDate(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  })
}

function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${suffix}`
}

function AdminAppointments({ token, onExpired, initialFilter }) {
  const [status, setStatus] = useState(initialFilter.status || 'all')
  const [when, setWhen] = useState(initialFilter.when || 'upcoming')
  const [date, setDate] = useState(initialFilter.date || '')

  const [appointments, setAppointments] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }
  const [busyId, setBusyId] = useState(null)

  const load = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ status, when })
      if (date) params.set('date', date)
      const r = await request(token, `/appointments?${params.toString()}`)
      if (r.status === 401) return onExpired()
      if (r.ok) {
        setAppointments(r.data.appointments)
      } else {
        setMessage({ type: 'error', text: r.data.message || 'Failed to load appointments.' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
    setLoading(false)
  }

  // I-load ulit tuwing magbabago ang filter
  useEffect(() => {
    load()
  }, [status, when, date])

  const changeStatus = async (a, newStatus, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return
    setBusyId(a.id)
    setMessage(null)
    try {
      const r = await request(token, `/appointments/${a.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ status: newStatus }),
      })
      if (r.status === 401) return onExpired()
      if (r.ok) {
        setMessage({ type: 'ok', text: `${a.schedule_no} is now ${newStatus}.` })
      } else {
        setMessage({ type: 'error', text: r.data.message || 'Could not update the appointment.' })
      }
      load()
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
    setBusyId(null)
  }

  const btn = 'rounded-lg px-3 py-1 text-xs font-semibold disabled:opacity-50'

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Appointments</h1>
      <p className="mt-1 text-sm text-[#786D5F]">Review requests and manage the appointments of your health center.</p>

      {/* FILTERS */}
      <div className="mt-4 flex flex-wrap gap-2">
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => setStatus(s)}
            className={`rounded-full border px-3 py-1 text-sm capitalize ${
              status === s ? 'border-[#4A3B32] bg-[#4A3B32] text-white' : 'border-[#786D5F] bg-white hover:bg-[#F3ECE1]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <select
          value={when}
          onChange={(e) => setWhen(e.target.value)}
          disabled={!!date}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm disabled:bg-gray-100"
        >
          {WHEN.map((w) => (
            <option key={w.id} value={w.id}>{w.label}</option>
          ))}
        </select>

        <label className="text-sm">
          Specific date:{' '}
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm"
          />
        </label>
        {date && (
          <button onClick={() => setDate('')} className="text-sm text-[#B57C4C] hover:underline">
            Clear date
          </button>
        )}
      </div>

      {message && (
        <p className={`mt-4 rounded-lg p-3 text-sm ${message.type === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </p>
      )}

      {/* LIST */}
      {loading ? (
        <p className="mt-4 text-sm text-[#786D5F]">Loading...</p>
      ) : appointments.length === 0 ? (
        <p className="mt-4 text-sm text-[#786D5F]">No appointments match these filters.</p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F3ECE1] text-[#4A3B32]">
              <tr>
                <th className="p-3">Schedule no.</th>
                <th className="p-3">Date and time</th>
                <th className="p-3">Resident</th>
                <th className="p-3">Service</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a.id} className="border-t align-top">
                  <td className="p-3 font-mono">{a.schedule_no}</td>
                  <td className="p-3">
                    {formatDate(a.appointment_date)}
                    <br />
                    <span className="text-[#786D5F]">{formatTime(a.time_slot)}</span>
                  </td>
                  <td className="p-3">
                    {a.full_name}
                    {a.barangay_no && <span className="block text-xs text-[#786D5F]">Barangay {a.barangay_no}</span>}
                  </td>
                  <td className="p-3">{a.service_name}</td>
                  <td className="p-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[a.status]}`}>
                      {a.status}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {a.status === 'pending' && !a.is_past && (
                        <button
                          disabled={busyId === a.id}
                          onClick={() => changeStatus(a, 'approved')}
                          className={`${btn} bg-[#4A3B32] text-white hover:bg-[#786D5F]`}
                        >
                          Approve
                        </button>
                      )}
                      {a.status === 'pending' && (
                        <button
                          disabled={busyId === a.id}
                          onClick={() => changeStatus(a, 'declined', `Decline ${a.schedule_no}?`)}
                          className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}
                        >
                          Decline
                        </button>
                      )}
                      {a.status === 'approved' && !a.is_future && (
                        <button
                          disabled={busyId === a.id}
                          onClick={() => changeStatus(a, 'completed')}
                          className={`${btn} bg-green-700 text-white hover:bg-green-800`}
                        >
                          Mark completed
                        </button>
                      )}
                      {a.status === 'approved' && (
                        <button
                          disabled={busyId === a.id}
                          onClick={() => changeStatus(a, 'cancelled', `Cancel ${a.schedule_no}? The resident will see it as cancelled.`)}
                          className={`${btn} border border-red-300 text-red-700 hover:bg-red-50`}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {appointments.length === 200 && (
        <p className="mt-2 text-xs text-[#786D5F]">Showing the first 200 results. Use the filters to narrow the list.</p>
      )}
    </div>
  )
}

export default AdminAppointments