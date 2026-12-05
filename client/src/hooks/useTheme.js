import { useCallback, useEffect, useState } from 'react'

const KEY = 'seatsense-theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function read() {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

function apply(theme) {
  document.documentElement.setAttribute('data-theme', theme)
}

/** 'light' | 'dark'. Follows the OS until the user picks one; the choice is remembered on this device. */
export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'light')

  useEffect(() => {
    const mq = media()
    const onChange = (e) => {
      if (read()) return
      const next = e.matches ? 'dark' : 'light'
      apply(next)
      setTheme(next)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const toggle = useCallback(() => {
    setTheme((cur) => {
      const next = cur === 'dark' ? 'light' : 'dark'
      apply(next)
      try {
        localStorage.setItem(KEY, next)
      } catch {
        /* storage blocked: the choice lasts for this page only */
      }
      return next
    })
  }, [])

  return { theme, toggle }
}
