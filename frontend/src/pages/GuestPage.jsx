import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, apiRequest } from '../api'
import { formatTime } from '../format'
import { usePolling } from '../hooks/usePolling'
import { ErrorMessage } from '../components/Feedback'
import Art from '../components/Art'
const post = (path, body) =>
  apiRequest(path, { method: 'POST', body: JSON.stringify(body) })
async function ticketImage(file) {
  const img = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas'),
      ratio = Math.min(1, 1600 / Math.max(img.width, img.height))
    canvas.width = Math.round(img.width * ratio)
    canvas.height = Math.round(img.height * ratio)
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
    for (const q of [0.85, 0.75, 0.65, 0.55, 0.5]) {
      const data = canvas.toDataURL('image/jpeg', q).split(',')[1]
      if (data.length * 0.75 < 1000000) return data
    }
    throw Error('Choose a smaller photo and try again.')
  } finally {
    img.close()
  }
}
function Update({ guest, refresh }) {
  const [message, setMessage] = useState(''),
    [minutes, setMinutes] = useState(''),
    [reply, setReply] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null)
  async function send(e) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      setReply(
        await post('/delays', {
          guestId: guest.id,
          ...(reply?.needsClarification
            ? { delayMinutes: Number(minutes) }
            : { message }),
        }),
      )
      await refresh()
    } catch (e) {
      setError(e)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={send}>
      <h2>Say what happened</h2>
      <label htmlFor="message">Message</label>
      <textarea
        id="message"
        rows="4"
        maxLength="300"
        placeholder="train 2 ghante late hai"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        readOnly={busy}
      />
      <div className="actions">
        {['train 2 ghante late hai', 'aadha ghanta late', 'late ho jayega'].map(
          (s) => (
            <button
              type="button"
              key={s}
              onClick={() => {
                setMessage(s)
                setReply(null)
              }}
            >
              {s}
            </button>
          ),
        )}
      </div>
      {reply?.needsClarification && (
        <>
          <p>{reply.question}</p>
          <label htmlFor="minutes">How many minutes late?</label>
          <input
            required
            id="minutes"
            type="number"
            min="1"
            max="600"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </>
      )}
      <ErrorMessage error={error} />
      {reply?.delayMinutes != null ? (
        <div role="status">
          <p>
            Got it. Train {guest.trainNumber} looks about{' '}
            {reply.delayMinutes % 60 === 0
              ? reply.delayMinutes / 60 + ' h'
              : reply.delayMinutes + ' min'}{' '}
            late. Your coordinator will confirm a new pickup.
          </p>
          <button
            type="button"
            onClick={() => {
              setReply(null)
              setMessage('')
            }}
          >
            Send another update
          </button>
        </div>
      ) : (
        <button
          className="button primary"
          disabled={!guest || busy || message.trim().length < 3}
        >
          {busy
            ? 'Reading your message…'
            : reply?.needsClarification
              ? 'Send minutes'
              : 'Send'}
        </button>
      )}
    </form>
  )
}
function Ticket({ guest }) {
  const [fields, setFields] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(null),
    [status, setStatus] = useState('')
  async function read(file) {
    if (!file) return
    setBusy(true)
    setError(null)
    setFields(null)
    setStatus('Reading your ticket…')
    try {
      const r = await post('/tickets', {
        imageBase64: await ticketImage(file),
        mediaType: 'image/jpeg',
      })
      setFields({
        trainNumber: r.trainNumber || '',
        date: r.date || '',
        station: r.station || '',
      })
      setStatus(
        r.trainNumber
          ? 'Check the details below.'
          : "We couldn't read that one. Type the details in instead.",
      )
    } catch (e) {
      setError(e)
      setStatus('')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section>
      <h2>Have your ticket handy?</h2>
      <label>
        Choose a photo
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={busy}
          onChange={(e) => read(e.target.files[0])}
        />
      </label>
      <p role="status">{status}</p>
      {fields && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setBusy(true)
            try {
              const saved = await post('/guests/' + guest.id + '/train', {
                trainNumber: fields.trainNumber,
                date: fields.date,
              })
              setStatus(
                saved?.status === 'saved'
                  ? 'Saved'
                  : 'Not saved. Saving train details is not available on this server yet.',
              )
            } catch (err) {
              setError(err)
            } finally {
              setBusy(false)
            }
          }}
        >
          {Object.entries(fields).map(([k, v]) => (
            <label key={k}>
              {
                {
                  trainNumber: 'Train number',
                  date: 'Journey date',
                  station: 'Station',
                }[k]
              }
              <input
                required={k !== 'station'}
                type={k === 'date' ? 'date' : 'text'}
                value={v}
                onChange={(e) => setFields({ ...fields, [k]: e.target.value })}
              />
            </label>
          ))}
          <button className="button primary" disabled={busy}>
            Confirm
          </button>
        </form>
      )}
      <ErrorMessage error={error} />
    </section>
  )
}
export default function GuestPage() {
  const { data, error, refresh } = usePolling(api.board, 10000),
    [params, setParams] = useSearchParams(),
    id = params.get('guest') || sessionStorage.getItem('pickup-guest') || '',
    guest = data?.guests.find((g) => g.id === id)
  return (
    <main id="main" className="page guest-new">
      <header>
        <Art name="invite-umbrella" />
        <p className="eyebrow">Guest</p>
        <h1>Running late? Tell us once.</h1>
        <p>We'll sort out your pickup. You don't need to call anyone.</p>
      </header>
      <ErrorMessage error={error} onRetry={refresh} />
      <label>
        Who are you?
        <select
          value={id}
          onChange={(e) => {
            sessionStorage.setItem('pickup-guest', e.target.value)
            setParams({ guest: e.target.value })
          }}
        >
          <option value="">Choose your name</option>
          {[...new Set(data?.guests.map((g) => g.trainNumber))].map((t) => (
            <optgroup
              key={t}
              label={
                t +
                ' · ' +
                formatTime(
                  data.guests.find((g) => g.trainNumber === t).scheduledArrival,
                )
              }
            >
              {data.guests
                .filter((g) => g.trainNumber === t)
                .map((g) => (
                  <option value={g.id} key={g.id}>
                    {g.name}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      {guest ? (
        <p>
          {guest.trainNumber} · {formatTime(guest.scheduledArrival)} IST ·{' '}
          {guest.delayMinutes ? guest.delayMinutes + ' min late' : 'On time'}
        </p>
      ) : (
        <p>Pick your name to begin.</p>
      )}
      <fieldset disabled={!guest}>
        <Update key={id} guest={guest} refresh={refresh} />
        <Ticket key={id + 'ticket'} guest={guest} />
      </fieldset>
    </main>
  )
}
