//==============================================================================================
//  1) DESCRIPTION
//    EnginePanel — the engine's section of the test screen: title, Start / Stop, a spinner while
//    searching (if it freezes, the screen is frozen), and the readout (status, network, depth,
//    score, best move, speed, engine time, wall time) or the error.
//
//    Parameters:
//      title         — e.g. 'Native Stockfish'
//      openEngine    — starts the engine (first Start only; the result is kept) and returns its
//                      EngineLink; onStatus reports progress
//      extraCommands — setup commands for this search (e.g. Threads)
//      fen           — the position to search
//      depth         — the depth to search to
//      disabled      — optional; Start is greyed out (e.g. the engine is not available yet)
//
//  2) NOTES
//    Errors are shown in the panel and logged with write_logging ('Consequence: ' + message).
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//    2026-12-24 — openEngine returns the EngineLink only (no route setup commands); new
//                 Network row (the network file(s) the engine reports using)
//==============================================================================================

import { useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { write_logging } from 'rs7-shared-native/write_logging'

import TestButton from '@/components/TestButton'
import type { EngineLink, SearchReadout } from '@/types'
import { emptyReadout, runSearch, stopSearch } from '@/uciSearch'

export default function EnginePanel({
  title,
  openEngine,
  extraCommands,
  fen,
  depth,
  disabled = false
}: {
  title: string
  openEngine: (onStatus: (text: string) => void) => Promise<EngineLink>
  extraCommands: string[]
  fen: string
  depth: number
  disabled?: boolean
}) {
  const [readout, setReadout] = useState<SearchReadout>(emptyReadout('Not started'))
  const [isRunning, setIsRunning] = useState(false)
  const [errorText, setErrorText] = useState<string | null>(null)
  const linkRef = useRef<EngineLink | null>(null)

  //------------------------------------------------------------------------------------------
  //  handleStart — opens the engine if needed, then runs one search, showing progress
  //------------------------------------------------------------------------------------------
  async function handleStart(): Promise<void> {
    setIsRunning(true)
    setErrorText(null)
    try {
      if (linkRef.current === null) {
        linkRef.current = await openEngine(text => setReadout(emptyReadout(text)))
      }
      const link = linkRef.current
      await runSearch({ link, setupCommands: extraCommands, fen, depth, onUpdate: setReadout })
    } catch (error) {
      const message = (error as Error).message
      write_logging({
        lg_caller: 'EnginePanel',
        lg_functionname: 'handleStart',
        lg_msg: 'Engine test search failed: ' + message,
        lg_severity: 'E'
      })
      setErrorText(message)
    } finally {
      setIsRunning(false)
    }
  }

  //------------------------------------------------------------------------------------------
  //  handleStop — stops the running search (the engine answers with its best move so far)
  //------------------------------------------------------------------------------------------
  function handleStop(): void {
    const link = linkRef.current
    if (link !== null) stopSearch(link)
  }

  const isStartDisabled = disabled || isRunning
  const isStopDisabled = !isRunning
  const showError = errorText !== null
  const networkText = readout.networkText ?? '-'
  const depthText = readout.depth === null ? '-' : String(readout.depth)
  const scoreText = readout.scoreText ?? '-'
  const bestMoveText = readout.bestMove ?? '-'
  const npsText = readout.nps === null ? '-' : `${Math.round(readout.nps / 1000)} k nodes/s`
  const engineTimeText = readout.engineTimeMs === null ? '-' : `${(readout.engineTimeMs / 1000).toFixed(1)} s`
  const wallTimeText = readout.wallTimeMs === null ? '-' : `${(readout.wallTimeMs / 1000).toFixed(1)} s`
  const rows = [
    { label: 'Status', value: readout.status },
    { label: 'Network', value: networkText },
    { label: 'Depth', value: depthText },
    { label: 'Score', value: scoreText },
    { label: 'Best move', value: bestMoveText },
    { label: 'Speed', value: npsText },
    { label: 'Engine time', value: engineTimeText },
    { label: 'Wall time', value: wallTimeText }
  ]

  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <Text style={styles.title}>{title}</Text>
        <ActivityIndicator animating={isRunning} />
      </View>
      <View style={styles.buttons}>
        <TestButton label='Start' onPress={handleStart} disabled={isStartDisabled} />
        <TestButton label='Stop' onPress={handleStop} disabled={isStopDisabled} />
      </View>
      {rows.map(row => (
        <View key={row.label} style={styles.row}>
          <Text style={styles.rowLabel}>{row.label}</Text>
          <Text style={styles.rowValue}>{row.value}</Text>
        </View>
      ))}
      {showError && <Text style={styles.error}>{errorText}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 12, gap: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: 'bold' },
  buttons: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row' },
  rowLabel: { width: 100, color: '#4b5563' },
  rowValue: { flex: 1 },
  error: { color: '#b91c1c' }
})
