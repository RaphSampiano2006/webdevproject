import { useState } from 'react'
import { API } from './config.js'
import Header from './Header.jsx'
import Footer from './Footer.jsx'
import Home from './Home.jsx'
import Login from './Login.jsx'
import Signup from './Signup.jsx'
import Book from './Book.jsx'
import Announcements from './Announcements.jsx'
import Facilities from './Facilities.jsx'

function App() {
  const [page, setPage] = useState('home')

  // Get the logged-in user if there is one (so a refresh doesn't log you out)
  const [user, setUserState] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem('user'))
    } catch {
      return null
    }
  })

  // One function for both login and logout
  const setUser = (newUser) => {
    if (newUser) {
      sessionStorage.setItem('user', JSON.stringify(newUser))
    } else {
      // Logout: also delete the token on the server
      if (user && user.token) {
        fetch(`${API}/api/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${user.token}` },
        }).catch(() => {})
      }
      sessionStorage.removeItem('user')
    }
    setUserState(newUser)
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header setPage={setPage} user={user} setUser={setUser} />

      <main className="mx-auto w-full max-w-4xl flex-1 p-6">
        {page === 'home' && <Home user={user} setPage={setPage} />}
        {page === 'login' && <Login setUser={setUser} setPage={setPage} />}
        {page === 'signup' && <Signup setPage={setPage} />}
        {page === 'book' && <Book user={user} setUser={setUser} setPage={setPage} />}
        {page === 'facilities' && <Facilities user={user} setPage={setPage} />}
        {page === 'announcements' && <Announcements user={user} />}
        {page === 'advisories' && <Announcements user={user} type="advisory" />}
      </main>
  

      <Footer />
    </div>
  )
}

export default App