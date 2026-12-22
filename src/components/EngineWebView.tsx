//==============================================================================================
//  1) DESCRIPTION
//    EngineWebView — route (b): a hidden WebView that opens the engine host page inside the APK
//    (ENGINE_WEB_PAGE_URL: stockfish.js 19 lite WASM in a Web Worker) and turns it into an
//    EngineLink.
//
//    Parameters:
//      onLink  — called once with the EngineLink when the page reports its Worker started
//      onError — called with the text of any page / Worker / WebView failure
//
//  2) NOTES
//    Commands go in with injectJavaScript (window.sendToEngine); lines come back with
//    postMessage as JSON { kind: 'line' | 'error' | 'ready', text }. File access from file URLs
//    is switched on so the page can start its Worker and load the .wasm from the APK's assets.
//    The view is 1 x 1 and transparent: it must stay mounted for the engine to keep running.
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//==============================================================================================

import { useRef, type ComponentType, type Ref } from 'react'
import { StyleSheet, View } from 'react-native'
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview'
import type { WebViewErrorEvent } from 'react-native-webview/lib/WebViewTypes'

import { ENGINE_WEB_PAGE_URL } from '@/constants'
import type { EngineLink } from '@/types'

type PageMessage = { kind: 'line' | 'error' | 'ready'; text: string }

//
//  react-native-webview 14 declares WebView as a plain FunctionComponent with no ref, though at
//  run time it accepts one and exposes injectJavaScript. This names the one method used here
//  and lets the ref through the type check.
//
type WebViewHandle = { injectJavaScript: (script: string) => void }
const WebViewWithRef = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>

const PAGE_SOURCE = { uri: ENGINE_WEB_PAGE_URL }
const ORIGIN_WHITELIST = ['*']

export default function EngineWebView({
  onLink,
  onError
}: {
  onLink: (link: EngineLink) => void
  onError: (text: string) => void
}) {
  const webViewRef = useRef<WebViewHandle>(null)
  const listenersRef = useRef(new Set<(line: string) => void>())

  //------------------------------------------------------------------------------------------
  //  send — passes one UCI command into the page's engine
  //  Params:  command — the UCI text
  //------------------------------------------------------------------------------------------
  function send(command: string): void {
    const script = `window.sendToEngine(${JSON.stringify(command)}); true;`
    webViewRef.current?.injectJavaScript(script)
  }

  //------------------------------------------------------------------------------------------
  //  subscribe — listens to every engine output line from the page
  //  Params:  onLine — called with each line
  //  Returns: the unsubscribe function
  //------------------------------------------------------------------------------------------
  function subscribe(onLine: (line: string) => void): () => void {
    listenersRef.current.add(onLine)
    const unsubscribe = () => {
      listenersRef.current.delete(onLine)
    }
    return unsubscribe
  }

  //------------------------------------------------------------------------------------------
  //  handleMessage — routes one message from the page: engine lines to the listeners, errors to
  //  onError, and 'ready' hands the EngineLink to the screen
  //  Params:  event — the WebView message
  //------------------------------------------------------------------------------------------
  function handleMessage(event: WebViewMessageEvent): void {
    let message: PageMessage
    try {
      message = JSON.parse(event.nativeEvent.data) as PageMessage
    } catch {
      onError('Unreadable message from engine page: ' + event.nativeEvent.data)
      return
    }
    if (message.kind === 'ready') {
      onLink({ send, subscribe })
      return
    }
    if (message.kind === 'error') {
      onError(message.text)
      return
    }
    for (const listener of listenersRef.current) listener(message.text)
  }

  //------------------------------------------------------------------------------------------
  //  handleLoadError — the WebView could not open the page at all
  //  Params:  event — the WebView error
  //------------------------------------------------------------------------------------------
  function handleLoadError(event: WebViewErrorEvent): void {
    onError('Engine page did not load: ' + event.nativeEvent.description)
  }

  return (
    <View style={styles.hidden} pointerEvents='none'>
      <WebViewWithRef
        ref={webViewRef}
        source={PAGE_SOURCE}
        originWhitelist={ORIGIN_WHITELIST}
        javaScriptEnabled
        allowFileAccess
        allowFileAccessFromFileURLs
        allowUniversalAccessFromFileURLs
        onMessage={handleMessage}
        onError={handleLoadError}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 }
})
