// Cadre d'affichage sur téléphone (WebView). La version navigateur est ViewerFrame.web.tsx.
import { forwardRef, useImperativeHandle, useRef } from 'react';
import { WebView } from 'react-native-webview';
import type { ViewerFrameProps, ViewerHandle } from './types';
import { C } from '@/theme';

const ViewerFrame = forwardRef<ViewerHandle, ViewerFrameProps>(function ViewerFrame({ html, onEvent }, ref) {
  // « WebView<object> » : contourne un défaut de typage de react-native-webview 14
  const web = useRef<WebView<object>>(null);
  useImperativeHandle(ref, () => ({
    call: (method, ...args) => {
      web.current?.injectJavaScript(`window.memo.${method}.apply(null, ${JSON.stringify(args)}); true;`);
    }
  }));
  return (
    <WebView<object>
      ref={web}
      source={{ html }}
      originWhitelist={['about:*', 'data:*']}
      // Un lien contenu dans un document ne doit rien ouvrir dans la visionneuse
      onShouldStartLoadWithRequest={(request) => request.url.startsWith('about:') || request.url.startsWith('data:')}
      onMessage={(e) => onEvent(JSON.parse(e.nativeEvent.data))}
      setBuiltInZoomControls
      setDisplayZoomControls={false}
      style={{ flex: 1, backgroundColor: C.frame }}
    />
  );
});

export default ViewerFrame;
