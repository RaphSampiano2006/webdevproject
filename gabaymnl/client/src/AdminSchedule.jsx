import { useState, useEffect } from 'react'
import { API } from './config.js'

// Mga araw ayon sa pagkakasunod sa form (day_of_week: 0 = Sunday ... 6 = Saturday)
const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
]
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// Tumatawag sa admin API kasama ang token
async function request(token, path, options = {}) {
  const res = await fetch(`${API}/api/admin${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
  })
  const data = await res.json()
  return { ok: res.ok, status: res.status, data }
}

function AdminSchedule({ token, onExpired }) {
  const [services, setServices] = useState([])
  const [schedule, setSchedule] = useState([])
  const [message, setMessage] = useState(null) // { type: 'ok' | 'error', text }

  // Laman ng form
  const [serviceId, setServiceId] = useState('')
  const [days, setDays] = useState([])
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('12:00')
  const [slotLimit, setSlotLimit] = useState(5)

  // Laman ng "Add new service"
  const [showNew, setShowNew] = useState(false)
  const [newName, setNewName] = useState('')
  const [newDesc, setNewDesc] = useState('')

  const loadAll = async () => {
    try {
      const [s, sch] = await Promise.all([
        request(token, '/services'),
        request(token, '/schedule'),
      ])
      if (s.status === 401 || sch.status === 401) return onExpired()
      if (s.ok) setServices(s.data.services)
      if (sch.ok) setSchedule(sch.data.schedule)
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const toggleDay = (value) => {
    setDays(days.includes(value) ? days.filter((d) => d !== value) : [...days, value])
  }

  const handleSave = async (e) => {
    e.preventDefault()
    setMessage(null)

    if (!serviceId) return setMessage({ type: 'error', text: 'Select a service.' })
    if (days.length === 0) return setMessage({ type: 'error', text: 'Select at least one day.' })
    if (endTime <= startTime) return setMessage({ type: 'error', text: 'End time must be later than start time.' })
    if (Number(slotLimit) < 1 || Number(slotLimit) > 50) return setMessage({ type: 'error', text: 'Slots per hour must be 1 to 50.' })

    try {
      const r = await request(token, '/schedule', {
        method: 'POST',
        body: JSON.stringify({
          serviceId: Number(serviceId),
          days,
          startTime,
          endTime,
          slotLimit: Number(slotLimit),
        }),
      })
      if (r.status === 401) return onExpired()
      if (!r.ok) return setMessage({ type: 'error', text: r.data.message })

      setMessage({ type: 'ok', text: 'Schedule saved.' })
      setDays([])
      loadAll()
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this schedule?')) return
    setMessage(null)
    try {
      const r = await request(token, `/schedule/${id}`, { method: 'DELETE' })
      if (r.status === 401) return onExpired()
      if (!r.ok) return setMessage({ type: 'error', text: r.data.message })

      setMessage({ type: 'ok', text: 'Schedule deleted.' })
      loadAll()
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
  }

  // Ilagay sa form ang laman ng row para ma-edit
  const handleEdit = (row) => {
    setServiceId(String(row.service_id))
    setDays([row.day_of_week])
    setStartTime(row.start_time.slice(0, 5))
    setEndTime(row.end_time.slice(0, 5))
    setSlotLimit(row.slot_limit)
    setMessage({ type: 'ok', text: 'Edit the values below, then press Save.' })
  }

  const handleAddService = async () => {
    setMessage(null)
    try {
      const r = await request(token, '/services', {
        method: 'POST',
        body: JSON.stringify({ name: newName, description: newDesc }),
      })
      if (r.status === 401) return onExpired()
      if (!r.ok) return setMessage({ type: 'error', text: r.data.message })

      await loadAll()
      setServiceId(String(r.data.id)) // piliin agad ang bagong serbisyo
      setNewName('')
      setNewDesc('')
      setShowNew(false)
      setMessage({ type: 'ok', text: 'Service added. You can now set its schedule.' })
    } catch {
      setMessage({ type: 'error', text: 'Cannot reach the server.' })
    }
  }

  const inputClass = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2'

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Service Schedule</h1>
      <p className="mt-1 text-sm text-[#786D5F]">
        Set which services your health center offers, on which days and hours.
      </p>

      {message && (
        <p className={`mt-4 rounded-lg p-3 text-sm ${message.type === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </p>
      )}

      {/* FORM */}
      <form onSubmit={handleSave} className="mt-5 rounded-xl border border-[#786D5F] bg-white p-5">
        <h2 className="font-semibold">Add or update a schedule</h2>

        <label className="mt-3 block text-sm font-medium">
          Service
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={inputClass}>
            <option value="">Select a service</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          onClick={() => setShowNew(!showNew)}
          className="rounded-md p-1 bg-[#786D5F] round-xl mt-2 text-sm font-semibold text-white hover:underline"
        >
          {showNew ? 'Cancel' : "Add a new service"}
        </button>

        {showNew && (
          <div className="mt-2 rounded-lg bg-white p-3">
            <label className="block text-sm font-medium">
              New service name
              <input value={newName} onChange={(e) => setNewName(e.target.value)} className={inputClass} />
            </label>
            <label className="mt-2 block text-sm font-medium">
              Description (optional)
              <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className={inputClass} />
            </label>
            <button
              type="button"
              onClick={handleAddService}
              className="mt-3 rounded-lg bg-[#4A3B32] px-4 py-2 text-sm font-semibold text-white hover:bg-[#786D5F]"
            >
              Add service
            </button>
            <p className="mt-2 text-xs text-[#786D5F]">
              New services are added to the shared list, so other health centers can use them too.
            </p>
          </div>
        )}

        <p className="mt-4 text-sm font-medium">Days</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {DAYS.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => toggleDay(d.value)}
              className={`rounded-lg border px-3 py-1 text-sm ${
                days.includes(d.value) ? 'border-[#786D5F] bg-[#786D5F] text-white' : 'border-gray-300 bg-white'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <label className="block text-sm font-medium">
            Start
            <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className={inputClass} />
          </label>
          <label className="block text-sm font-medium">
            End
            <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className={inputClass} />
          </label>
          <label className="block text-sm font-medium">
            Slots per hour
            <input type="number" min="1" max="50" value={slotLimit} onChange={(e) => setSlotLimit(e.target.value)} className={inputClass} />
          </label>
        </div>
        <p className="mt-1 text-xs text-[#786D5F]">
          Each slot is 1 hour. Example: 8:00 to 12:00 gives the 8, 9, 10, and 11 o'clock slots.
        </p>

        <button
          type="submit"
          className="mt-4 rounded-lg bg-[#786D5F] px-6 py-2 font-semibold text-white hover:bg-[#4A3B32]"
        >
          Save
        </button>
      </form>

      {/* CURRENT SCHEDULE */}
      <h2 className="mt-8 font-semibold">Current schedule</h2>
      {schedule.length === 0 ? (
        <p className="mt-2 text-sm text-[#786D5F]">No schedule yet. Residents cannot book until you add one.</p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#4A3B32] text-white">
              <tr>
                <th className="p-3 px-10">Service</th>
                <th className="p-3">Day</th>
                <th className="p-3">Time</th>
                <th className="p-3">Slots/hour</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {schedule.map((row) => (
                <tr key={row.id} className="border-t">
                  <td className="p-3 px-10">{row.service_name}</td>
                  <td className="p-3">{DAY_NAMES[row.day_of_week]}</td>
                  <td className="p-3">{row.start_time.slice(0, 5)} - {row.end_time.slice(0, 5)}</td>
                  <td className="p-3">{row.slot_limit}</td>
                  <td className="p-3 text-right">
                    <button onClick={() => handleEdit(row)} className="rounded-lg border border-[#786D5F] bg-[#F3ECE1] px-3 py-1.5 mr-3 text-xs font-semibold text-[#4A3B32] transition hover:bg-[#cdb891]/60">Edit</button>
                    <button onClick={() => handleDelete(row.id)} className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100">Delete</button>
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

export default AdminSchedule