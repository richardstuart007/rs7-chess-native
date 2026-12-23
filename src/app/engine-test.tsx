//==============================================================================================
//  1) DESCRIPTION
//    EngineTestScreen — the engine test (PLAN_offline-chess-app section E): pick one of the two
//    agreed positions, set Depth (default 20) and Threads, then Start the native Stockfish
//    (dawikk-stockfish) and read its readout. Opened from the Games screen's footer.
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//    2026-12-24 — the WASM / WebView engine (b) removed (it failed on the phone): one panel
//    2026-12-24 — moved from app/index.tsx to app/engine-test.tsx (the Games screen is home)
//==============================================================================================

import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'

import EnginePanel from '@/components/EnginePanel'
import NumberField from '@/components/NumberField'
import TestButton from '@/components/TestButton'
import { ENGINE_DEFAULT_THREADS, ENGINE_TEST_DEPTH, ENGINE_TEST_POSITIONS } from '@/constants'
import { openNativeEngine } from '@/engineNative'

export default function EngineTestScreen() {
  const [positionIndex, setPositionIndex] = useState(0)
  const [depthText, setDepthText] = useState(String(ENGINE_TEST_DEPTH))
  const [threadsText, setThreadsText] = useState(String(ENGINE_DEFAULT_THREADS))

  const position = ENGINE_TEST_POSITIONS[positionIndex]
  const depth = readWholeNumber(depthText, ENGINE_TEST_DEPTH)
  const threads = readWholeNumber(threadsText, ENGINE_DEFAULT_THREADS)
  const extraCommands = [`setoption name Threads value ${threads}`]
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

      <EnginePanel
        title='Native Stockfish'
        openEngine={openNativeEngine}
        extraCommands={extraCommands}
        fen={position.fen}
        depth={depth}
      />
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
  fen: { fontSize: 12, color: '#4b5563' }
})
