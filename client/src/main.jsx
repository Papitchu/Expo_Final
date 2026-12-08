import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles/app.css'
import { DEV_MONITOR_ENABLED, installDevMonitor } from './utils/devMonitor.js'

// Dev event & error monitor: hooks the browser before the app renders, then mounts its UI in
// a separate root so it survives an app crash. DEV_MONITOR_ENABLED is false in production
// builds, so Vite drops this block and the monitor's code entirely.
// `import.meta.env.DEV` is written out here (not only inside devMonitor.js) so the bundler can
// see the condition is false in production and leave DevMonitor.jsx out of the build.
if (import.meta.env.DEV && DEV_MONITOR_ENABLED) {
  installDevMonitor()
  import('./components/DevMonitor.jsx').then(({ default: DevMonitor }) => {
    const host = document.createElement('div')
    host.id = 'dev-monitor-root'
    document.body.append(host)
    createRoot(host).render(<DevMonitor />)
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
