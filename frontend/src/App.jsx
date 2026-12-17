import { BrowserRouter, Navigate, NavLink, Route, Routes, useParams } from 'react-router-dom'

function GuestPage() {
  return (
    <Page
      eyebrow="GUEST"
      title="Your journey, together."
      description="Train updates and pickup details will appear here."
    >
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <p className="text-sm text-slate-400">NEXT STEP</p>
        <p className="mt-2 text-lg font-medium">Add your train details</p>
        <p className="mt-1 text-sm text-slate-400">Your coordinator will keep you posted.</p>
      </div>
    </Page>
  )
}

function CoordinatorPage() {
  return (
    <Page
      eyebrow="COORDINATOR"
      title="Keep everyone moving."
      description="Review pickup changes and keep the wedding party in sync."
    >
      <div className="rounded-2xl border border-dashed border-white/15 p-5 text-sm text-slate-400">
        Your pickup board will appear here.
      </div>
    </Page>
  )
}

function DriverPage() {
  const { id } = useParams()

  return (
    <Page
      eyebrow="DRIVER"
      title="The next pickup, made clear."
      description={`Driver ${id} · New jobs will appear here.`}
    >
      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-5">
        <p className="text-sm text-slate-400">YOUR JOB</p>
        <p className="mt-2 text-lg font-medium">No pickup assigned yet</p>
      </div>
    </Page>
  )
}

function Page({ eyebrow, title, description, children }) {
  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-10 pt-12">
      <p className="text-xs font-semibold tracking-[0.24em] text-amber-300">{eyebrow}</p>
      <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-white">{title}</h1>
      <p className="mt-3 text-sm leading-6 text-slate-400">{description}</p>
      <section className="mt-8">{children}</section>
    </main>
  )
}

function AppNavigation() {
  const linkClass = ({ isActive }) =>
    `rounded-full px-4 py-2 text-sm transition ${
      isActive ? 'bg-amber-300 text-slate-950' : 'text-slate-300 hover:bg-white/10'
    }`

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-950 text-white">
        <header className="mx-auto flex max-w-xl flex-col gap-5 px-5 pt-6">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-amber-300 text-lg font-bold text-slate-950">
              L
            </span>
            <div>
              <p className="font-semibold tracking-wide">Lene Aa Rahe Hain</p>
              <p className="text-xs text-slate-400">Wedding pickup coordination</p>
            </div>
          </div>
          <nav aria-label="Demo views" className="flex gap-2 overflow-x-auto">
            <NavLink className={linkClass} to="/guest">Guest</NavLink>
            <NavLink className={linkClass} to="/coordinator">Coordinator</NavLink>
            <NavLink className={linkClass} to="/driver/DRV01">Driver</NavLink>
          </nav>
        </header>
        <Routes>
          <Route path="/" element={<Navigate replace to="/guest" />} />
          <Route path="/guest" element={<GuestPage />} />
          <Route path="/coordinator" element={<CoordinatorPage />} />
          <Route path="/driver/:id" element={<DriverPage />} />
        </Routes>
        <footer className="mx-auto max-w-xl px-5 pb-8 text-xs text-slate-500">
          Starter interface · No live actions yet
        </footer>
      </div>
    </BrowserRouter>
  )
}

export default AppNavigation
