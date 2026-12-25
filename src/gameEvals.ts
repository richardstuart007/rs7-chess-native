//==============================================================================================
//  1) DESCRIPTION
//    gameEvals — Game review's stored analysis as rs7-chess's tgev_game_evals rows
//    (PLAN_analysis-start-move T3): building a row from two positions' engine results, and
//    loading a game's rows (turning a v1.0.8 per-position file into rows once).
//
//    Exports:
//      buildGameEvalRow — one move's row, as rs7-chess analyzeGame builds its PlyEvaluation
//      loadGameEvals    — a game's rows, converting and re-saving an old file first
//
//  2) NOTES
//    As rs7-chess: gev_cp is the position after the move (White's side); gev_best_move /
//    gev_best_move_san / gev_best_line are the best move and line in the position before (the
//    line in SAN, its first STOCKFISH_BESTLINE_LENGTH moves); gev_depth is the lower of the two
//    positions' depths; gev_cp_change is from the mover's side (White moves on even plies).
//    A row with no position before it (the first position a run searches) holds gev_cp and
//    gev_depth only; the rest is null.
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: Game review stores tgev rows (PLAN_analysis-start-move T3)
//==============================================================================================

import { Chess } from 'chess.js'

import { STOCKFISH_BESTLINE_LENGTH } from '@/constants'
import { bestMoveSan } from '@/moveReview'
import { readGameEvals, readNativeResults, saveGameEvals } from '@/resultStore'
import type { GamePly, NativePositionResult, NativeResults, table_GameEvals } from '@/types'

//----------------------------------------------------------------------------------
//  buildGameEvalRow — one move's tgev_game_evals row
//  Params:  ply       — the move
//           fenBefore — the position the move was played from
//           before    — the engine's result for that position, or null when it has none here
//           beforePv  — the engine's main line in that position (UCI), [] when not known
//           after     — the engine's result for the position after the move
//  Returns: the row
//----------------------------------------------------------------------------------
export function buildGameEvalRow(
  ply: GamePly,
  fenBefore: string,
  before: NativePositionResult | null,
  beforePv: string[],
  after: NativePositionResult
): table_GameEvals {
  if (before === null) {
    const partialRow: table_GameEvals = {
      gev_ply: ply.gev_ply,
      gev_san: ply.gev_san,
      gev_fen_after: ply.gev_fen_after,
      gev_cp: after.cp,
      gev_best_move: null,
      gev_best_move_san: null,
      gev_best_line: null,
      gev_depth: after.depth,
      gev_cp_change: null
    }
    return partialRow
  }
  const isWhiteMove = ply.gev_ply % 2 === 0
  //
  //  cpChange from the mover's own side: positive = good for the mover (rs7-chess)
  //
  const gev_cp_change = isWhiteMove ? after.cp - before.cp : before.cp - after.cp
  const row: table_GameEvals = {
    gev_ply: ply.gev_ply,
    gev_san: ply.gev_san,
    gev_fen_after: ply.gev_fen_after,
    gev_cp: after.cp,
    gev_best_move: before.best_move,
    gev_best_move_san: bestMoveSan(fenBefore, before.best_move),
    gev_best_line: uciLineToSans(fenBefore, beforePv.slice(0, STOCKFISH_BESTLINE_LENGTH)),
    gev_depth: Math.min(before.depth, after.depth),
    gev_cp_change
  }
  return row
}

//----------------------------------------------------------------------------------
//  loadGameEvals — a game's rows; a v1.0.8 per-position file is turned into rows and saved
//  Params:  id           — the chess.com game number
//           plies        — the game's moves
//           positionFens — index 0 = the start position, n = after gev_ply n − 1
//  Returns: the rows by gev_ply ([] when none are held)
//----------------------------------------------------------------------------------
export async function loadGameEvals(id: number, plies: GamePly[], positionFens: string[]): Promise<table_GameEvals[]> {
  const rows = await readGameEvals(id)
  if (rows !== null) return rows
  const nativeResults = await readNativeResults('analysis', id)
  const convertedRows = rowsFromNativeResults(nativeResults, plies, positionFens)
  await saveGameEvals(id, convertedRows)
  return convertedRows
}

//----------------------------------------------------------------------------------
//  rowsFromNativeResults — a v1.0.8 per-position file as rows (no main lines were kept, so
//  gev_best_line is [] as rs7-chess gives a cached position)
//  Params:  nativeResults — position index → result
//           plies         — the game's moves
//           positionFens  — the game's positions
//  Returns: one row per move whose position after has a result
//----------------------------------------------------------------------------------
function rowsFromNativeResults(nativeResults: NativeResults, plies: GamePly[], positionFens: string[]): table_GameEvals[] {
  const rows: table_GameEvals[] = []
  for (const ply of plies) {
    const after = nativeResults[String(ply.gev_ply + 1)]
    if (after === undefined) continue
    const before = nativeResults[String(ply.gev_ply)] ?? null
    rows.push(buildGameEvalRow(ply, positionFens[ply.gev_ply], before, [], after))
  }
  return rows
}

//----------------------------------------------------------------------------------
//  uciLineToSans — a line of UCI moves as SAN, played from a position (rs7-chess uciLineToSans)
//  Params:  fen      — the position the line starts from
//           uciMoves — the moves (e.g. ['e2e4', 'e7e5'])
//  Returns: the moves in SAN, stopping at the first that can't be played
//----------------------------------------------------------------------------------
function uciLineToSans(fen: string, uciMoves: string[]): string[] {
  const sans: string[] = []
  try {
    const chess = new Chess(fen)
    for (const uciMove of uciMoves) {
      const move = chess.move({ from: uciMove.slice(0, 2), to: uciMove.slice(2, 4), promotion: uciMove.slice(4) || undefined })
      sans.push(move.san)
    }
  } catch (error) {
    console.error('Best line not read: ' + (error as Error).message)
  }
  return sans
}
