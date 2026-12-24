//==============================================================================================
//  1) DESCRIPTION
//    moveReview — each move of a game with its analysis, built from the per-position results
//    (PLAN_game-review step 2 item 6 and step 6): the gev_* values rs7-chess stores per move, the
//    cp loss from the mover's side and the move's badge.
//
//    Exports:
//      PlyReview      — one move's review row
//      buildPlyReviews — every move's row from the game's moves and the results held
//      classifyMove   — a cp loss as a badge (rs7-chess classifyMove)
//      bestMoveSan    — a UCI best move in SAN for the position it was found in
//
//  2) NOTES
//    As rs7-chess's analyzeGame: for gev_ply n, gev_cp is the position after the move (result
//    n + 1, White's side) and gev_best_move the best move in the position before (result n).
//    cpChange is from the mover's side (White moves on even plies): positive is good for the
//    mover; cpLoss = max(0, −cpChange). gev_depth is the weaker of the two positions' depths.
//    A row's analysis fields are null until both positions have a result.
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review (PLAN_game-review)
//==============================================================================================

import { Chess } from 'chess.js'

import { STOCKFISH_BLUNDER_CP, STOCKFISH_INACCURACY_CP, STOCKFISH_MISTAKE_CP } from '@/constants'
import type { GamePly, MoveClassification, NativeResults } from '@/types'

export type PlyReview = {
  ply: GamePly
  gev_cp: number | null
  gev_best_move: string | null
  gev_best_move_san: string | null
  cp_before: number | null
  cp_loss: number | null
  classification: MoveClassification | null
  gev_depth: number | null
}

//----------------------------------------------------------------------------------
//  buildPlyReviews — every move's review row
//  Params:  plies         — the game's moves
//           positionFens  — index 0 = the start position, n = after gev_ply n − 1
//           nativeResults — the results held for the game
//  Returns: one PlyReview per move, in order
//----------------------------------------------------------------------------------
export function buildPlyReviews(plies: GamePly[], positionFens: string[], nativeResults: NativeResults): PlyReview[] {
  const plyReviews = plies.map(ply => plyReview(ply, positionFens, nativeResults))
  return plyReviews
}

//----------------------------------------------------------------------------------
//  plyReview — one move's review row
//  Params:  ply           — the move
//           positionFens  — the game's positions
//           nativeResults — the results held
//  Returns: the row (analysis fields null until both positions have a result)
//----------------------------------------------------------------------------------
function plyReview(ply: GamePly, positionFens: string[], nativeResults: NativeResults): PlyReview {
  const before = nativeResults[String(ply.gev_ply)]
  const after = nativeResults[String(ply.gev_ply + 1)]
  if (before === undefined || after === undefined) {
    const empty: PlyReview = {
      ply,
      gev_cp: null,
      gev_best_move: null,
      gev_best_move_san: null,
      cp_before: null,
      cp_loss: null,
      classification: null,
      gev_depth: null
    }
    return empty
  }
  const isWhiteMove = ply.gev_ply % 2 === 0
  //
  //  cpChange from the mover's own side: positive = good for the mover
  //
  const cpChange = isWhiteMove ? after.cp - before.cp : before.cp - after.cp
  const cp_loss = Math.max(0, -cpChange)
  const review: PlyReview = {
    ply,
    gev_cp: after.cp,
    gev_best_move: before.best_move,
    gev_best_move_san: bestMoveSan(positionFens[ply.gev_ply], before.best_move),
    cp_before: before.cp,
    cp_loss,
    classification: classifyMove(cp_loss),
    gev_depth: Math.min(before.depth, after.depth)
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
    console.error('Best move not shown: ' + (error as Error).message)
    return null
  }
}
