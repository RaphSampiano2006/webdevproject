// Mga hakbang na ipapakita sa Home page
import heroBg from './assets/hero-bg.png'
const steps = [
  { number: 1, title: 'Select your barangay', text: 'Your assigned health center will automatically appear.' },
  { number: 2, title: 'Book your appointment now', text: 'Choose a service, date, and time. You will receive a schedule number.' },
  { number: 3, title: 'Explore other facilities', text: 'Find nearby clinics and public hospitals.' },
]
//ecru = #cdb891
//sandstone = #786D5F
//Kayumanggi Ochre: #B57C4C (Warm sun-baked earth)
//Terracotta Brick: #A84A32 (Spanish-colonial roof tiles)
//Alabaster Stucco: #F3ECE1 (Aged heritage walls)
//Antique Bronze: #4A3B32 (Wrought-iron gates and dark narra wood)
//Moss Stone: #6E735B (Weathered adobe walls)

function Home({ user, setPage }) {
  return (
    <div>
      {/* HERO */}
      <section className="relative min-h-[260px] overflow-hidden rounded-xl p-8 text-gray-900 sm:p-12">
        <img
          src={heroBg}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-[#cdb891]/65" />

        <div className="relative">
          <h1 className="-mb-1.5 -ml-1 text-4xl font-bold text-[#3B281E] drop-shadow-[0_1px_2px_rgba(255,255,255,0.8)]">
            Gabay Ng <span className="text-[#7A1C1C]">Maynila</span>
          </h1>
          <p className="mt-2 font-semibold text-base text-shadow-[0_1px_2px_rgba(255,255,255,0.8)] text-[#4A3B32]">
            Find out which health center you should visit and book your appointment
            online to reduce waiting times.
          </p>

          <div className="mt-5 flex gap-3">
            <button
              onClick={() => setPage(user ? 'book' : 'signup')}
              className="rounded-lg bg-[#4A3B32] px-4 py-2.5 font-semibold text-[#F3ECE1] shadow-sm transition hover:bg-[#3B281E]"
            >
              {user ? 'Mag-book ngayon' : 'Start'}
            </button>

            <button
              onClick={() => setPage('facilities')}
              className="-ml-0.5 rounded-lg border border-[#4A3B32] bg-[#F3ECE1]/85 px-3 py-2.5 font-semibold text-[#4A3B32] shadow-sm backdrop-blur-xs transition hover:bg-[#F3ECE1]"
            >
              View facilities
            </button>
          </div>
        </div>
      </section>

      {/* 3 STEPS */}
      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        {steps.map((step) => (
          <div key={step.number} className="rounded-xl border bg-white p-5 border-[#786D5F]">
            <p className="text-2xl font-bold text-[#4A3B32]">{step.number}</p>
            <h2 className="text-[#8B0000] mt-2 font-semibold">{step.title}</h2>
            <p className="mt-1 text-sm text-[#786D5F]">{step.text}</p>
          </div>
        ))}
      </section>

      {/* EMERGENCY NOTE */}
      <p className="mt-8 text-center text-sm text-[#8B0000]">
        This website is not a substitute for emergency services. In case of an emergency, call 911.
      </p>
    </div>
  )
}

export default Home