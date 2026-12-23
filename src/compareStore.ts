//==============================================================================================
//  1) DESCRIPTION
//    compareStore — the phone's native Stockfish results for the compare game, kept per position
//    (PLAN_engine-compare P6).
//
//    Exports:
//      readNativeResults  — every result held for a game
//      saveNativeResult   — adds (or replaces) one position's result
//      clearNativeResults — removes a game's results ("Start again")
//
//  2) NOTES
//    One file per game, compare/<gd_gdid>.json (NativeResults: position index → result). Each
//    result is written as soon as its search ends, so a run stopped or closed part-way keeps
//    what it has done. Nothing here throws: failures are logged; a file that can't be read
//    counts as no results. In the style of gameStore.ts.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: engine compare (PLAN_engine-compare)
//==============================================================================================

import { Directory, File, Paths } from 'expo-file-system'

import type { NativePositionResult, NativeResults } from '@/types'

const COMPARE_FOLDER = 'compare'

//----------------------------------------------------------------------------------
//  readNativeResults — every result held for a game
//  Params:  gd_gdid — the game
//  Returns: position index → result; {} when none are held or the file can't be read
//----------------------------------------------------------------------------------
export async function readNativeResults(gd_gdid: number): Promise<NativeResults> {
  try {
    const file = resultsFile(gd_gdid)
    if (!file.exists) return {}
    const nativeResults = JSON.parse(await file.text()) as NativeResults
    return nativeResults
  } catch (error) {
    console.error('Compare results not read: ' + (error as Error).message)
    return {}
  }
}

//----------------------------------------------------------------------------------
//  saveNativeResult — adds (or replaces) one position's result and writes the file
//  Params:  gd_gdid       — the game
//           positionIndex — 0 = start position, n = after gev_ply n − 1
//           result        — the position's result
//  Returns: every result now held
//----------------------------------------------------------------------------------
export async function saveNativeResult(
  gd_gdid: number,
  positionIndex: number,
  result: NativePositionResult
): Promise<NativeResults> {
  const held = await readNativeResults(gd_gdid)
  const nativeResults: NativeResults = { ...held, [String(positionIndex)]: result }
  try {
    const folder = new Directory(Paths.document, COMPARE_FOLDER)
    folder.create({ idempotent: true, intermediates: true })
    await resultsFile(gd_gdid).write(JSON.stringify(nativeResults))
  } catch (error) {
    console.error('Compare result not saved: ' + (error as Error).message)
  }
  return nativeResults
}

//----------------------------------------------------------------------------------
//  clearNativeResults — removes a game's results
//  Params:  gd_gdid — the game
//----------------------------------------------------------------------------------
export function clearNativeResults(gd_gdid: number): void {
  try {
    const file = resultsFile(gd_gdid)
    if (file.exists) file.delete()
  } catch (error) {
    console.error('Compare results not cleared: ' + (error as Error).message)
  }
}

//----------------------------------------------------------------------------------
//  resultsFile — a game's results file
//  Params:  gd_gdid — the game
//  Returns: the File (may not exist yet)
//----------------------------------------------------------------------------------
function resultsFile(gd_gdid: number): File {
  const file = new File(new Directory(Paths.document, COMPARE_FOLDER), `${gd_gdid}.json`)
  return file
}
