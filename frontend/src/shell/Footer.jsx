import { Link } from 'react-router-dom'
import Ornament from '../components/Ornament'

export default function Footer() {
  return (
    <footer className="relative mt-0 overflow-hidden border-t border-ink/10 bg-beige-2/60">
      <Ornament asset="vines-top" effect="sway" delay={0.3} maxWidth={520} className="absolute left-1/2 top-0 w-[88%] -translate-x-1/2" />
      <div className="mx-auto flex max-w-[1200px] flex-col items-center px-5 pb-10 pt-44 text-center md:px-6 md:pt-56">
        <Ornament asset="couple" maxWidth={130} className="w-28 md:w-32" />
        <p className="mt-4 font-display text-[22px] font-bold text-ink">Lene Aa Rahe Hain</p>
        <p className="mt-1 text-sm text-ink-soft">Fog-proof wedding pickups</p>
        <nav aria-label="Footer" className="mt-6">
          <ul className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
            {[['Guest', '/guest'], ['Coordinator', '/coordinator'], ['Driver', '/driver/C1']].map(([label, to]) => (
              <li key={to}>
                <Link to={to} className="inline-flex min-h-11 items-center rounded-full px-4 text-sm font-semibold text-cocoa hover:bg-cocoa/5">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-6 text-sm text-ink-soft">Pickup times shown in IST</p>
      </div>
    </footer>
  )
}
