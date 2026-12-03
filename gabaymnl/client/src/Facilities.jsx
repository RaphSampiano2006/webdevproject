
import { useState, useEffect } from 'react'
import { API } from './config.js'

// Mga pangalan ng araw. Ang index ay ang day_of_week: 0 = Sunday ... 6 = Saturday
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function formatTime(t) {
  const [h, m] = t.split(':').map(Number)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${suffix}`
}

function groupSchedule(rows) {
  const services = []
  rows.forEach((r) => {
    let svc = services.find((s) => s.name === r.service_name)

    if (!svc) {
      svc = { name: r.service_name, groups: [] }
      services.push(svc)
    }
    const key = `${r.start_time}-${r.end_time}`
    let group = svc.groups.find((g) => g.key === key)
    if (!group) {
      group = { key, start: r.start_time, end: r.end_time, days: [] }
      svc.groups.push(group)
    }
    group.days.push(r.day_of_week)
  })
  return services
}

function FacilityCard({ f, highlight }) {
  const hasAddress = f.address && f.address !== 'TBD'
  // Link sa Google Maps (walang kailangang i-install). Ang encodeURIComponent ay ginagawang ligtas ang text sa URL
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(f.name + ' ' + (f.address || ''))}`

  return (
    // Mas makapal ang border kung highlight (para sa designated center)
    <div className={`rounded-xl border bg-white p-4 ${highlight ? 'border-2 border-[#4A3B32]' : 'border-[#786D5F]'}`}>
      <h3 className="font-semibold text-[#4A3B32]">{f.name}</h3>
      <ul className="mt-2 space-y-1 text-sm text-[#786D5F]">
        {/* Kung may laman, ipakita. Kung wala (null), "Not available" para hindi blangko */}
        <li>Address: {hasAddress ? f.address : 'Not available'}</li>
        <li>Contact: {f.contact_no || 'Not available'}</li>
        <li>Hours: {f.hours || 'Not available'}</li>
      </ul>
      {/* Ipakita lang ang link kung may address. Ang target="_blank" ay nagbubukas sa bagong tab */}
      {hasAddress && (
        <a href={mapUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-semibold text-[#B57C4C] hover:underline">
          Open in Google Maps
        </a>
      )}
    </div>
  )
}

function Facilities({ user, setPage }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const query = user && user.barangayId ? `?barangayId=${user.barangayId}` : ''
    fetch(`${API}/api/facilities${query}`)
      .then((res) => res.json())
      .then((json) => setData(json))
      .catch(() => setError('Cannot load facilities. Is the server running?'))
  }, [])

  if (error) return <p className="text-red-600">{error}</p>
  if (!data) return <p className="text-[#786D5F]">Loading...</p>
  // Kung may error ang server (halimbawa 400 o 500), ipakita ang mensahe niya
  if (data.message) return <p className="text-red-600">{data.message}</p>

  const { center, schedule, otherCenters, hospitals } = data
  const services = groupSchedule(schedule)

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Health Facilities</h1>

      {/* 1. DESIGNATED HEALTH CENTER */}
      <h2 className="mt-6 font-semibold">Your health center</h2>
      {center ? (
        // May center: ipakita ang card at ang Book here
        <div className="mt-2 space-y-3">
          <FacilityCard f={center} highlight />
          <button
            onClick={() => setPage('book')}
            className="rounded-lg bg-[#4A3B32] px-5 py-2 text-sm font-semibold text-white hover:bg-[#786D5F]"
          >
            Book here
          </button>
        </div>
      ) : user ? (
        // Naka-login pero walang center ang barangay niya
        <p className="mt-2 text-sm text-[#786D5F]">No health center is assigned to your barangay yet.</p>
      ) : (
        // Hindi naka-login
        <div className="mt-2 rounded-xl border border-[#786D5F] bg-white p-4 text-sm">
          <p className="text-[#786D5F]">Log in to see the health center assigned to your barangay.</p>
          <button
            onClick={() => setPage('login')}
            className="mt-3 rounded-lg bg-[#4A3B32] px-4 py-2 font-semibold text-white hover:bg-[#786D5F]"
          >
            Log In
          </button>
        </div>
      )}

      {/* 2. MGA SERBISYO AT SCHEDULE (kung may center lang) */}
      {center && (
        <>
          <h2 className="mt-6 font-semibold">Services and schedule</h2>
          {services.length === 0 ? (
            <p className="mt-2 text-sm text-[#786D5F]">No services scheduled yet.</p>
          ) : (
            <ul className="mt-2 space-y-2 rounded-xl border border-[#786D5F] bg-white p-4 text-sm">
              {services.map((s) => (
                <li key={s.name}>
                  <span className="font-semibold text-[#4A3B32]">{s.name}</span>
                  {/* Isang linya kada grupo ng oras. Halimbawa: Tue, Thu - 8:00 AM to 12:00 PM */}
                  {s.groups.map((g) => (
                    <span key={g.key} className="block text-[#786D5F]">
                      {g.days.map((d) => DAY_SHORT[d]).join(', ')} &bull; {formatTime(g.start)} to {formatTime(g.end)}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {/* 3. IBANG HEALTH CENTER SA DISTRICT (kung may laman lang) */}
      {otherCenters.length > 0 && (
        <>
          <h2 className="mt-6 font-semibold">Other health centers in your district</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {otherCenters.map((c) => (
              <FacilityCard key={c.id} f={c} />
            ))}
          </div>
        </>
      )}

      {/* 4. PUBLIC HOSPITALS */}
      <h2 className="mt-6 font-semibold">Public hospitals</h2>
      <p className="mt-1 bg-[#cdb891] text-center text-s text-[#8B0000]">[ ⚠  FOR INFORMATION ONLY! APPOINTMENTS ARE BOOKED IN HEALTH CENTERS ⚠ ]</p>
      {hospitals.length === 0 ? (
        <p className="mt-2 text-sm text-[#786D5F]">No public hospitals listed yet.</p>
      ) : (
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          {hospitals.map((h) => (
            <FacilityCard key={h.id} f={h} />
          ))}
        </div>
      )}

      {/* 5. EMERGENCY NOTE */}
      <p className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        In case of an emergency, do not book an appointment. Call <strong>911</strong> or go to the nearest hospital.
      </p>
    </div>
  )
}

export default Facilities