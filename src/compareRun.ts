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
//    A position whose result is already held is skipped, so a stopped run carries on where it
//    left off. Each search uses runSearch with Hash COMPARE_HASH_MB and Threads COMPARE_THREADS.
//    The engine's score is from the side to move; it is turned to White's side using the FEN's
//    side to move, and a mate in n becomes ±(MATE_CP − n), as rs7-chess stores it.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: engine compare (PLAN_engine-compare)
//==============================================================================================

import { clearNativeResults, readNativeResults, saveNativeResult } from '@/compareStore'
import { COMPARE_HASH_MB, COMPARE_THREADS, MATE_CP } from '@/constants'
import { openNativeEngine } from '@/engineNative'
import type { CompareGameFile, NativePositionResult, NativeResults, SearchReadout } from '@/types'
import { runSearch } from '@/uciSearch'

//
//  The standard starting position, in the same 4-field form as gev_fen_after (no move counters)
//
const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'

//
//  Stockfish's best move when the side to move has no legal move
//
const NO_MOVE = '(none)'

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
  const gd_gdid = game.tgd_gamesdecon.gd_gdid
  const fens = comparePositionFens(game)
  let nativeResults = await readNativeResults(gd_gdid)
  const link = await openNativeEngine(onStatus)
  const setupCommands = [`setoption name Hash value ${COMPARE_HASH_MB}`, `setoption name Threads value ${COMPARE_THREADS}`]

  for (let positionIndex = 0; positionIndex < fens.length; positionIndex++) {
    if (nativeResults[String(positionIndex)] !== undefined) continue
    if (shouldStop()) return 'stopped'
    onStatus(`Position ${positionIndex + 1} of ${fens.length}`)
    const fen = fens[positionIndex]
    const readout = await runSearch({ link, setupCommands, fen, depth, onUpdate: ignoreUpdate })
    const result = nativeResult(fen, readout)
    nativeResults = await saveNativeResult(gd_gdid, positionIndex, result)
    onResult(nativeResults)
  }
  return 'done'
}

//----------------------------------------------------------------------------------
//  startCompareAgain — "Start again": removes the game's held results
//  Params:  gd_gdid — the game
//----------------------------------------------------------------------------------
export function startCompareAgain(gd_gdid: number): void {
  clearNativeResults(gd_gdid)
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

//----------------------------------------------------------------------------------
//  ignoreUpdate — runSearch's progress callback; the compare screen shows positions, not the
//  live lines of one search
//----------------------------------------------------------------------------------
function ignoreUpdate(): void {}

//----------------------------------------------------------------------------------
//  nativeResult — one search's readout as a stored result on rs7-chess's scale
//  Params:  fen     — the position searched
//           readout — the search's final readout
//  Returns: the result (cp from White's side, mate as ±(MATE_CP − n))
//----------------------------------------------------------------------------------
function nativeResult(fen: string, readout: SearchReadout): NativePositionResult {
  const cpSideToMove = scoreToCp(readout.scoreText)
  const isWhiteToMove = fen.split(' ')[1] === 'w'
  const cpWhite = isWhiteToMove ? cpSideToMove : -cpSideToMove
  const best_move = readout.bestMove === null || readout.bestMove === NO_MOVE ? null : readout.bestMove
  const result: NativePositionResult = {
    fen,
    cp: cpWhite,
    best_move,
    depth: readout.depth ?? 0,
    nps: readout.nps,
    time_ms: readout.wallTimeMs ?? 0
  }
  return result
}

//----------------------------------------------------------------------------------
//  scoreToCp — a readout's score ('cp 25' or 'mate -3') in centipawns for the side to move,
//  mates on rs7-chess's scale (mate in n → MATE_CP − n; mated in n → −MATE_CP + n)
//  Params:  scoreText — the readout's score text, or null
//  Returns: the centipawns; throws when the search gave no score
//----------------------------------------------------------------------------------
function scoreToCp(scoreText: string | null): number {
  if (scoreText === null) throw new Error('The engine gave no score for a position')
  const [kind, valueText] = scoreText.split(' ')
  const value = Number(valueText)
  if (kind !== 'mate') return value
  const mateCp = value > 0 ? MATE_CP - value : -MATE_CP + Math.abs(value)
  return mateCp
}
