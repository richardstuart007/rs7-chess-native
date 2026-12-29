//==============================================================================================
//  1) DESCRIPTION
//    resultStore — the phone's native Stockfish results for a game: the engine compare game, per
//    position (folder 'compare'), and games analysed in Game review, as rs7-chess's
//    tgev_game_evals rows (folder 'analysis').
//
//    Exports:
//      readNativeResults  — every result held for a game
//      saveNativeResult   — adds (or replaces) one position's result
//      clearNativeResults — removes a game's results ("Start again")
//      readGameEvals      — a Game review game's tgev_game_evals rows
//      saveGameEvals      — writes a Game review game's rows
//
//  2) NOTES
//    One file per game, <folder>/<id>.json (NativeResults: position index → result); the id is
//    gd_gdid for the compare game and the chess.com game number for Game review (R9). Each
//    result is written as soon as its search ends, so a run stopped or closed part-way keeps
//    what it has done. Nothing here throws: failures are logged; a file that can't be read
//    counts as no results. In the style of gameStore.ts.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new as compareStore.ts: engine compare (PLAN_engine-compare)
//    2026-12-25 — renamed resultStore.ts; every function takes the folder first (PLAN_game-review
//                 step 2, item 4)
//    2026-12-26 — readGameEvals / saveGameEvals: Game review keeps tgev_game_evals rows
//                 (PLAN_analysis-start-move T3)
//==============================================================================================

import { Directory, File, Paths } from 'expo-file-system'
import { write_logging } from 'rs7-shared-native/write_logging'

import type { GameEvalsFile, NativePositionResult, NativeResults, ResultFolder, table_GameEvals } from '@/types'

//----------------------------------------------------------------------------------
//  readNativeResults — every result held for a game
//  Params:  folder — 'compare' or 'analysis'
//           id     — the game
//  Returns: position index → result; {} when none are held or the file can't be read
//----------------------------------------------------------------------------------
export async function readNativeResults(folder: ResultFolder, id: number): Promise<NativeResults> {
  try {
    const file = resultsFile(folder, id)
    if (!file.exists) return {}
    const nativeResults = JSON.parse(await file.text()) as NativeResults
    return nativeResults
  } catch (error) {
    write_logging({
      lg_caller: 'resultStore',
      lg_functionname: 'readNativeResults',
      lg_msg: 'Engine results not read: ' + (error as Error).message,
      lg_severity: 'E'
    })
    return {}
  }
}

//----------------------------------------------------------------------------------
//  saveNativeResult — adds (or replaces) one position's result and writes the file
//  Params:  folder        — 'compare' or 'analysis'
//           id            — the game
//           positionIndex — 0 = start position, n = after gev_ply n − 1
//           result        — the position's result
//  Returns: every result now held
//----------------------------------------------------------------------------------
export async function saveNativeResult(
  folder: ResultFolder,
  id: number,
  positionIndex: number,
  result: NativePositionResult
): Promise<NativeResults> {
  const held = await readNativeResults(folder, id)
  const nativeResults: NativeResults = { ...held, [String(positionIndex)]: result }
  try {
    const directory = new Directory(Paths.document, folder)
    directory.create({ idempotent: true, intermediates: true })
    await resultsFile(folder, id).write(JSON.stringify(nativeResults))
  } catch (error) {
    write_logging({
      lg_caller: 'resultStore',
      lg_functionname: 'saveNativeResult',
      lg_msg: 'Engine result not saved: ' + (error as Error).message,
      lg_severity: 'E'
    })
  }
  return nativeResults
}

//----------------------------------------------------------------------------------
//  clearNativeResults — removes a game's results
//  Params:  folder — 'compare' or 'analysis'
//           id     — the game
//----------------------------------------------------------------------------------
export function clearNativeResults(folder: ResultFolder, id: number): void {
  try {
    const file = resultsFile(folder, id)
    if (file.exists) file.delete()
  } catch (error) {
    write_logging({
      lg_caller: 'resultStore',
      lg_functionname: 'clearNativeResults',
      lg_msg: 'Engine results not cleared: ' + (error as Error).message,
      lg_severity: 'E'
    })
  }
}

//----------------------------------------------------------------------------------
//  readGameEvals — a Game review game's tgev_game_evals rows (analysis/<game id>.json)
//  Params:  id — the chess.com game number
//  Returns: the rows by gev_ply; [] when there is no file or it can't be read; null when the
//           file is still in v1.0.8's per-position form (to be converted, gameEvals.ts)
//----------------------------------------------------------------------------------
export async function readGameEvals(id: number): Promise<table_GameEvals[] | null> {
  try {
    const file = resultsFile('analysis', id)
    if (!file.exists) return []
    const parsed = JSON.parse(await file.text()) as Partial<GameEvalsFile>
    const rows = Array.isArray(parsed.tgev_game_evals) ? parsed.tgev_game_evals : null
    return rows
  } catch (error) {
    write_logging({
      lg_caller: 'resultStore',
      lg_functionname: 'readGameEvals',
      lg_msg: 'Game analysis not read: ' + (error as Error).message,
      lg_severity: 'E'
    })
    return []
  }
}

//----------------------------------------------------------------------------------
//  saveGameEvals — writes a Game review game's rows, replacing the file
//  Params:  id   — the chess.com game number
//           rows — every row held, by gev_ply
//----------------------------------------------------------------------------------
export async function saveGameEvals(id: number, rows: table_GameEvals[]): Promise<void> {
  const gameEvalsFile: GameEvalsFile = { tgev_game_evals: rows }
  try {
    const directory = new Directory(Paths.document, 'analysis')
    directory.create({ idempotent: true, intermediates: true })
    await resultsFile('analysis', id).write(JSON.stringify(gameEvalsFile))
  } catch (error) {
    write_logging({
      lg_caller: 'resultStore',
      lg_functionname: 'saveGameEvals',
      lg_msg: 'Game analysis not saved: ' + (error as Error).message,
      lg_severity: 'E'
    })
  }
}
//----------------------------------------------------------------------------------
//  resultsFile — a game's results file
//  Params:  folder — 'compare' or 'analysis'
//           id     — the game
//  Returns: the File (may not exist yet)
//----------------------------------------------------------------------------------
function resultsFile(folder: ResultFolder, id: number): File {
  const file = new File(new Directory(Paths.document, folder), `${id}.json`)
  return file
}
