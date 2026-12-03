import heroBg from './assets/hero-bg2.png'
import logo from './assets/logo.png'

function Header({ setPage, user, setUser }) {
  return (
    <header className="shadow">
      
       <div 
       style={{ backgroundImage: `url(${heroBg})` }}
       className="relative flex h-10 w-full items-center justify-end overflow-hidden bg-[#4A3B32] px-6">
        
      <div className="absolute inset-0 bg-[#4A3B32]/70" />
      
      <div className="relative z-10 flex items-center gap-2">
        {user ? (
          <>
            <span className="text-shadow-xl text-sm text-[#F3ECE1]">{user.email}</span>
            <button
              onClick={() => { setUser(null); setPage('home') }}
              className="text-shadow-xl hover:text-[#F3ECE1] border border-[#cdb891] text-[#cdb891] px-2 rounded-full"
            >
              Log Out
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => setPage('login')}
              className="text-shadow-xl hover:text-[#F3ECE1] border border-[#cdb891] bg-[#cdb891] px-2 rounded-full"
            >
              Log In
            </button>
            <button
              onClick={() => setPage('signup')}
              className="text-shadow-xl hover:text-[#F3ECE1] border border-[#cdb891] text-[#cdb891] px-2 rounded-full"
            >
              Sign Up
            </button>
          </>
        )}
        </div>
      </div>
      <nav className="flex items-center justify-between">
        <button
          onClick={() => setPage('home')}
          className="ml-2 flex items-center gap-2 text-xl font-bold text-[#4A3B32]"
        >
          <img
            src={logo}
            alt="GMNL Logo"
            className="h-10 w-auto object-contain"
          />
          <span className="-ml-3">GMNL</span>
        </button>

        <ul className="flex gap-5">
          <li><button className="hover:text-[#CDB891]" onClick={() => setPage('home')} >Home</button></li>
          <li><button className="hover:text-[#CDB891]" onClick={() => setPage('book')}>Book Appointment</button></li>
          <li><button className="hover:text-[#CDB891]" onClick={() => setPage('facilities')}>Facilities</button></li>
           <li className="relative group">

            <button className="hover:text-[#CDB891] flex items-center gap-2 ">
              Announcements
              <span className="text-xs">▼</span>
            </button>

            {/* DROPDOWN MENU */}
            <div className="absolute right-0 top-full z-50 w-72 pt-3
              invisible opacity-0
              group-hover:visible group-hover:opacity-100
              group-focus-within:visible group-focus-within:opacity-100
              transition-all duration-200">

              <div className="rounded-xl bg-white p-3 shadow-xl border border-black">

                <button
                  onClick={() => setPage('announcements')}
                  className="block w-full rounded-lg p-3 text-left hover:bg-[#F8F5EF]"
                >
                  <h3 className="font-semibold text-black">
                    Latest Announcements
                  </h3>
                  <p className="text-sm text-gray-500">
                    View the hospital and health center updates.
                  </p>
                </button>

                <button
                  onClick={() => setPage('advisories')}
                  className="block w-full rounded-lg p-3 text-left hover:bg-[#F8F5EF]"
                >
                  <h3 className="font-semibold text-black">
                    Health Advisories
                  </h3>
                  <p className="text-sm text-gray-500">
                    Read important health reminders and advisories.
                  </p>
                </button>

              </div>
            </div>
          </li>
        </ul>
      </nav>
    </header>
  )
}

export default Header