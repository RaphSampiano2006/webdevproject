import { useState, useEffect } from 'react'
import { API } from './config.js'
import AdminLogin from './AdminLogin.jsx'
import AdminSchedule from './AdminSchedule.jsx'
import AdminAnnouncements from './AdminAnnouncements.jsx'
import AdminDashboard from './AdminDashboard.jsx'
import AdminAppointments from './AdminAppointments.jsx'

const menu = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'schedule', label: 'Service Schedule' },
  { id: 'announcements', label: 'Announcements & Advisories' },
]

function AdminApp() {
  const [token, setToken] = useState(sessionStorage.getItem('adminToken'))
  const [facility, setFacility] = useState(null)
  const [checking, setChecking] = useState(!!sessionStorage.getItem('adminToken'))
  const [page, setPage] = useState('dashboard')


  const [apptFilter, setApptFilter] = useState({ status: 'all', when: 'upcoming' })
  const goToAppointments = (filter) => {
    setApptFilter(filter)
    setPage('appointments')
  }

  const handleLogout = () => {
    if (token) {
      fetch(`${API}/api/admin/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {})
    }
    sessionStorage.removeItem('adminToken')
    setToken(null)
    setFacility(null)
    setPage('dashboard')
  }

  const handleLogin = (newToken) => {
    sessionStorage.setItem('adminToken', newToken)
    setChecking(true)
    setToken(newToken)
  }

  // Kapag may token, tanungin ang server kung valid pa at kung anong center ito
  useEffect(() => {
    if (!token) return
    fetch(`${API}/api/admin/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setFacility(data.facility))
      .catch(() => handleLogout())
      .finally(() => setChecking(false))
  }, [token])

  if (checking) {
    return <p className="p-6 text-[#786D5F]">Loading...</p>
  }

  if (!token || !facility) {
    return <AdminLogin onLogin={handleLogin} />
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* TOP BAR */}
      <header className="flex items-center justify-between bg-[#4A3B32] px-6 py-3 text-white">
        <div>
          <p className="text-xs text-[#cdb891]">Gabay Ng Maynila - Staff Portal</p>
          <p className="font-bold">{facility.name}</p>
        </div>
        <button
          onClick={handleLogout}
          className="hover:text-[#F3ECE1] border border-[#cdb891] text-[#cdb891] px-2 rounded-full"
        >
          Log Out
        </button>
      </header>

      <div className="flex">
        {/* SIDEBAR */}
        <nav className="min-h-[calc(100vh-56px)] w-52 border-r bg-white p-3">
          {menu.map((m) => (
            <button
              key={m.id}
              onClick={() => (m.id === 'appointments' ? goToAppointments({ status: 'all', when: 'upcoming' }) : setPage(m.id))}
              className={`mb-1 block w-full rounded-lg px-3 py-2 text-left text-sm ${
                page === m.id ? 'bg-[#F3ECE1] font-semibold text-[#4A3B32]' : 'hover:bg-gray-100'
              }`}
            >
              {m.label}
            </button>
          ))}
        </nav>

        {/* DITO LALABAS ANG PAGE NA NAPILI */}
        <main className="flex-1 p-6">
          {page === 'dashboard' && (
            <AdminDashboard token={token} onExpired={handleLogout} onOpenAppointments={goToAppointments} />
          )}
          {page === 'appointments' && (
            <AdminAppointments
              key={JSON.stringify(apptFilter)}
              token={token}
              onExpired={handleLogout}
              initialFilter={apptFilter}
            />
          )}
          {page === 'schedule' && <AdminSchedule token={token} onExpired={handleLogout} />}
          {page === 'announcements' && <AdminAnnouncements token={token} onExpired={handleLogout} />}
        </main>
      </div>
    </div>
  )
}

export default AdminApp