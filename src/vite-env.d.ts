/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_JAZZCASH_NUMBER: string
  readonly VITE_OFFICE_LOCATION_LINK: string
  readonly VITE_CAMERA_FEED_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
