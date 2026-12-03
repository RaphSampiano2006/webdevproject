import { useState, useEffect } from 'react'
import { API } from './config.js'
import heroBg from './assets/hero-bg.png'
import logo from './assets/logo.png'

function AdminLogin({ onLogin }) {
  const [centers, setCenters] = useState([])
  const [facilityId, setFacilityId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Kunin ang listahan ng health centers para sa dropdown
  useEffect(() => {
    fetch(`${API}/api/admin/centers`)
      .then((res) => res.json())
      .then((data) => setCenters(data.centers))
      .catch(() => setError('Cannot load health centers. Is the server running?'))
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!facilityId || !password) {
      setError('Select your health center and enter the password.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${API}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facilityId: Number(facilityId), password }),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.message || 'Login failed.')
      } else {
        onLogin(data.token) // ipapasa sa AdminApp
      }
    } catch {
      setError('Cannot reach the server. Is it running?')
    }
    setLoading(false)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3ECE1] p-6">
      <img
                src={heroBg}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />

      <div className="absolute inset-0 bg-[#F3ECE1]/80" />

      <div className="relative z-10 mx-auto w-full max-w-md">
        <img
            src={logo}
            alt="GMNL Logo"
            className="-mt-15 h-30 mx-auto w-50 object-contain drop-shadow-lg"
          />
        <h1 className="text-center drop-shadow-lg text-3xl font-bold text-[#4A3B32]">Gabay Ng Maynila</h1>
        <p className=" mt-1 text-center drop-shadow-lg text-lg text-[#0c3a96]">Health Center Staff Portal</p>

        <form onSubmit={handleSubmit} className="mt-5  rounded-xl border border-[#8B0000] bg-white p-6">
          <label className="block text-sm font-medium">
            Health center
            <select
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            >
              <option value="">Select your health center</option>
              {centers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>

          <label className="mt-4 block text-sm font-medium">
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
            />
          </label>

          {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 w-full rounded-lg bg-[#8B0000] py-2 font-semibold text-white hover:bg-[#786D5F] disabled:bg-gray-400"
          >
            {loading ? 'Logging in...' : 'Log In'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default AdminLogin