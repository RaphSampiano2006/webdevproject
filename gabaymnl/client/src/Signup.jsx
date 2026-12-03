import { useState, useEffect } from 'react'

const API = 'http://localhost:5000'

function Signup({ setPage }) {
  const [barangays, setBarangays] = useState([])
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    barangayId: '',
    consent: false,
  })
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)

  //get all barangays
  useEffect(() => {
    fetch(`${API}/api/barangays`)
      .then((res) => res.json())
      .then((data) => setBarangays(data.barangays))
      .catch(() => setError('Cannot load barangays. Is the server running?'))
  }, [])

  // Isang function para sa lahat ng input (gamit ang "name" ng input)
  const handleChange = (e) => {
    const { name, type, value, checked } = e.target
    setForm({ ...form, [name]: type === 'checkbox' ? checked : value })
  }

  // Hanapin ang napiling barangay para ipakita ang health center niya
  const selected = barangays.find((b) => b.id === Number(form.barangayId))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    // Mabilis na check bago ipadala sa server
    if (!form.fullName.trim() || !form.email.trim() || !form.barangayId) {
      setError('Please fill in all fields.')
      return
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (!form.consent) {
      setError('You must agree to the data privacy consent.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${API}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          barangayId: Number(form.barangayId),
          consent: form.consent,
        }),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.message || 'Something went wrong.')
      } else {
        setPage('login') 
      }
    } catch {
      setError('Cannot reach the server. Is it running?')
    }
    setLoading(false)
  }


  const inputClass = 'mt-1 w-full rounded-lg border border-gray-300 px-3 py-2'

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Sign Up</h1>
      <p className="mt-1 text-sm text-[#786D5F]">Create an account to book appointments.</p>

      <form onSubmit={handleSubmit} className="mt-5 rounded-xl border border-[#786D5F] bg-white p-6">
        <label className="block text-sm font-medium">
          Full name
          <input name="fullName" value={form.fullName} onChange={handleChange} className={inputClass} />
        </label>

        <label className="mt-4 block text-sm font-medium">
          Email
          <input type="email" name="email" value={form.email} onChange={handleChange} className={inputClass} />
        </label>

        <label className="mt-4 block text-sm font-medium">
          Password (at least 8 characters)
          <input type="password" name="password" value={form.password} onChange={handleChange} className={inputClass} />
        </label>

        <label className="mt-4 block text-sm font-medium">
          Barangay
          <select name="barangayId" value={form.barangayId} onChange={handleChange} className={inputClass}>
            <option value="">Select your barangay</option>
            {barangays.map((b) => (
              <option key={b.id} value={b.id}>
                Barangay {b.barangay_no}
              </option>
            ))}
          </select>
        </label>

        {selected && (
          <p className="mt-3 rounded-lg bg-[#F3ECE1] p-3 text-sm text-[#4A3B32]">
            Your nearest health center: <strong>{selected.center_name || 'Not assigned yet'}</strong>
          </p>
        )}

        <label className="mt-4 flex items-start gap-2 text-sm">
          <input type="checkbox" name="consent" checked={form.consent} onChange={handleChange} className="mt-1" />
          I agree to the use of my information for appointments, in accordance with the Data Privacy Act of 2012.
        </label>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-5 w-full rounded-lg bg-[#4A3B32] py-2 font-semibold text-white hover:bg-[#786D5F] disabled:bg-gray-400"
        >
          {loading ? 'Creating account...' : 'Sign Up'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm">
        Already have an account?{' '}
        <button onClick={() => setPage('login')} className="font-semibold text-[#B57C4C] hover:underline">
          Log in
        </button>
      </p>
    </div>
  )
}

export default Signup