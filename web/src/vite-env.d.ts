/// <reference types="vite/client" />
/// <reference types="@shopify/polaris-types" />

import type { DetailedHTMLProps, HTMLAttributes } from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      's-app-nav': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

declare global {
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
      toast?: {
        show: (message: string, options?: { duration?: number; isError?: boolean }) => void;
      };
    };
  }
}
