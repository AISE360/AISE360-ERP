import { useEffect, useRef, useState } from 'react'

interface Props {
  value: number
  duration?: number
  format?: (value: number) => string
  className?: string
}

/**
 * Counts up to `value` once on mount. Falls back to the final value instantly
 * when the OS asks for reduced motion.
 */
export default function AnimatedNumber({
  value,
  duration = 700,
  format = (next) => String(Math.round(next)),
  className,
}: Props) {
  const [display, setDisplay] = useState(value)
  const frameRef = useRef<number | null>(null)
  const hasAnimated = useRef(false)

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    if (reduceMotion || hasAnimated.current) {
      setDisplay(value)
      return
    }

    hasAnimated.current = true
    const start = performance.now()
    const from = 0
    const to = value

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      // easeOutCubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(from + (to - from) * eased)
      if (progress < 1) frameRef.current = requestAnimationFrame(tick)
    }

    frameRef.current = requestAnimationFrame(tick)
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current)
    }
  }, [value, duration])

  return <span className={className}>{format(display)}</span>
}
