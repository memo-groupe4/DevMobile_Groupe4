export type ViewerEvent =
  | { type: 'ready' }
  | { type: 'page'; page: number; pages: number }
  | { type: 'error'; message: string };

export interface ViewerHandle {
  /** Appelle une fonction de la page : window.memo.<method>(...args). */
  call(method: 'chunk' | 'open' | 'go' | 'zoom', ...args: unknown[]): void;
}

export interface ViewerFrameProps {
  html: string;
  onEvent: (event: ViewerEvent) => void;
}
