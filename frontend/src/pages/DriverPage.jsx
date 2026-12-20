import { useCallback, useState } from 'react'
import {
  ArrowRight,
  CarFront,
  Check,
  Clock3,
  RefreshCw,
  UsersRound,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api'
import { usePolling } from '../hooks/usePolling'
import { formatDate, formatTime } from '../format'
import { ErrorMessage, LoadingState, StatusBadge } from '../components/Feedback'

export default function DriverPage() {
  const { id } = useParams()
  const loader = useCallback(
    async (signal) => {
      const [driver, board] = await Promise.all([
        api.driver(id, signal),
        api.board(signal),
      ])
      return { driver, board }
    },
    [id],
  )
  const { data, error, loading, refresh } = usePolling(loader)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  const trips = data
    ? [...data.driver.trips].sort(
        (a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt),
      )
    : []
  const next = trips.find((t) => t.status !== 'started')
  const started = trips.filter((t) => t.status === 'started')
  async function start() {
    setBusy(true)
    setProblem(null)
    try {
      await api.start(next.id)
      await refresh()
    } catch (error) {
      setProblem(error)
      if (error.status === 409) await refresh()
    } finally {
      setBusy(false)
    }
  }
  function names(trip) {
    const raw = data.board.currentPlan.trips.find(
      (t) => t.id === trip.id && t.carId === id && t.pickupAt === trip.pickupAt,
    )
    return (
      <ul className="driver-guests">
        {trip.guests.map((name, i) => {
          const guest = raw
            ? data.board.guests.find((g) => g.id === raw.guestIds[i])
            : null
          return (
            <li key={`${name}-${i}`}>
              <span>{name}</span>
              {guest?.isElder && <span className="elder">Elder</span>}
            </li>
          )
        })}
      </ul>
    )
  }
  return (
    <main id="main" className="page driver-page">
      <p className="eyebrow">YOUR PICKUPS</p>
      <div className="driver-heading">
        <div>
          <h1>
            {data
              ? 'Hello, ' + data.driver.driverName.split(' ')[0]
              : 'Driver pickup desk'}
          </h1>
          <p className="muted">Car {id} · Approved jobs only</p>
        </div>
        <span className="driver-car">
          <CarFront size={28} />
        </span>
      </div>
      <div className="driver-switcher" aria-label="Choose demo car">
        {(data?.board.cars ?? [{ id: 'C1' }, { id: 'C2' }, { id: 'C3' }]).map(
          (car) => (
            <Link
              key={car.id}
              className={car.id === id ? 'selected' : ''}
              to={`/driver/${car.id}`}
            >
              {car.id}
            </Link>
          ),
        )}
      </div>
      <ErrorMessage error={error} onRetry={refresh} />
      <ErrorMessage error={problem} />
      {loading && <LoadingState />}
      {data && (
        <>
          {next ? (
            <section className="next-pickup">
              <div className="next-label">
                <span className="eyebrow">NEXT STATION PICKUP</span>
                <StatusBadge />
              </div>
              <time className="large-time" dateTime={next.pickupAt}>
                {formatTime(next.pickupAt)}
              </time>
              <p className="muted">
                {formatDate(next.pickupAt)} · India Standard Time
              </p>
              <div className="passenger-heading">
                <UsersRound size={18} />
                <h2>
                  {next.guests.length}{' '}
                  {next.guests.length === 1 ? 'guest' : 'guests'} to collect
                </h2>
              </div>
              {names(next)}
              {next.message && (
                <blockquote lang="hi" className="driver-message">
                  {next.message}
                </blockquote>
              )}
              <button
                className="button primary"
                disabled={busy}
                onClick={start}
              >
                {busy ? 'Starting trip…' : 'Start trip'}
                <ArrowRight size={19} />
              </button>
              <p className="field-help">
                Start when you leave for the station. Started trips stay
                protected when pickups are replanned.
              </p>
            </section>
          ) : (
            <section className="driver-empty">
              <Check size={28} />
              <h2>
                {started.length
                  ? 'All assigned trips have started.'
                  : 'No pickups assigned yet.'}
              </h2>
              <p>
                {started.length
                  ? 'Your started trips are listed below. New approved jobs will appear here.'
                  : 'Your coordinator’s approved pickups will appear here. You can refresh to check again.'}
              </p>
            </section>
          )}
          {started.length > 0 && (
            <section className="driver-list">
              <h2>Started trips</h2>
              {started.map((trip) => (
                <article key={trip.id} className="driver-small-trip">
                  <div>
                    <time dateTime={trip.pickupAt}>
                      {formatTime(trip.pickupAt)}
                    </time>
                    <StatusBadge started />
                  </div>
                  {names(trip)}
                  {trip.message && <p>{trip.message}</p>}
                </article>
              ))}
            </section>
          )}
          {trips.filter((t) => t.status !== 'started' && t.id !== next?.id)
            .length > 0 && (
            <section className="driver-list">
              <h2>
                <Clock3 size={18} />
                After this pickup
              </h2>
              {trips
                .filter((t) => t.status !== 'started' && t.id !== next?.id)
                .map((trip) => (
                  <article key={trip.id} className="driver-small-trip">
                    <div>
                      <time dateTime={trip.pickupAt}>
                        {formatTime(trip.pickupAt)}
                      </time>
                      <StatusBadge />
                    </div>
                    {names(trip)}
                    {trip.message && <p>{trip.message}</p>}
                  </article>
                ))}
            </section>
          )}
        </>
      )}
      <div className="refresh-row">
        <span>Checks for approved jobs every 5 seconds.</span>
        <button className="text-button" onClick={refresh}>
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
    </main>
  )
}
