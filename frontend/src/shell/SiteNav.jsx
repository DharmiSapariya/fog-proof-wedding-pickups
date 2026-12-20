import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Menu, X } from 'lucide-react'
import TextRoll from '../components/TextRoll'
import { buttonClass } from '../components/buttonClass'

const items = [
  { name: 'The problem', href: '#problem' },
  { name: 'How it works', href: '#how' },
  { name: 'Roles', href: '#roles' },
  { name: 'Limits', href: '#limits' },
]

// Sticky landing nav. The mobile menu is a modal <dialog> with a focus trap, as in NextSkill.
export default function SiteNav() {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const menuRef = useRef(null)
  const openerRef = useRef(null)
  const brandRef = useRef(null)
  const closeRef = useRef(null)
  const lastRef = useRef(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (!menuOpen) return undefined
    const dialog = menuRef.current
    const opener = openerRef.current
    const brand = brandRef.current
    const desktop = window.matchMedia('(min-width: 1024px)')
    const previousOverflow = document.body.style.overflow
    const closeOnDesktop = (e) => { if (e.matches) setMenuOpen(false) }

    dialog.showModal()
    closeRef.current.focus()
    document.body.style.overflow = 'hidden'
    desktop.addEventListener('change', closeOnDesktop)
    return () => {
      desktop.removeEventListener('change', closeOnDesktop)
      dialog.close()
      document.body.style.overflow = previousOverflow
      ;(desktop.matches ? brand : opener).focus({ preventScroll: true })
    }
  }, [menuOpen])

  function wrapFocus(e) {
    if (e.key !== 'Tab') return
    const first = closeRef.current
    const last = lastRef.current
    const boundary = e.shiftKey ? first : last
    if (document.activeElement === boundary) {
      e.preventDefault()
      ;(e.shiftKey ? last : first).focus()
    }
  }

  return (
    <header className="sticky top-0 z-50 flex h-20 w-full items-center border-b border-ink/5 bg-beige/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1200px] items-center justify-between px-5 md:px-6">
        <Link ref={brandRef} to="#top" className="font-display text-[22px] font-bold text-ink">
          Lene Aa Rahe Hain
        </Link>

        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex flex-row gap-8">
            {items.map((item) => (
              <li key={item.name}>
                <Link to={item.href} aria-label={item.name}>
                  <TextRoll className="text-sm font-semibold uppercase tracking-wide text-ink" hoverColorClassName="text-clay">
                    {item.name}
                  </TextRoll>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-3">
          <Link to="/coordinator" className={buttonClass({ size: 'md', className: 'hidden lg:inline-flex' })}>
            Open coordinator
          </Link>
          <button
            type="button"
            ref={openerRef}
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            className="flex size-11 items-center justify-center rounded-full text-cocoa transition-colors hover:bg-cocoa/5 lg:hidden"
          >
            <Menu className="size-5" />
          </button>
        </div>
      </div>

      <dialog
        id={menuId}
        ref={menuRef}
        aria-labelledby={`${menuId}-title`}
        onCancel={(e) => { e.preventDefault(); setMenuOpen(false) }}
        onClick={(e) => { if (e.target === e.currentTarget) setMenuOpen(false) }}
        onKeyDown={wrapFocus}
        className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 backdrop:bg-cocoa/40 backdrop:backdrop-blur-sm"
      >
        {menuOpen && (
          <motion.nav
            aria-label="Mobile navigation"
            initial={reduceMotion ? false : { x: '100%' }}
            animate={{ x: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            className="ml-auto flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto bg-beige px-6 py-6 shadow-[-16px_0_40px_-20px_rgba(58,47,43,0.4)]"
          >
            <div className="flex items-center justify-between">
              <span id={`${menuId}-title`} className="font-display text-lg font-bold text-ink">Menu</span>
              <button
                type="button"
                ref={closeRef}
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="flex size-11 items-center justify-center rounded-full text-ink-soft hover:bg-cocoa/5 hover:text-ink"
              >
                <X className="size-5" />
              </button>
            </div>
            <ul className="mt-6 flex flex-col gap-1">
              {items.map((item) => (
                <li key={item.name}>
                  <Link
                    to={item.href}
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-xl px-3 py-3 text-sm font-semibold uppercase tracking-wide text-ink transition-colors hover:bg-cocoa/5"
                  >
                    {item.name}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-auto border-t border-ink/10 pt-6">
              <Link
                to="/coordinator"
                ref={lastRef}
                onClick={() => setMenuOpen(false)}
                className={buttonClass({ size: 'md', className: 'w-full' })}
              >
                Open coordinator
              </Link>
            </div>
          </motion.nav>
        )}
      </dialog>
    </header>
  )
}
