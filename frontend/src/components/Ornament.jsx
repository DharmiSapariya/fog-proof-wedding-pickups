import { useReducedMotion } from 'framer-motion'
import { elements } from '../elements.manifest'
import { cn } from '../lib/cn'

// Positions one decorative element asset. Callers set position and width via className;
// maxWidth caps the on-screen size so the image is never upscaled past 2x density.
export default function Ornament({
  asset,
  className,
  effect = 'none',
  delay = 0,
  maxWidth = 360,
  eager = false,
  mirror = false,
}) {
  const reduceMotion = useReducedMotion()
  const el = elements[asset]
  if (!el) return null

  const effectClass = reduceMotion
    ? ''
    : effect === 'sway'
      ? 'fx-sway'
      : effect === 'float'
        ? 'fx-float'
        : ''

  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none select-none', effectClass, className)}
      style={{ maxWidth, animationDelay: effectClass ? `${delay}s` : undefined }}
    >
      <img
        src={el.src}
        width={el.w}
        height={el.h}
        alt=""
        aria-hidden="true"
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable="false"
        className={cn('block h-auto w-full', mirror && '-scale-x-100')}
        style={el.blend === 'multiply' ? { mixBlendMode: 'multiply' } : undefined}
      />
    </div>
  )
}
