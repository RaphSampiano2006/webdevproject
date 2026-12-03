import { useState } from 'react'
import { API } from './config.js'

function Login({ setUser, setPage }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (email.trim() === '' || password === '') {
      setError('Please enter your email and password.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()

      if (!res.ok) {
        setError(data.message || 'Login failed.')
      } else {
        // The user now includes barangay, district, and health center
        setUser({ ...data.user, token: data.token })
        setPage('home')
      }
    } catch {
      setError('Cannot reach the server. Is it running?')
    }
    setLoading(false)
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-2xl font-bold text-[#4A3B32]">Log In</h1>
      <p className="mt-1 text-sm text-[#786D5F]">Log in to book an appointment.</p>

      <form
        onSubmit={handleSubmit}
        className="mt-5 rounded-xl border border-[#786D5F] bg-white p-6"
      >
        <label className="block text-sm font-medium">
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2"
          />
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
          className="mt-5 w-full rounded-lg bg-[#4A3B32] py-2 font-semibold text-white hover:bg-[#786D5F] disabled:bg-gray-400"
        >
          {loading ? 'Logging in...' : 'Log In'}
        </button>
      </form>

      <p className="mt-4 text-center text-sm">
        No account yet?{' '}
        <button
          onClick={() => setPage('signup')}
          className="font-semibold text-[#B57C4C] hover:underline"
        >
          Sign up
        </button>
      </p>
    </div>
  )
}

export default Login