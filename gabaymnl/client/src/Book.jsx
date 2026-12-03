import { useState, useEffect } from 'react'
import { API } from './config.js'

// Tumatawag sa appointments API kasama ang token ng user
async function request(token, path, options = {}) {
  const res = await fetch(`${API}/api/appointments${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
  let data = {}
  try {
    data = await res.json()
  } catch {
    // hindi JSON ang sagot (halimbawa 404), kaya walang laman ang data
  }
  return { ok: res.ok, status: res.status, data }
}

// '2026-11-24' -> 'Tue, Nov 24, 2026'
function formatDate(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-PH', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  })
}

// '08:00' -> '8:00 AM'
function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${suffix}`
}

const STATUS_STYLE = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-800',
  completed: 'bg-gray-200 text-gray-700',
  cancelled: 'bg-red-100 text-red-700',
  declined: 'bg-red-100 text-red-700',
}

// Itsura ng mga pindutan sa pagpili
const chip = (active, disabled) =>
  `rounded-lg border px-3 py-2 text-sm ${
    disabled
      ? 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400'
      : active
        ? 'border-[#4A3B32] bg-[#4A3B32] text-white'
        : 'border-[#786D5F] bg-white hover:bg-[#F3ECE1]'
  }`

function Book({ user, setUser, setPage }) {
  const token = user ? user.token : null

  const [options, setOptions] = useState(null) // { center, services }
  const [mine, setMine] = useState([]) // mga appointment ko
  const [loading, setLoading] = useState(true)

  const [serviceId, setServiceId] = useState(null)
  const [date, setDate] = useState('')
  const [slots, setSlots] = useState([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [time, setTime] = useState('')

  const [ticket, setTicket] = useState(null) // resulta ng matagumpay na booking
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }
  const [booking, setBooking] = useState(false)

  // Nag-expire ang session: ibalik sa login
  const expired = () => {
    setUser(null)
    setPage('login')
  }

  const loadMine = async () => {
    const r = await request(token, '/mine')
    if (r.status === 401) return expired()
    if (r.ok) setMine(r.data.appointments)
  }

  const loadAll = async () => {
    try {
      const [o, m] = await Promise.all([request(token, '/options'), request(token, '/mine')])
      if (o.status === 401 || m.status === 401) return expired()
      if (o.ok) setOptions(o.data)
      else setMessage({ type: 'error', text: o.data.message || `Could not load booking options (error ${o.status}).` })
      if (m.ok) setMine(m.data.appointments)
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server. Is it running?' })
    }
    setLoading(false)
  }

  const loadSlots = async (sid, d) => {
    setSlotsLoading(true)
    try {
      const r = await request(token, `/slots?serviceId=${sid}&date=${d}`)
      if (r.status === 401) return expired()
      setSlots(r.ok ? r.data.slots : [])
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
    setSlotsLoading(false)
  }

  useEffect(() => {
    if (token) loadAll()
    else setLoading(false)
  }, [])

  // Hindi pa naka-login
  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-[#786D5F] bg-white p-6 text-center">
        <h1 className="text-xl font-bold text-[#4A3B32]">Log in to book an appointment</h1>
        <p className="mt-2 text-sm text-[#786D5F]">
          You need an account so we can send you to your barangay's health center.
        </p>
        <div className="mt-4 flex justify-center gap-3">
          <button
            onClick={() => setPage('login')}
            className="rounded-lg bg-[#4A3B32] px-5 py-2 font-semibold text-white hover:bg-[#786D5F]"
          >
            Log In
          </button>
          <button
            onClick={() => setPage('signup')}
            className="rounded-lg border border-[#786D5F] px-5 py-2 font-semibold text-[#4A3B32] hover:bg-[#F3ECE1]"
          >
            Sign Up
          </button>
        </div>
      </div>
    )
  }

  if (loading) {
    return <p className="text-[#786D5F]">Loading...</p>
  }

  const service = options && options.services.find((s) => s.id === serviceId)

  const pickService = (id) => {
    setServiceId(id)
    setDate('')
    setTime('')
    setSlots([])
    setTicket(null)
    setMessage(null)
  }

  const pickDate = (d) => {
    setDate(d)
    setTime('')
    setMessage(null)
    loadSlots(serviceId, d)
  }

  const handleBook = async () => {
    setBooking(true)
    setMessage(null)
    try {
      const r = await request(token, '', {
        method: 'POST',
        body: JSON.stringify({ serviceId, date, time }),
      })
      if (r.status === 401) return expired()

      if (!r.ok) {
        setMessage({ type: 'error', text: r.data.message })
        if (r.status === 409) {
          setTime('')
          loadSlots(serviceId, date) // i-refresh ang mga bakante
        }
      } else {
        setTicket(r.data.appointment)
        setServiceId(null)
        setDate('')
        setTime('')
        setSlots([])
        loadMine()
        window.scrollTo(0, 0)
      }
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
    setBooking(false)
  }

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this appointment?')) return
    setMessage(null)
    try {
      const r = await request(token, `/${id}/cancel`, { method: 'POST' })
      if (r.status === 401) return expired()
      if (!r.ok) return setMessage({ type: 'error', text: r.data.message })

      setMessage({ type: 'ok', text: 'Appointment cancelled.' })
      setTicket(null)
      loadMine()
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
  }

  const center = options && options.center

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Book an Appointment</h1>

      {center && (
        <p className="mt-1 text-sm text-[#786D5F]">
          Your health center: <strong className="text-[#8B0000] text-base ">{center.name}</strong>
        </p>
      )}
      {options && !center && (
        <p className="mt-1 text-sm text-red-600">No health center is assigned to your barangay yet.</p>
      )}

      {message && (
        <p className={`mt-4 rounded-lg p-3 text-sm ${message.type === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </p>
      )}

      {/* TICKET */}
      {ticket && (
        <section className="mt-5 rounded-xl border-2 border-[#4A3B32] bg-white p-6 text-center">
          <p className="text-sm text-[#786D5F]">Appointment requested! Your schedule number:</p>
          <p className="mt-1 font-mono text-3xl font-bold text-[#4A3B32]">{ticket.scheduleNo}</p>
          <p className="mt-2 text-sm">
            {ticket.serviceName} &bull; {formatDate(ticket.date)} &bull; {formatTime(ticket.time)}
          </p>
          <p className="text-sm text-[#786D5F]">{ticket.centerName}</p>
          <p className="mt-3 inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
            Pending approval
          </p>
          <p className="mt-3 text-xs text-[#786D5F]">
            The health center will review your request. Please bring a valid ID (and your Senior/PWD ID or
            maternity record, if it applies).
          </p>
        </section>
      )}

      {/* BOOKING FORM */}
      {center && options.services.length === 0 && (
        <p className="mt-5 rounded-lg bg-[#F3ECE1] p-4 text-sm text-[#4A3B32]">
          Your health center has not set up its schedule yet. Please check back later.
        </p>
      )}

      {center && options.services.length > 0 && (
        <section className="mt-5 space-y-5 rounded-xl border border-[#786D5F] bg-white p-5">
          <div>
            <h2 className="font-semibold">1. Choose a service</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {options.services.map((s) => (
                <button key={s.id} onClick={() => pickService(s.id)} className={chip(serviceId === s.id)}>
                  {s.name}
                </button>
              ))}
            </div>
            {service && service.description && (
              <p className="mt-2 text-xs text-[#786D5F]">{service.description}</p>
            )}
          </div>

          {service && (
            <div>
              <h2 className="font-semibold">2. Choose a date</h2>
              {service.dates.length === 0 ? (
                <p className="mt-2 text-sm text-[#786D5F]">No available dates in the next 30 days.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {service.dates.map((d) => (
                    <button key={d} onClick={() => pickDate(d)} className={chip(date === d)}>
                      {formatDate(d)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {date && (
            <div>
              <h2 className="font-semibold">3. Choose a time</h2>
              {slotsLoading ? (
                <p className="mt-2 text-sm text-[#786D5F]">Loading times...</p>
              ) : slots.length === 0 ? (
                <p className="mt-2 text-sm text-[#786D5F]">No times available on this date.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {slots.map((s) => (
                    <button
                      key={s.time}
                      disabled={s.remaining === 0}
                      onClick={() => setTime(s.time)}
                      className={chip(time === s.time, s.remaining === 0)}
                    >
                      {formatTime(s.time)}
                      <span className="ml-1 text-xs opacity-75">
                        {s.remaining === 0 ? '(full)' : `(${s.remaining} left)`}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {time && (
            <div className="rounded-lg bg-[#F3ECE1] p-3 text-sm text-[#4A3B32]">
              You are booking <strong>{service.name}</strong> on <strong>{formatDate(date)}</strong> at{' '}
              <strong>{formatTime(time)}</strong> at {center.name}.
            </div>
          )}

          <button
            onClick={handleBook}
            disabled={!time || booking}
            className="w-full rounded-lg bg-[#4A3B32] py-2 font-semibold text-white hover:bg-[#786D5F] disabled:cursor-not-allowed disabled:bg-gray-300"
          >
            {booking ? 'Booking...' : 'Confirm appointment'}
          </button>
          <p className="text-xs text-[#786D5F]">
            You can book from tomorrow up to 30 days ahead. Your request stays pending until the health
            center approves it.
          </p>
        </section>
      )}

      {/* MY APPOINTMENTS */}
      <h2 className="mt-8 font-semibold">My appointments</h2>
      {mine.length === 0 ? (
        <p className="mt-2 text-sm text-[#786D5F]">You have no appointments yet.</p>
      ) : (
        <ul className="mt-2 space-y-3">
          {mine.map((a) => (
            <li key={a.id} className="rounded-xl border bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono font-semibold text-[#4A3B32]">{a.schedule_no}</p>
                  <p className="mt-1 text-sm">{a.service_name}</p>
                  <p className="text-sm text-[#786D5F]">
                    {formatDate(a.appointment_date)} &bull; {formatTime(a.time_slot)}
                  </p>
                  <p className="text-xs text-[#786D5F]">{a.center_name}</p>
                </div>
                <div className="text-right">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[a.status]}`}>
                    {a.status}
                  </span>
                  {!!a.can_cancel && (
                    <button
                      onClick={() => handleCancel(a.id)}
                      className="mt-3 block w-full text-sm text-red-600 hover:underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default Book