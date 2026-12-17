import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { loadProfile } from './lib/identity';
import { registerServiceWorker } from './lib/notifications';

const root = document.getElementById('root');
if (!root) throw new Error('#root não encontrado');

// Carrega o token antes do primeiro render para as primeiras requisições já irem autenticadas.
void loadProfile().finally(() => {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

if (import.meta.env.PROD) void registerServiceWorker();
