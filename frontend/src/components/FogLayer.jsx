import { useContext } from 'react'
import { useReducedMotion } from 'framer-motion'
import { FogContext } from '../hooks/fogContext'

const LAYERS = [
  {
    color: '214,222,227',
    base: 0.35,
    blur: 40,
    anim: 'fog-a 90s linear infinite alternate',
    gradients: [
      ['38% 34%', '12% 28%'],
      ['34% 30%', '44% 62%'],
      ['40% 36%', '72% 34%'],
      ['30% 28%', '92% 66%'],
    ],
  },
  {
    color: '246,241,230',
    base: 0.25,
    blur: 60,
    anim: 'fog-b 140s linear infinite alternate',
    gradients: [
      ['36% 32%', '20% 66%'],
      ['40% 34%', '52% 24%'],
      ['34% 30%', '82% 58%'],
    ],
  },
  {
    color: '214,222,227',
    base: 0.18,
    blur: 80,
    anim: 'fog-c 200s ease-in-out infinite alternate',
    gradients: [
      ['44% 30%', '30% 40%'],
      ['40% 34%', '66% 70%'],
      ['36% 28%', '90% 30%'],
    ],
  },
]

// Three slow layers of blurred gradients. Purely decorative: the page reads fine without it.
export default function FogLayer() {
  const { density } = useContext(FogContext)
  const reduceMotion = useReducedMotion()

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {LAYERS.map((layer, i) => {
        const opacity = Math.min(0.9, layer.base * (0.6 + density))
        const background = layer.gradients
          .map(([size, at]) => `radial-gradient(ellipse ${size} at ${at}, rgba(${layer.color},1), rgba(${layer.color},0) 70%)`)
          .join(',')
        return (
          <div
            key={i}
            className="absolute inset-y-0 left-0 w-[220%] will-change-transform"
            style={{
              background,
              opacity,
              filter: `blur(${layer.blur}px)`,
              transition: 'opacity 1.2s ease',
              animation: reduceMotion ? 'none' : layer.anim,
            }}
          />
        )
      })}
    </div>
  )
}
