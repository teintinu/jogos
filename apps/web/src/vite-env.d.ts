/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base da API (padrão: "/api", mesma origem). */
  readonly VITE_API_BASE?: string;
  /** Servidor TURN opcional para WebRTC em redes restritivas. */
  readonly VITE_TURN_URL?: string;
  readonly VITE_TURN_USERNAME?: string;
  readonly VITE_TURN_CREDENTIAL?: string;
}

