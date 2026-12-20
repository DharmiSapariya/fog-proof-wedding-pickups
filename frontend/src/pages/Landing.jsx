import { useEffect, useRef } from 'react'
import { useInView } from 'framer-motion'
import { BadgeCheck, CarTaxiFront, CloudFog, MessageSquareText, Route, Star, Users } from 'lucide-react'
import { elements } from '../elements.manifest'
import { cn } from '../lib/cn'
import Ornament from '../components/Ornament'
import Ticket from '../components/Ticket'
import DoodleCircle from '../components/DoodleCircle'
import Highlighter from '../components/Highlighter'
import TypingAnimation from '../components/TypingAnimation'
import CountUp from '../components/CountUp'
import { Card, Kicker, LinkButton, Reveal } from '../components/ui'
import { Link } from 'react-router-dom'
import { useFogDensity } from '../hooks/useFogDensity'
import SiteNav from '../shell/SiteNav'
import Footer from '../shell/Footer'

function Photo({ asset, className, eager = false, alt = '' }) {
  const el = elements[asset]
  return (
    <img
      src={el.src}
      width={el.w}
      height={el.h}
      alt={alt}
      aria-hidden={alt ? undefined : 'true'}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      draggable="false"
      className={className}
    />
  )
}

const h2 = 'font-display text-[clamp(1.75rem,3.5vw,2.75rem)] font-bold leading-[1.15] tracking-[-0.02em] text-ink'

const STEPS = [
  { icon: CloudFog, disc: 'bg-mist', title: 'A delay arrives', copy: 'A guest types it in plain Hindi, English or Hinglish, or a live train check reports it.' },
  { icon: Route, disc: 'bg-marigold', title: 'A new plan appears', copy: 'Elders first, cars reused, and a cab suggestion when a car cannot make it in time.' },
  { icon: BadgeCheck, disc: 'bg-sage', title: 'You approve', copy: 'Nothing changes for drivers until the coordinator says yes.' },
  { icon: MessageSquareText, disc: 'bg-rose', title: 'The driver knows', copy: 'One big button and one message in Hindi. A started trip never changes.', picture: true },
]

const ROLES = [
  { name: 'Guest', copy: 'Tell us your train is late, or upload your ticket.', to: '/guest', cta: 'Open guest page', art: 'umbrella' },
  { name: 'Coordinator', copy: 'Compare the old plan and the new one. Approve with one tap.', to: '/coordinator', cta: 'Open coordinator', art: 'bulbs' },
  { name: 'Driver', copy: 'See your next pickup and start the trip.', to: '/driver/C1', cta: 'Open driver page', art: 'lanterns' },
]

const RULES = [
  { icon: Star, disc: 'bg-marigold', text: 'Elders go first when seats are shared.' },
  { icon: Users, disc: 'bg-sage', text: 'Guests whose trains are within 20 minutes of each other ride together, up to the seats in the car.' },
  { icon: CarTaxiFront, disc: 'bg-rose', text: 'If no car can reach the station in time, that guest is marked Book a cab.' },
]

const LIMITS = [
  'No login: anyone with the link can approve.',
  'Travel time is a fixed 30 minutes.',
  'Train data is unofficial and may be wrong.',
  'One wedding, one station, three cars, twelve guests.',
]

const TILES = [
  { value: 12, label: 'guests' },
  { value: 3, label: 'cars' },
  { value: 30, label: 'min each way (fixed)' },
  { value: 20, label: 'min grouping window' },
]

function RoleArt({ kind }) {
  const hover = 'origin-top group-hover:[animation:sway_1.4s_ease-in-out_1]'
  if (kind === 'umbrella') {
    return (
      <div className="h-40 w-32 overflow-hidden rounded-t-[999px] border border-ink/10 transition-transform duration-500 group-hover:-translate-y-1">
        <Photo asset="invite-umbrella" className="size-full object-cover object-[30%_50%]" />
      </div>
    )
  }
  return <Ornament asset={kind} maxWidth={kind === 'bulbs' ? 76 : 112} className={cn(kind === 'bulbs' ? 'w-[76px]' : 'w-28', hover)} />
}

