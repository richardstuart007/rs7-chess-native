//==============================================================================================
//  1) DESCRIPTION
//    openNativeEngine — starts the native Stockfish built by dawikk-stockfish and returns an
//    EngineLink to it.
//
//    Parameters:
//      onStatus — called with progress text (engine start)
//
//    Returns:
//      the EngineLink (send / subscribe)
//
//  2) NOTES
//    Talks to the package's native module directly (NativeModules.RNStockfishModule: initEngine,
//    sendCommand; event 'stockfish-output', one per engine line) instead of importing its
//    JavaScript layer, because:
//      - that layer is published as raw .tsx that fails type-checking under RN 0.88;
//      - its addMessageListener keeps only the latest line per 300 ms, which loses uciok/readyok;
//      - importing it throws at once if the native part is missing, crashing the whole app.
//    A missing native part shows here as an error instead.
//
//    Networks: none are downloaded or set. The engine library is ~113 MB, which means Stockfish's
//    two NNUE networks are built into it; the search readout holds the network the engine reports
//    using (PLAN_engine-test-build-2 item 4).
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//    2026-12-24 — network download and the EvalFile / EvalFileSmall setup commands removed (the
//                 networks are built into the engine); returns the EngineLink only
//==============================================================================================

import { NativeEventEmitter, NativeModules } from 'react-native'
import { write_logging } from 'rs7-shared-native/write_logging'

import type { EngineLink } from '@/types'

type NativeStockfishModule = {
  initEngine: () => Promise<boolean>
  sendCommand: (command: string) => Promise<boolean>
}

const NATIVE_MODULE_NAME = 'RNStockfishModule'
const NATIVE_OUTPUT_EVENT = 'stockfish-output'

export async function openNativeEngine(onStatus: (text: string) => void): Promise<EngineLink> {
  const nativeModule = NativeModules[NATIVE_MODULE_NAME] as NativeStockfishModule | undefined
  if (nativeModule === undefined) throw new Error(`Native module ${NATIVE_MODULE_NAME} is not in this build`)

  onStatus('Starting native engine')
  await nativeModule.initEngine()
  const emitter = new NativeEventEmitter(NativeModules[NATIVE_MODULE_NAME])

  //------------------------------------------------------------------------------------------
  //  send — passes one UCI command to the native engine (failures are logged)
  //  Params:  command — the UCI text
  //------------------------------------------------------------------------------------------
  function send(command: string): void {
    sendAndLog(nativeModule as NativeStockfishModule, command)
  }

  //------------------------------------------------------------------------------------------
  //  subscribe — listens to every engine output line
  //  Params:  onLine — called with each line
  //  Returns: the unsubscribe function
  //------------------------------------------------------------------------------------------
  function subscribe(onLine: (line: string) => void): () => void {
    const subscription = emitter.addListener(NATIVE_OUTPUT_EVENT, line => onLine(String(line)))
    const unsubscribe = () => subscription.remove()
    return unsubscribe
  }

  const link: EngineLink = { send, subscribe }
  return link
}

//----------------------------------------------------------------------------------------------
//  sendAndLog — sends one command to the native module, logging a failure instead of leaving
//  an unhandled promise
//
//  Params:
//    nativeModule — the native Stockfish module
//    command      — the UCI text
//----------------------------------------------------------------------------------------------
async function sendAndLog(nativeModule: NativeStockfishModule, command: string): Promise<void> {
  try {
    await nativeModule.sendCommand(command)
  } catch (error) {
    write_logging({
      lg_caller: 'engineNative',
      lg_functionname: 'sendAndLog',
      lg_msg: `Native engine did not take '${command}': ` + (error as Error).message,
      lg_severity: 'E'
    })
  }
}
