import seed from './mock-seed.json'
import { ApiError } from './api.js'

let memory = structuredClone(seed)
let fixturesPromise
const clone = (value) => structuredClone(value)
const tripKey = (t) =>
  [t.id, t.carId, t.guestIds.join(','), t.pickupAt].join('|')
const save = (state) => {
  memory = clone(state)
  return state
}
function load() {
  const state = clone(memory)
  if (state.applying && Date.now() >= state.applying.readyAt) {
    if (state.pendingPlan?.id === state.applying.id) {
      state.currentPlan = state.pendingPlan
      state.pendingPlan = null
      state.version++
    }
    delete state.applying
    save(state)
  }
  return state
}
async function propose(state) {
  fixturesPromise ??= fetch('/demo-fixtures.json')
    .then((r) => {
      if (!r.ok)
        throw new ApiError(
          'Demo fixtures could not be loaded. Reload the page.',
          500,
        )
      return r.json()
    })
    .catch((error) => {
      fixturesPromise = null
      throw error
    })
  const fixtures = await fixturesPromise
  const delays = ['DEMOA', 'DEMOB', 'DEMOC']
    .map(
      (train) => state.guests.find((g) => g.trainNumber === train).delayMinutes,
    )
    .join(',')
  const locked = state.currentPlan.trips
    .filter((t) => t.status === 'started')
    .map(tripKey)
    .sort()
    .join(';')
  const fixture = fixtures[`${delays}/${locked}`]
  if (!fixture)
    throw new ApiError(
      'This combination is outside the recorded demo fixtures. Reset the demo to try another scenario.',
      422,
    )
  state.pendingPlan = {
    ...clone(fixture),
    id: `P${state.version + 1}`,
    edited: false,
    needsReplan: false,
  }
}
export async function mockRequest(path, options = {}) {
  if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  await new Promise((resolve) => setTimeout(resolve, 350))
  const state = load()
  const body = options.body ? JSON.parse(options.body) : {}
  if (options.method === 'PUT' && path.startsWith('/plans/')) {
    if (path.split('/')[2] !== state.pendingPlan?.id)
      throw new ApiError('That plan was replaced. Showing the latest one.', 409)
    state.pendingPlan = {
      ...state.pendingPlan,
      ...body,
      trips: body.trips.map((t) => ({
        ...t,
        status:
          state.pendingPlan.trips.find((old) => old.id === t.id)?.status ||
          'planned',
      })),
      edited: true,
    }
    state.version++
    save(state)
    return { pendingPlan: state.pendingPlan, warnings: [] }
  }
  if (path === '/plans/replan') {
    await propose(state)
    state.version++
    save(state)
    return state.pendingPlan
  }
  if (path === '/tickets') return { trainNumber: '', date: '', station: '' }
  if (path.startsWith('/guests/') && path.endsWith('/train')) {
    const guest = state.guests.find((g) => g.id === path.split('/')[2])
    guest.trainNumber = body.trainNumber
    save(state)
    return { status: 'saved' }
  }
  if (body.message) {
    if (body.message.includes('2 ghante')) body.delayMinutes = 120
    else if (body.message.includes('aadha')) body.delayMinutes = 30
    else
      return {
        needsClarification: true,
        question: 'How many minutes late is your train?',
      }
  }
  if (path === '/board') {
    const board = clone(state)
    delete board.applying
    return board
  }
  if (path.startsWith('/drivers/')) {
    const id = decodeURIComponent(path.split('/').pop())
    const car = state.cars.find((c) => c.id === id)
    if (!car) throw new ApiError('Unknown car', 404)
    return {
      driverName: car.driverName,
      trips: state.currentPlan.trips
        .filter((t) => t.carId === id)
        .map((t) => ({
          id: t.id,
          pickupAt: t.pickupAt,
          status: t.status,
          guests: t.guestIds.map(
            (id) => state.guests.find((g) => g.id === id)?.name ?? id,
          ),
          message: '',
        }))
        .sort((a, b) => Date.parse(a.pickupAt) - Date.parse(b.pickupAt)),
    }
  }
  if (path === '/demo/reset') {
    save(clone(seed))
    return { status: 'reset' }
  }
  if (path === '/delays' || path === '/demo/replay') {
    if (state.applying)
      throw new ApiError(
        'The approved plan is still applying. Wait for it to finish, then retry.',
        409,
      )
    if (![0, 30, 60, 120].includes(body.delayMinutes))
      throw new ApiError(
        'The recorded demo supports 0, 30, 60 or 120 minutes. Choose one of these delays.',
        400,
      )
    const train =
      body.trainNumber ??
      state.guests.find((g) => g.id === body.guestId)?.trainNumber
    if (!train || !state.guests.some((g) => g.trainNumber === train))
      throw new ApiError('Unknown guest or train', 404)
    state.guests
      .filter((g) => g.trainNumber === train)
      .forEach((g) => {
        g.delayMinutes = body.delayMinutes
      })
    if (state.pendingPlan?.edited) state.pendingPlan.needsReplan = true
    else await propose(state)
    state.version++
    save(state)
    return {
      delayMinutes: body.delayMinutes,
      pendingPlan: clone(state.pendingPlan),
    }
  }
  if (/^\/plans\/.+\/approve$/.test(path)) {
    if (state.pendingPlan?.id !== path.split('/')[2])
      throw new ApiError('Plan is no longer pending', 409)
    if (state.applying)
      throw new ApiError(
        'The approved plan is already applying. Please wait.',
        409,
      )
    state.applying = { id: state.pendingPlan.id, readyAt: Date.now() + 1200 }
    save(state)
    return { status: 'applying' }
  }
  if (/^\/trips\/.+\/start$/.test(path)) {
    if (state.applying)
      throw new ApiError(
        'The approved plan is still applying. Wait, then refresh your jobs.',
        409,
      )
    const trip = state.currentPlan.trips.find(
      (t) => t.id === path.split('/')[2],
    )
    if (!trip) throw new ApiError('Unknown trip', 404)
    if (trip.status === 'started') return { status: 'started' }
    trip.status = 'started'
    if (state.pendingPlan) await propose(state)
    state.version++
    save(state)
    return { status: 'started' }
  }
  throw new ApiError('This action is not available in demo mode.', 404)
}
