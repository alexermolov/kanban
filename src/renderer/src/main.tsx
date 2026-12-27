import '@fontsource-variable/inter'
import './styles/tokens.css'
import './styles/global.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { initPersistence } from './store/persistence'
import { useAppStore } from './store/store'

const container = document.getElementById('root')
if (!container) throw new Error('Root element #root was not found')

initPersistence()
void useAppStore.getState().hydrate()

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>
)
