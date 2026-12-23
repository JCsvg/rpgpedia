import { createRoot } from 'react-dom/client';
import '@fontsource/dela-gothic-one/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-400.css';
import '@fontsource/zen-kaku-gothic-new/latin-700.css';
import './estilo.css';
import { App } from './ui/App';

createRoot(document.getElementById('raiz')!).render(<App />);
