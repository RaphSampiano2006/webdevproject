import { useState, useEffect } from 'react'
import { API } from './config.js'

const STATUS_STYLE = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-800',
  completed: 'bg-gray-200 text-gray-700',
  cancelled: 'bg-red-100 text-red-700',
  declined: 'bg-red-100 text-red-700',
}

// '08:00' -> '8:00 AM'
function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${suffix}`
}

function AdminDashboard({ token, onExpired, onOpenAppointments }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API}/api/admin/dashboard`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        if (res.status === 401) return onExpired()
        const json = await res.json()
        if (!res.ok) return setError(json.message || 'Failed to load the dashboard.')
        setData(json)
      } catch {
        setError('Cannot reach the server.')
      }
    }
    load()
  }, [])

  if (error) return <p className="text-red-600">{error}</p>
  if (!data) return <p className="text-[#786D5F]">Loading...</p>

  const { stats, todayList, today } = data

  const todayLabel = new Date(today + 'T00:00:00').toLocaleDateString('en-PH', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  })

  // Mga card sa itaas. Ang may "open" ay pwedeng i-click para pumunta sa listahan.
  const cards = [
    {
      label: 'Pending requests',
      value: stats.pending,
      hint: 'waiting for your approval',
      open: () => onOpenAppointments({ status: 'pending', when: 'upcoming' }),
      highlight: stats.pending > 0,
    },
    {
      label: "Today's appointments",
      value: stats.today,
      hint: `${stats.completedToday} completed`,
      open: () => onOpenAppointments({ status: 'all', when: 'upcoming', date: today }),
    },
    {
      label: 'Next 7 days',
      value: stats.next7,
      hint: 'pending and approved',
      open: () => onOpenAppointments({ status: 'all', when: 'upcoming' }),
    },
    {
      label: 'Registered residents',
      value: stats.residents,
      hint: 'in barangays served by your center',
    },
  ]

  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Dashboard</h1>
      <p className="mt-1 text-sm text-[#786D5F]">{todayLabel}</p>

      {stats.pending > 0 && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="text-sm text-amber-900">
            <strong>{stats.pending}</strong> appointment request{stats.pending > 1 ? 's are' : ' is'} waiting
            for your review.
          </p>
          <button
            onClick={() => onOpenAppointments({ status: 'pending', when: 'upcoming' })}
            className="rounded-lg bg-[#4A3B32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#786D5F]"
          >
            Review
          </button>
        </div>
      )}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const body = (
            <>
              <p className="text-sm text-[#786D5F]">{c.label}</p>
              <p className="mt-1 text-3xl font-bold text-[#4A3B32]">{c.value}</p>
              <p className="mt-1 text-xs text-[#786D5F]">{c.hint}</p>
            </>
          )
          const base = `rounded-xl border p-4 text-left ${c.highlight ? 'border-amber-300 bg-amber-50' : 'border-[#786D5F] bg-white'}`
          return c.open ? (
            <button key={c.label} onClick={c.open} className={`${base} hover:bg-[#F3ECE1]`}>
              {body}
            </button>
          ) : (
            <div key={c.label} className={base}>{body}</div>
          )
        })}
      </div>

      <h2 className="mt-8 font-semibold">Today's queue</h2>
      {todayList.length === 0 ? (
        <p className="mt-2 text-sm text-[#786D5F]">No appointments today.</p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F3ECE1] text-[#4A3B32]">
              <tr>
                <th className="p-3">Time</th>
                <th className="p-3">Schedule no.</th>
                <th className="p-3">Resident</th>
                <th className="p-3">Service</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {todayList.map((a) => (
                <tr key={a.id} className="border-t">
                  <td className="p-3">{formatTime(a.time_slot)}</td>
                  <td className="p-3 font-mono">{a.schedule_no}</td>
                  <td className="p-3">{a.full_name}</td>
                  <td className="p-3">{a.service_name}</td>
                  <td className="p-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[a.status]}`}>
                      {a.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export default AdminDashboard