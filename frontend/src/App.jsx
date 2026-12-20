import './roles.css'
import FogProvider from './components/FogProvider'
import FogLayer from './components/FogLayer'
import Landing from './pages/Landing'
import { Link, BrowserRouter, Route, Routes, useParams } from 'react-router-dom'
import AppShell from './components/AppShell'
import GuestPage from './pages/GuestPage'
import CoordinatorPage from './pages/CoordinatorPage'
import DriverPage from './pages/DriverPage'

export default function App() {
  return (
    <BrowserRouter>
      <FogProvider><FogLayer/><Routes>
        <Route path="/" element={<Landing/>}/>
        <Route element={<AppShell />}>

          <Route path="/guest" element={<GuestPage />} />
          <Route path="/coordinator" element={<CoordinatorPage />} />
          <Route path="/driver/:id" element={<DriverRoute />} />
          <Route
            path="*"
            element={
              <main id="main" className="page focused-page">
                <h1>Lost in the fog</h1>
                <p>That page doesn't exist.</p>
                <Link className="button primary" to="/">
                  Back to home
                </Link>
              </main>
            }
          />
        </Route>
      </Routes></FogProvider>
    </BrowserRouter>
  )
}

function DriverRoute() {
  const { id } = useParams()
  return <DriverPage key={id} />
}
