import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '../lib/cn'
import { buttonClass } from './buttonClass'

// A link that looks like a pill button. Hash targets use a plain anchor.
export function LinkButton({ to, variant, size, className, children, ...rest }) {
  const cls = buttonClass({ variant, size, className })
  if (to.startsWith('#')) {
    return <Link to={to} className={cls} {...rest}>{children}</Link>
  }
  return <Link to={to} className={cls} {...rest}>{children}</Link>
}

export function Card({ className, children, hero = false, ...rest }) {
  return (
    <div
      className={cn(
        'rounded-3xl border border-ink/10 bg-paper/70 p-6 backdrop-blur-sm',
        hero && 'shadow-[0_30px_60px_-30px_rgba(58,47,43,0.35)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export function Kicker({ className, children }) {
  return <p className={cn('font-kicker text-xs uppercase tracking-widest text-ink-soft', className)}>{children}</p>
}

// Fade and rise into view once. Children stagger by passing index.
export function Reveal({ children, index = 0, className, as = 'div' }) {
  const reduceMotion = useReducedMotion()
  const Tag = motion[as]
  if (reduceMotion) return <Tag className={className}>{children}</Tag>
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-80px' }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: index * 0.08 }}
    >
      {children}
    </Tag>
  )
}
