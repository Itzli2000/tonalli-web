/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of tonalli-api. Empty in development: Vite's proxy forwards /health. */
  readonly VITE_API_URL?: string;
}
