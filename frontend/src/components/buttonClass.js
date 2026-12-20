import { cn } from '../lib/cn'

const SIZES = { sm: 'h-9 px-5', md: 'h-11 px-6', lg: 'h-12 px-7' }
const VARIANTS = {
  primary: 'bg-cocoa text-paper hover:scale-[1.03]',
  secondary: 'border border-cocoa text-cocoa hover:bg-cocoa/5',
  ghost: 'text-cocoa hover:bg-cocoa/5',
  danger: 'border border-clay text-clay hover:bg-clay/10',
}

export function buttonClass({ variant = 'primary', size = 'lg', className } = {}) {
  return cn(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-semibold transition-transform duration-200',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cocoa',
    SIZES[size],
    VARIANTS[variant],
    className,
  )
}

