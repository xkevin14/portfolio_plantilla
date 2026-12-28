import '@fontsource/marcellus'
import '@fontsource-variable/hanken-grotesk'
import { createRoot } from 'react-dom/client'
import App from './App'
import { rolling } from './film'
import './styles.css'

rolling.then(() => createRoot(document.getElementById('root')!).render(<App />))
