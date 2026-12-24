//==============================================================================================
//  1) DESCRIPTION
//    runCompare — analyses the compare game's positions on the phone with native Stockfish, the
//    same way rs7-chess's analyzeGame did (PLAN_engine-compare P4 / P5): N + 1 positions for N
//    moves (the start position, then each gev_fen_after), one at a time, each saved as soon as it
//    is done.
//
//    Parameters:
//      game     — the compare game file (src/data/compareGame.json)
//      depth    — the depth to search each position to (the game's saved gev_depth)
//      onResult — called after each position with every result now held
//      onStatus — called with progress text ('Position 12 of 83', 'Starting native engine')
//      shouldStop — polled between positions; true ends the run after the current position
//
//    Returns:
//      'done' when every position has a result, 'stopped' when shouldStop ended it; rejects on
//      an engine error (the results saved so far are kept)
//
//  2) NOTES
//    The loop itself is runAnalysis (analysisRun.ts), shared with Game review; the results are
//    kept in resultStore's 'compare' folder under the game's gd_gdid.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: engine compare (PLAN_engine-compare)
//    2026-12-25 — the loop moved to runAnalysis in analysisRun.ts; results via resultStore
//                 (PLAN_game-review step 2)
//==============================================================================================

import { runAnalysis, START_FEN } from '@/analysisRun'
import { clearNativeResults } from '@/resultStore'
import type { CompareGameFile, NativeResults } from '@/types'

export async function runCompare({
  game,
  depth,
  onResult,
  onStatus,
  shouldStop
}: {
  game: CompareGameFile
  depth: number
  onResult: (nativeResults: NativeResults) => void
  onStatus: (text: string) => void
  shouldStop: () => boolean
}): Promise<'done' | 'stopped'> {
  const ending = await runAnalysis({
    folder: 'compare',
    id: game.tgd_gamesdecon.gd_gdid,
    positionFens: comparePositionFens(game),
    depth,
    onResult,
    onStatus,
    shouldStop
  })
  return ending
}

//----------------------------------------------------------------------------------
//  startCompareAgain — "Start again": removes the game's held results
//  Params:  gd_gdid — the game
//----------------------------------------------------------------------------------
export function startCompareAgain(gd_gdid: number): void {
  clearNativeResults('compare', gd_gdid)
}

//----------------------------------------------------------------------------------
//  comparePositionFens — the N + 1 positions of the game, as rs7-chess searched them
//  Params:  game — the compare game file
//  Returns: index 0 = the start position, index n = the position after gev_ply n − 1
//----------------------------------------------------------------------------------
export function comparePositionFens(game: CompareGameFile): string[] {
  const fens = [START_FEN, ...game.tgev_game_evals.map(row => row.gev_fen_after)]
  return fens
}
