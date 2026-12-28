// Cadre d'affichage dans le navigateur (tests sur ordinateur) : une iframe.
import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import type { ViewerFrameProps, ViewerHandle } from './types';
import { tr } from '@/i18n';

type Frame = { contentWindow: (Window & { memo?: Record<string, (...args: unknown[]) => void> }) | null };

const ViewerFrame = forwardRef<ViewerHandle, ViewerFrameProps>(function ViewerFrame({ html, onEvent }, ref) {
  const frame = useRef<Frame>(null);
  useImperativeHandle(ref, () => ({
    call: (method, ...args) => frame.current?.contentWindow?.memo?.[method](...args)
  }));
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.source === frame.current?.contentWindow) onEvent(JSON.parse(e.data));
    };
    window.addEventListener('message', listen);
    return () => window.removeEventListener('message', listen);
  }, [onEvent]);
  return createElement('iframe', { ref: frame, srcDoc: html, title: tr('Document'), style: { flex: 1, border: 0, width: '100%' } });
});

export default ViewerFrame;
