import { useCallback, useState } from 'react'

const KEY = 'seatsense-theme'

function apply(theme) {
  document.documentElement.setAttribute('data-theme', theme)
}

/** 'light' | 'dark'. Dark by default (index.html); the user's pick is remembered on this device. */
export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'dark')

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
