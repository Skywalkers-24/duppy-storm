import '@fontsource/nunito/400.css'
import '@fontsource/nunito/700.css'
import '@fontsource/special-elite/400.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './styles.css'

// A new deploy takes over as soon as its service worker is ready, and the page reloads once onto it
// (registerType 'autoUpdate'). Before, the old cached app stayed on screen after every deploy.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
