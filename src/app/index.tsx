//==============================================================================================
//  1) DESCRIPTION
//    EngineTestScreen — the engine test (PLAN_offline-chess-app section E): pick one of the two
//    agreed positions, set Depth (default 20) and Threads (native engine only), then Start each
//    engine and compare the readouts:
//      (a) native Stockfish (dawikk-stockfish), networks downloaded on first use
//      (b) stockfish.js 19 lite WASM in a hidden WebView, loaded from the APK
//
//  2) NOTES
//    Run the engines one at a time for fair timings. The hidden EngineWebView stays mounted so
//    route (b) keeps running; its EngineLink arrives through onLink once its Worker starts, and
//    any page failure is shown under route (b).
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//==============================================================================================

import { useRef, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'

import EnginePanel from '@/components/EnginePanel'
import EngineWebView from '@/components/EngineWebView'
import NumberField from '@/components/NumberField'
import TestButton from '@/components/TestButton'
import { ENGINE_DEFAULT_THREADS, ENGINE_TEST_DEPTH, ENGINE_TEST_POSITIONS } from '@/constants'
import { openNativeEngine } from '@/engineNative'
import type { EngineLink } from '@/types'

const NO_EXTRA_COMMANDS: string[] = []

export default function EngineTestScreen() {
  const [positionIndex, setPositionIndex] = useState(0)
  const [depthText, setDepthText] = useState(String(ENGINE_TEST_DEPTH))
  const [threadsText, setThreadsText] = useState(String(ENGINE_DEFAULT_THREADS))
  const [webLink, setWebLink] = useState<EngineLink | null>(null)
  const [webPageError, setWebPageError] = useState<string | null>(null)
  const webLinkRef = useRef<EngineLink | null>(null)

  //------------------------------------------------------------------------------------------
  //  handleWebLink — the WebView engine's Worker started: keep its EngineLink
  //  Params:  link — the EngineLink
  //------------------------------------------------------------------------------------------
  function handleWebLink(link: EngineLink): void {
    webLinkRef.current = link
    setWebLink(link)
  }

  //------------------------------------------------------------------------------------------
  //  handleWebPageError — the WebView page reported a failure: show it under route (b)
  //  Params:  text — the failure text
  //------------------------------------------------------------------------------------------
  function handleWebPageError(text: string): void {
    console.error('WebView engine page failed: ' + text)
    setWebPageError(text)
  }

  //------------------------------------------------------------------------------------------
  //  openWebEngine — route (b)'s openEngine: the page is already running, so this just hands
  //  over its EngineLink (no setup commands; the lite build carries its own network)
  //  Returns: the EngineLink and no setup commands
  //------------------------------------------------------------------------------------------
  async function openWebEngine(): Promise<{ link: EngineLink; setupCommands: string[] }> {
    const link = webLinkRef.current
    if (link === null) throw new Error('WebView engine is not ready')
    const result = { link, setupCommands: NO_EXTRA_COMMANDS }
    return result
  }

  const position = ENGINE_TEST_POSITIONS[positionIndex]
  const depth = readWholeNumber(depthText, ENGINE_TEST_DEPTH)
  const threads = readWholeNumber(threadsText, ENGINE_DEFAULT_THREADS)
  const nativeExtraCommands = [`setoption name Threads value ${threads}`]
  const isWebEngineWaiting = webLink === null
  const webStatusText = webPageError ?? (isWebEngineWaiting ? 'Waiting for the WebView engine to start' : 'WebView engine ready')
  const positionButtons = ENGINE_TEST_POSITIONS.map((entry, index) => ({
    key: entry.label,
    label: entry.label,
    selected: index === positionIndex,
    onPress: () => setPositionIndex(index)
  }))

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Position</Text>
      <View style={styles.wrapRow}>
        {positionButtons.map(button => (
          <TestButton key={button.key} label={button.label} selected={button.selected} onPress={button.onPress} />
        ))}
      </View>
      <Text style={styles.fen}>{position.fen}</Text>

      <NumberField label='Depth' value={depthText} onChangeText={setDepthText} />
      <NumberField label='Threads' value={threadsText} onChangeText={setThreadsText} />
      <Text style={styles.note}>Threads applies to (a) only; (b) is single-thread. Run one engine at a time.</Text>

      <EnginePanel
        title='(a) Native Stockfish'
        openEngine={openNativeEngine}
        extraCommands={nativeExtraCommands}
        fen={position.fen}
        depth={depth}
      />

      <EnginePanel
        title='(b) Stockfish WASM in WebView'
        openEngine={openWebEngine}
        extraCommands={NO_EXTRA_COMMANDS}
        fen={position.fen}
        depth={depth}
        disabled={isWebEngineWaiting}
      />
      <Text style={styles.note}>{webStatusText}</Text>

      <EngineWebView onLink={handleWebLink} onError={handleWebPageError} />
    </ScrollView>
  )
}

//----------------------------------------------------------------------------------------------
//  readWholeNumber — the whole number typed in a field, or a fallback when it isn't one (or is
//  below 1)
//
//  Params:
//    text     — the typed text
//    fallback — the value to use instead
//
//  Returns:
//    the number
//----------------------------------------------------------------------------------------------
function readWholeNumber(text: string, fallback: number): number {
  const value = Number.parseInt(text, 10)
  const result = Number.isFinite(value) && value >= 1 ? value : fallback
  return result
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  heading: { fontSize: 17, fontWeight: 'bold' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fen: { fontSize: 12, color: '#4b5563' },
  note: { fontSize: 13, color: '#4b5563' }
})
