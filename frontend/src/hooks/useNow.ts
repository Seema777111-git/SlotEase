import { useEffect, useState } from 'react'

/** The current time, refreshed every `ms` (default one minute): keeps "now" lines and "next up" live. */
export function useNow(ms = 60_000): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}
