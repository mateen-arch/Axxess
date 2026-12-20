import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import 'leaflet/dist/leaflet.css'
import App from './App.tsx'
import { initGlobalButtonLoader } from './utils/globalButtonLoader'
import { initGlobalTablePagination } from './utils/globalTablePagination'
import { initGlobalLanguageTranslator } from './utils/globalLanguageTranslator'
import { installGlobalPrintInterceptor } from './utils/globalPrintInterceptor'

initGlobalButtonLoader()
initGlobalTablePagination()
initGlobalLanguageTranslator()
installGlobalPrintInterceptor()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