export default function Landing() {
  const problemRef = useRef(null)
  const problemInView = useInView(problemRef, { margin: '-30% 0px -30% 0px' })
  useFogDensity(problemInView ? 0.7 : 0.35)

  useEffect(() => {
    document.title = 'Lene Aa Rahe Hain'
  }, [])

  return (
    <>
      <Link
        to="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-cocoa focus:px-5 focus:py-3 focus:text-sm focus:font-semibold focus:text-paper"
      >
        Skip to content
      </Link>
      <SiteNav />

      <main id="main">
        {/* B. Hero */}
        <section id="top" className="relative overflow-hidden pb-16 pt-10 md:pb-24 md:pt-16">
          <Ornament asset="strands" effect="sway" maxWidth={520} className="absolute left-[56%] top-0 hidden w-[300px] lg:block xl:left-[54%] xl:w-[340px]" />
          <Ornament asset="marigold-arch" maxWidth={300} className="absolute right-0 top-0 w-[120px] md:w-[200px] xl:w-[260px]" />
          <Ornament asset="garland-left" effect="sway" maxWidth={200} className="absolute left-0 top-0 hidden w-20 md:block lg:w-[104px] 2xl:w-[200px]" />

          <div className="relative mx-auto grid max-w-[1200px] items-center gap-12 px-5 md:px-6 md:pl-24 lg:grid-cols-[1.1fr_0.9fr] lg:pl-28 xl:pl-28">
            <div>
              <Kicker>Fog-proof wedding pickups</Kicker>
              <h1 className="mt-4 font-display text-[clamp(2.75rem,7vw,5rem)] font-extrabold leading-[1.08] tracking-[-0.03em] text-ink">
                Fog on the tracks.
                <br />
                <DoodleCircle>Nobody</DoodleCircle> left waiting.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink">
                When a train runs late in wedding season, one person usually fixes every pickup by phone. Lene Aa Rahe Hain
                turns a delay into a new pickup plan, waits for your approval, and tells each driver what to do.
              </p>
              <p className="mt-4 text-base text-ink">
                Try it as{' '}
                <TypingAnimation
                  words={['a guest', 'the coordinator', 'a driver']}
                  loop
                  typeSpeed={60}
                  deleteSpeed={30}
                  pauseDelay={1400}
                  className="inline-block min-w-[170px] whitespace-nowrap text-left font-semibold text-cocoa"
                />
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <LinkButton to="/coordinator">Open coordinator</LinkButton>
                <LinkButton to="#how" variant="secondary">See how it works</LinkButton>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[420px] pb-10 lg:ml-auto lg:mr-0">
              <div className="relative aspect-[3/4] overflow-hidden rounded-3xl border border-ink/10 shadow-[0_30px_60px_-30px_rgba(58,47,43,0.35)]">
                <Photo asset="arch-sunset" eager className="size-full object-cover" />
              </div>
              <Ornament asset="couple" eager maxWidth={260} className="absolute -bottom-[28px] left-1/2 w-[62%] -translate-x-1/2" />
              <div className="absolute -left-3 bottom-12 w-[168px] -rotate-[4deg] overflow-hidden rounded-xl border-4 border-paper shadow-lg md:-left-8">
                <Photo asset="station-fog" className="aspect-[4/5] w-full object-cover" />
              </div>
              <span className="absolute -left-1 bottom-[17.5rem] -rotate-[4deg] rounded-full bg-paper px-3 py-1 font-kicker text-sm text-ink shadow-sm md:-left-6">
                Same morning, 5 AM
              </span>
            </div>
          </div>
        </section>

        {/* C. The problem */}
        <section id="problem" ref={problemRef} className="scroll-mt-20 bg-beige-2/70 py-16 md:py-28">
          <div className="mx-auto max-w-[1200px] px-5 md:px-6">
            <Reveal>
              <h2 className={cn(h2, 'max-w-2xl')}>
                5:00 AM. One train is two hours <DoodleCircle>late.</DoodleCircle>
              </h2>
            </Reveal>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              <Reveal>
                <div className="relative h-[380px] overflow-hidden rounded-3xl border border-ink/10 md:h-[460px]">
                  <Photo asset="station-dawn" alt="A railway platform at dawn, wrapped in fog" className="size-full object-cover" />
                  <span className="absolute bottom-4 left-4 rounded-full bg-paper px-4 py-2 font-kicker text-xs uppercase tracking-widest text-ink">
                    The platform
                  </span>
                </div>
              </Reveal>
              <Reveal index={1}>
                <div className="relative h-[380px] overflow-hidden rounded-3xl border border-ink/10 md:h-[460px]">
                  <Photo asset="station-fog" alt="A foggy station with a few people waiting" className="size-full object-cover" />
                  <p className="absolute inset-x-4 bottom-4 rounded-2xl bg-paper p-5 text-base leading-relaxed text-ink md:inset-x-6 md:bottom-6 md:p-6 md:text-lg">
                    An elder is waiting. Three cars are already out. Someone is on the phone, redoing it all.
                  </p>
                </div>
              </Reveal>
            </div>

            <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              {TILES.map((t, i) => (
                <Reveal as="li" index={i} key={t.label} className="rounded-2xl bg-paper p-5">
                  <span className="block font-display text-5xl font-extrabold leading-none tracking-[-0.03em] text-ink">
                    <CountUp value={t.value} />
                  </span>
                  <span className="mt-3 block font-kicker text-xs uppercase tracking-widest text-ink-soft">{t.label}</span>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* D. How it works */}
        <section id="how" className="scroll-mt-20 py-16 md:py-28">
          <div className="mx-auto max-w-[1200px] px-5 md:px-6">
            <Reveal>
              <h2 className={cn(h2, 'max-w-2xl')}>From delay to driver, in four steps</h2>
            </Reveal>
            <div
              tabIndex={0}
              role="group"
              aria-label="The four steps"
              className="-mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 md:-mx-6 md:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0 lg:pb-0"
            >
              {STEPS.map((s, i) => (
                <Reveal key={s.title} index={i} className="flex w-[82vw] shrink-0 snap-center md:w-[44vw] lg:w-auto">
                  <Ticket
                    className="w-full"
                    stub={<span className="font-kicker text-xs uppercase tracking-widest text-ink-soft">Step {i + 1} of 4</span>}
                  >
                    <div className="flex items-start justify-between">
                      <span className={cn('flex size-11 items-center justify-center rounded-full text-ink', s.disc)}>
                        <s.icon className="size-5" aria-hidden="true" />
                      </span>
                      <span aria-hidden="true" className="font-display text-6xl font-extrabold leading-none text-ink/15">{i + 1}</span>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-bold tracking-[-0.01em] text-ink">{s.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-soft">{s.copy}</p>
                    {s.picture && (
                      <div className="mt-4 h-24 overflow-hidden rounded-xl">
                        <Photo asset="lantern-hall" className="size-full object-cover object-[50%_60%]" />
                      </div>
                    )}
                  </Ticket>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* E. Roles */}
        <section id="roles" className="scroll-mt-20 py-16 md:py-28">
          <div className="mx-auto max-w-[1200px] px-5 md:px-6">
            <Reveal>
              <h2 className={cn(h2, 'max-w-2xl')}>Three people, three screens</h2>
            </Reveal>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {ROLES.map((r, i) => (
                <Reveal key={r.name} index={i}>
                  <Card className="group flex h-full flex-col transition-transform duration-300 hover:-translate-y-1">
                    <div className="flex h-44 items-start justify-center">
                      <RoleArt kind={r.art} />
                    </div>
                    <h3 className="mt-5 font-display text-2xl font-bold tracking-[-0.01em] text-ink">{r.name}</h3>
                    <p className="mt-2 flex-1 text-base leading-relaxed text-ink">{r.copy}</p>
                    <LinkButton to={r.to} variant="secondary" className="mt-6 self-start">{r.cta}</LinkButton>
                  </Card>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* F. Rules */}
        <section className="bg-mist/50 py-16 md:py-28">
          <div className="mx-auto max-w-[1200px] px-5 md:px-6">
            <Reveal>
              <h2 className={cn(h2, 'max-w-2xl')}>The rules are simple on purpose</h2>
            </Reveal>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {RULES.map((r, i) => (
                <Reveal key={r.text} index={i}>
                  <Card className="h-full bg-paper/80">
                    <span className={cn('flex size-11 items-center justify-center rounded-full text-ink', r.disc)}>
                      <r.icon className="size-5" aria-hidden="true" />
                    </span>
                    <p className="mt-5 text-base leading-relaxed text-ink">{r.text}</p>
                  </Card>
                </Reveal>
              ))}
            </div>
            <Reveal>
              <p className="mt-8 text-sm text-ink-soft">
                Travel between the venue and the station is fixed at <Highlighter isView>30 minutes</Highlighter> each way.
              </p>
            </Reveal>
          </div>
        </section>

        {/* G. Limits */}
        <section id="limits" className="scroll-mt-20 py-16 md:py-28">
          <div className="mx-auto grid max-w-[1200px] gap-8 px-5 md:grid-cols-[1fr_1.4fr] md:px-6">
            <Reveal>
              <h3 className="font-display text-[clamp(1.5rem,3vw,2.25rem)] font-bold tracking-[-0.02em] text-ink">What this is not (yet)</h3>
            </Reveal>
            <ul>
              {LIMITS.map((l, i) => (
                <Reveal as="li" index={i} key={l} className="flex items-start gap-4 border-b border-ink/10 py-4 text-base leading-relaxed text-ink first:pt-0">
                  <span aria-hidden="true" className="mt-2.5 size-2 shrink-0 rounded-full bg-clay" />
                  {l}
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* H. Closing scene */}
        <section className="relative flex h-[420px] items-center justify-center overflow-hidden px-5 md:h-[560px]">
          <Photo asset="garden-party" className="absolute inset-0 size-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0" style={{ background: 'linear-gradient(to bottom, #F3EBDD, transparent 30%)' }} />
          <Reveal className="relative">
            <div className="flex max-w-md flex-col items-center rounded-3xl bg-paper/80 p-8 text-center backdrop-blur">
              <h2 className={h2}>Everyone at the wedding, on time.</h2>
              <LinkButton to="/coordinator" className="mt-6">Try the coordinator view</LinkButton>
            </div>
          </Reveal>
        </section>
      </main>

      <Footer />
    </>
  )
}
