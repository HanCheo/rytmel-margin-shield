/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BASE_PATH?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DEMO_ONLY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface Window {
  shopify?: {
    idToken?: () => Promise<string>;
    config?: {
      locale?: string;
    };
  };
}
