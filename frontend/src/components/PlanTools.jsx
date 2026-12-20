import { useState } from 'react'
import { api, apiRequest } from '../api'
import { formatTime } from '../format'
import Art from './Art'
export function FogReport({ board }) {
  return (
    <section className="fog-report">
      <Art name="station-fog" />
      <h2>Fog report</h2>
      {[...new Set(board.guests.map((g) => g.trainNumber))].map((t) => {
        const guests = board.guests.filter((g) => g.trainNumber === t),
          g = guests[0]
        return (
          <div key={t}>
            <strong>{t}</strong>
            <time>{formatTime(g.scheduledArrival)}</time>
            <span>
              {g.delayMinutes ? g.delayMinutes + ' min late' : 'On time'}
            </span>
            <small>{guests.length} guests</small>
          </div>
        )
      })}
    </section>
  )
}
export function EditPlan({ board, refresh, onError }) {
  const p = board.pendingPlan,
    [draft, setDraft] = useState(null),
    [warnings, setWarnings] = useState([]),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false)
  async function save(replan) {
    setBusy(true)
    try {
      const result = await apiRequest(
        replan ? '/plans/replan' : '/plans/' + p.id,
        replan
          ? { method: 'POST' }
          : {
              method: 'PUT',
              body: JSON.stringify({
                trips: draft.trips.map(({ id, carId, pickupAt, guestIds }) => ({
                  id,
                  carId,
                  pickupAt,
                  guestIds,
                })),
                cabGuestIds: draft.cabGuestIds,
              }),
            },
      )
      setWarnings(result.warnings || [])
      setDraft(null)
      setConfirm(false)
      await refresh()
    } catch (e) {
      onError(e)
      if (e.status === 409) await refresh()
    } finally {
      setBusy(false)
    }
  }
  function move(id, to) {
    const next = structuredClone(draft)
    next.trips.forEach((t) => {
      t.guestIds = t.guestIds.filter((g) => g !== id)
    })
    next.cabGuestIds = next.cabGuestIds.filter((g) => g !== id)
    if (to === 'cab') next.cabGuestIds.push(id)
    else next.trips.find((t) => t.id === to).guestIds.push(id)
    setDraft(next)
  }
  return (
    <section className="edit-panel">
      {p.edited && <strong>Edited proposal · {p.id}</strong>}
      {p.needsReplan && (
        <div>
          A newer delay arrived while you were editing. Your edits were kept.
          <button onClick={() => setConfirm(true)}>Replan</button>
          {confirm && (
            <p>
              Replanning discards your edits. Continue?{' '}
              <button disabled={busy} onClick={() => save(true)}>
                Continue
              </button>
              <button onClick={() => setConfirm(false)}>Cancel</button>
            </p>
          )}
        </div>
      )}
      {draft ? (
        <>
          <h3>Edit proposal</h3>
          {board.guests.map((g) => {
            const trip = draft.trips.find((t) => t.guestIds.includes(g.id))
            return (
              <label key={g.id}>
                {g.name}
                <select
                  disabled={busy || trip?.status === 'started'}
                  value={trip?.id || 'cab'}
                  onChange={(e) => move(g.id, e.target.value)}
                >
                  {draft.trips.map((t) => {
                    const full =
                      t.guestIds.length >=
                      board.cars.find((c) => c.id === t.carId).seats
                    return (
                      <option
                        key={t.id}
                        value={t.id}
                        disabled={
                          t.id !== trip?.id && (full || t.status === 'started')
                        }
                      >
                        {t.carId} · {formatTime(t.pickupAt)}{' '}
                        {full ? '· Full' : ''}
                      </option>
                    )
                  })}
                  <option value="cab">Book a cab</option>
                </select>
              </label>
            )
          })}
          <button
            className="button primary"
            disabled={busy}
            onClick={() => save(false)}
          >
            Save changes
          </button>
          <button className="button" onClick={() => setDraft(null)}>
            Cancel
          </button>
        </>
      ) : (
        <button
          className="button secondary"
          onClick={() => setDraft(structuredClone(p))}
        >
          Edit proposal
        </button>
      )}
      {warnings.map((w) => (
        <p key={w}>{w}</p>
      ))}
    </section>
  )
}
export function Replay({ board, refresh, onError, onReset }) {
  const [train, setTrain] = useState('DEMOA'),
    [minutes, setMinutes] = useState(60)
  return (
    <details>
      <summary>Demo controls</summary>
      <p>Delays here are simulated.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await api.replay(train, Number(minutes))
            await refresh()
          } catch (err) {
            onError(err)
          }
        }}
      >
        <label>
          Train
          <select value={train} onChange={(e) => setTrain(e.target.value)}>
            {[...new Set(board.guests.map((g) => g.trainNumber))].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Minutes
          <input
            type="number"
            min="1"
            max="600"
            required
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
        <button className="button secondary">Replay delay</button>
        <button className="button" type="button" onClick={onReset}>
          Reset demo
        </button>
      </form>
    </details>
  )
}
