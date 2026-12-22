//==============================================================================================
//  1) DESCRIPTION
//    openNativeEngine — route (a): starts the native Stockfish built by dawikk-stockfish and
//    returns an EngineLink to it, plus the setup commands that point the engine at its network
//    files.
//
//    Parameters:
//      onStatus — called with progress text (network download, engine start)
//
//    Returns:
//      link          — the EngineLink (send / subscribe)
//      setupCommands — setoption EvalFile / EvalFileSmall with the networks' full paths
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
//    Networks: the package's Android build has no working way to put them where the engine
//    looks (its asset-copy helper is never called), so this downloads them once from
//    NNUE_BASE_URL into the app's document folder and passes their full paths with the standard
//    UCI options EvalFile / EvalFileSmall. Needs the internet the first time only.
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//==============================================================================================

import { Directory, File, Paths } from 'expo-file-system'
import { NativeEventEmitter, NativeModules } from 'react-native'

import { NNUE_BASE_URL, NNUE_BIG_FILENAME, NNUE_FOLDER, NNUE_SMALL_FILENAME } from '@/constants'
import type { EngineLink } from '@/types'

type NativeStockfishModule = {
  initEngine: () => Promise<boolean>
  sendCommand: (command: string) => Promise<boolean>
}

const NATIVE_MODULE_NAME = 'RNStockfishModule'
const NATIVE_OUTPUT_EVENT = 'stockfish-output'

export async function openNativeEngine(
  onStatus: (text: string) => void
): Promise<{ link: EngineLink; setupCommands: string[] }> {
  const nativeModule = NativeModules[NATIVE_MODULE_NAME] as NativeStockfishModule | undefined
  if (nativeModule === undefined) throw new Error(`Native module ${NATIVE_MODULE_NAME} is not in this build`)

  const bigPath = await ensureNetwork(NNUE_BIG_FILENAME, onStatus)
  const smallPath = await ensureNetwork(NNUE_SMALL_FILENAME, onStatus)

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
  const setupCommands = [
    `setoption name EvalFile value ${bigPath}`,
    `setoption name EvalFileSmall value ${smallPath}`
  ]
  const result = { link, setupCommands }
  return result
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
    console.error(`Native engine did not take '${command}': ` + (error as Error).message)
  }
}

//----------------------------------------------------------------------------------------------
//  ensureNetwork — makes sure one network file is in the app's document folder, downloading it
//  the first time
//
//  Params:
//    filename — the network file name
//    onStatus — called with progress text
//
//  Returns:
//    the file's full path on the phone (no file:// prefix), as the engine needs it
//----------------------------------------------------------------------------------------------
async function ensureNetwork(filename: string, onStatus: (text: string) => void): Promise<string> {
  const folder = new Directory(Paths.document, NNUE_FOLDER)
  if (!folder.exists) folder.create()
  const file = new File(folder, filename)
  if (!file.exists) {
    onStatus(`Downloading ${filename} (first use only)`)
    await File.downloadFileAsync(NNUE_BASE_URL + filename, file)
  }
  const path = decodeURI(file.uri.replace('file://', ''))
  return path
}
