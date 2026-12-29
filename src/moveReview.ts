//==============================================================================================
//  1) DESCRIPTION
//    moveReview — each move of a game with its analysis, read from the game's tgev_game_evals
//    rows (PLAN_analysis-start-move T3): the gev_* values, the cp loss from the mover's side and
//    the move's badge.
//
//    Exports:
//      PlyReview       — one move's review row
//      buildPlyReviews — every move's row from the game's moves and its tgev rows
//      classifyMove    — a cp loss as a badge (rs7-chess classifyMove)
//      bestMoveSan     — a UCI best move in SAN for the position it was found in
//
//  2) NOTES
//    As rs7-chess: cp_loss = max(0, −gev_cp_change). A move with no row, or a row with no
//    gev_cp_change (the row before the first position a run searched), has no badge.
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review (PLAN_game-review)
//    2026-12-26 — built from the stored tgev rows, not per-position results; cp_before dropped
//                 (PLAN_analysis-start-move T3)
//==============================================================================================

import { Chess } from 'chess.js'
import { write_logging } from 'rs7-shared-native/write_logging'

import { STOCKFISH_BLUNDER_CP, STOCKFISH_INACCURACY_CP, STOCKFISH_MISTAKE_CP } from '@/constants'
import type { GamePly, MoveClassification, table_GameEvals } from '@/types'

export type PlyReview = {
  ply: GamePly
  gev_cp: number | null
  gev_best_move: string | null
  gev_best_move_san: string | null
  cp_loss: number | null
  classification: MoveClassification | null
  gev_depth: number | null
}

//----------------------------------------------------------------------------------
//  buildPlyReviews — every move's review row
//  Params:  plies          — the game's moves
//           gameEvalRows   — the game's tgev rows
//  Returns: one PlyReview per move, in order
//----------------------------------------------------------------------------------
export function buildPlyReviews(plies: GamePly[], gameEvalRows: table_GameEvals[]): PlyReview[] {
  const rowsByPly = new Map(gameEvalRows.map(row => [row.gev_ply, row]))
  const plyReviews = plies.map(ply => plyReview(ply, rowsByPly.get(ply.gev_ply) ?? null))
  return plyReviews
}

//----------------------------------------------------------------------------------
//  plyReview — one move's review row
//  Params:  ply — the move
//           row — its tgev row, or null
//  Returns: the row (analysis fields null when there is no row)
//----------------------------------------------------------------------------------
function plyReview(ply: GamePly, row: table_GameEvals | null): PlyReview {
  const gev_cp_change = row?.gev_cp_change ?? null
  const cp_loss = gev_cp_change === null ? null : Math.max(0, -gev_cp_change)
  const classification = cp_loss === null ? null : classifyMove(cp_loss)
  const review: PlyReview = {
    ply,
    gev_cp: row?.gev_cp ?? null,
    gev_best_move: row?.gev_best_move ?? null,
    gev_best_move_san: row?.gev_best_move_san ?? null,
    cp_loss,
    classification,
    gev_depth: row?.gev_depth ?? null
  }
  return review
}
//----------------------------------------------------------------------------------
//  classifyMove — a move's badge from its cp loss (rs7-chess's limits, strictly greater than)
//  Params:  cpLoss — the move's centipawn loss
//  Returns: 'blunder', 'mistake', 'inaccuracy' or 'good'
//----------------------------------------------------------------------------------
export function classifyMove(cpLoss: number): MoveClassification {
  let classification: MoveClassification = 'good'
  if (cpLoss > STOCKFISH_BLUNDER_CP) classification = 'blunder'
  else if (cpLoss > STOCKFISH_MISTAKE_CP) classification = 'mistake'
  else if (cpLoss > STOCKFISH_INACCURACY_CP) classification = 'inaccuracy'
  return classification
}

//----------------------------------------------------------------------------------
//  bestMoveSan — a UCI move (e.g. 'e7e8q') as SAN in the position it was found in
//  Params:  fen      — the position
//           uciMove  — the move, or null
//  Returns: the SAN (e.g. 'e8=Q+'); null when there is no move or it isn't legal there
//----------------------------------------------------------------------------------
export function bestMoveSan(fen: string, uciMove: string | null): string | null {
  if (uciMove === null) return null
  try {
    const chess = new Chess(fen)
    const move = chess.move({ from: uciMove.slice(0, 2), to: uciMove.slice(2, 4), promotion: uciMove.slice(4) || undefined })
    const san = move.san
    return san
  } catch (error) {
    write_logging({
      lg_caller: 'moveReview',
      lg_functionname: 'bestMoveSan',
      lg_msg: 'Best move not shown: ' + (error as Error).message,
      lg_severity: 'W'
    })
    return null
  }
}
