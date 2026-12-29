//==============================================================================================
//  1) DESCRIPTION
//    chessdb — the FEN store: every analysed position's score, kept once per position in the
//    phone's database, whichever game or variation reached it. rs7-chess's tables tpos_positions
//    and tpose_positions_eval, and its functions from src/lib/analysis/chessdb_shared.ts
//    (PLAN_move-pieces-analyse-variations Part B).
//
//    Exports:
//      getPositionEvaluationsBulk — the scores held for a list of positions
//      upgradePositionEvaluation  — saves a position's score, when deeper than the one held
//      persistAnalysisLines       — saves a Position Analysis: the position and each line's
//
//  2) NOTES
//    pose_cp is from White's side, as rs7-chess. As rs7-chess, positions before move
//    MIN_ANALYSIS_MOVE_Player are never saved (opening theory).
//
//    Differences from rs7-chess: a save doesn't change other games' tgev rows (D4), and there is
//    no tgam_game_positions here. pos_reached stays 0 and pos_move_num empty: nothing on the
//    phone counts them.
//
//    Nothing here throws: a database failure is logged by the table functions, and the app
//    carries on as if the position weren't held.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new (PLAN_move-pieces-analyse-variations Part B)
//==============================================================================================

import { Chess } from 'chess.js'
import { table_fetch } from 'rs7-shared-native/table_fetch'
import { table_query } from 'rs7-shared-native/table_query'
import { table_write } from 'rs7-shared-native/table_write'
import { write_logging } from 'rs7-shared-native/write_logging'

import { MIN_ANALYSIS_MOVE_Player } from '@/constants'
import { truncateFen } from '@/fen'
import type { MultiPvResult, PoseEvals } from '@/types'

//----------------------------------------------------------------------------------
//  getPositionEvaluationsBulk — the scores held for a list of positions
//  Params:  fens — the positions (cut to 4 fields here)
//  Returns: 4-field FEN → its score; positions not held are absent
//----------------------------------------------------------------------------------
export async function getPositionEvaluationsBulk(fens: string[]): Promise<PoseEvals> {
  const poseEvals: PoseEvals = {}
  const pos_fens = [...new Set(fens.map(truncateFen))]
  if (pos_fens.length === 0) return poseEvals
  const placeholders = pos_fens.map((_, index) => `$${index + 1}`).join(', ')
  const fetched = await table_query({
    caller: 'getPositionEvaluationsBulk',
    table: 'tpose_positions_eval',
    query: `
      SELECT pos_fen, pose_cp, pose_best_move, pose_depth
      FROM tpos_positions
      JOIN tpose_positions_eval ON pose_pos_id = pos_id
      WHERE pos_fen IN (${placeholders}) AND pose_cp IS NOT NULL AND pose_depth IS NOT NULL
    `,
    params: pos_fens
  })
  for (const { pos_fen, pose_cp, pose_best_move, pose_depth } of fetched.data) {
    poseEvals[pos_fen] = { pose_cp, pose_best_move, pose_depth }
  }
  return poseEvals
}

//----------------------------------------------------------------------------------
//  persistAnalysisLines — saves a finished Position Analysis: each line's resulting position,
//  and the analysed position itself (its score is its best line's)
//  Params:  fen   — the position analysed
//           lines — the engine lines, best first
//           depth — the depth reached
//  Returns: updated — the positions saved; total — the positions tried
//----------------------------------------------------------------------------------
export async function persistAnalysisLines(fen: string, lines: MultiPvResult[], depth: number): Promise<{ updated: number; total: number }> {
  let updated = 0
  for (const line of lines) {
    const resultingFen = fenAfterMove(fen, line.bestMoveUci)
    if (resultingFen === null) continue
    const isLineSaved = await upgradePositionEvaluation({ fen: resultingFen, pose_cp: line.cp, pose_best_move: line.lineUci[1] ?? null, pose_depth: depth })
    if (isLineSaved) updated++
  }
  const topLine = lines.find(line => line.rank === 1)
  if (topLine !== undefined) {
    const isOwnSaved = await upgradePositionEvaluation({
      fen,
      pose_cp: topLine.cp,
      pose_best_move: topLine.bestMoveUci || null,
      pose_depth: depth,
      force: true
    })
    if (isOwnSaved) updated++
  }
  const saved = { updated, total: lines.length + 1 }
  return saved
}

//----------------------------------------------------------------------------------
//  fenAfterMove — the position after a UCI move
//  Params:  fen — the position it is played from
//           uci — the move, e.g. 'e7e8q'
//  Returns: the FEN, or null when the move can't be played
//----------------------------------------------------------------------------------
function fenAfterMove(fen: string, uci: string): string | null {
  try {
    const chess = new Chess(fen)
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined })
    const resultingFen = chess.fen()
    return resultingFen
  } catch (error) {
    write_logging({
      lg_caller: 'chessdb',
      lg_functionname: 'fenAfterMove',
      lg_msg: 'Engine line not saved: ' + (error as Error).message,
      lg_severity: 'W'
    })
    return null
  }
}

//----------------------------------------------------------------------------------
//  upgradePositionEvaluation — saves one position's score, adding the position when it is new
//  Params:  fen            — the position (6 fields: its move number decides the opening rule)
//           pose_cp        — the score, from White's side
//           pose_best_move — the best move (UCI), or null
//           pose_depth     — the depth searched
//           force          — true: replaces the score held whatever its depth (as rs7-chess, for
//                            the position the user has just analysed); default false: only when
//                            deeper
//  Returns: true when saved; false when not deeper, before MIN_ANALYSIS_MOVE_Player, or failed
//----------------------------------------------------------------------------------
export async function upgradePositionEvaluation({
  fen,
  pose_cp,
  pose_best_move,
  pose_depth,
  force = false
}: {
  fen: string
  pose_cp: number
  pose_best_move: string | null
  pose_depth: number
  force?: boolean
}): Promise<boolean> {
  const moveNumber = Number(fen.split(' ')[5])
  if (Number.isFinite(moveNumber) && moveNumber < MIN_ANALYSIS_MOVE_Player) return false
  const pos_id = await getOrCreatePosition(truncateFen(fen))
  if (pos_id === null) return false
  //
  //  table_upsert has no condition on the update, so the depth rule needs table_query
  //
  const depthGuard = force ? '' : 'WHERE tpose_positions_eval.pose_depth < EXCLUDED.pose_depth'
  const saved = await table_query({
    caller: 'upgradePositionEvaluation',
    table: 'tpose_positions_eval',
    query: `
      INSERT INTO tpose_positions_eval (pose_pos_id, pose_cp, pose_best_move, pose_depth)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (pose_pos_id) DO UPDATE
        SET pose_cp = EXCLUDED.pose_cp, pose_best_move = EXCLUDED.pose_best_move, pose_depth = EXCLUDED.pose_depth
        ${depthGuard}
      RETURNING pose_pos_id
    `,
    params: [pos_id, pose_cp, pose_best_move, pose_depth],
    isupdate: true
  })
  const isSaved = saved.ok && saved.data.length > 0
  return isSaved
}

//----------------------------------------------------------------------------------
//  getOrCreatePosition — a position's pos_id, adding the position when it is new
//  Params:  pos_fen — the 4-field FEN
//  Returns: the pos_id, or null when the database failed
//----------------------------------------------------------------------------------
async function getOrCreatePosition(pos_fen: string): Promise<number | null> {
  const heldId = await fetchPositionId(pos_fen)
  if (heldId !== null) return heldId
  await table_write({
    caller: 'getOrCreatePosition',
    table: 'tpos_positions',
    columnValuePairs: [
      { column: 'pos_fen', value: pos_fen },
      { column: 'pos_color', value: pos_fen.split(' ')[1] ?? null }
    ],
    conflictColumn: 'pos_fen'
  })
  const createdId = await fetchPositionId(pos_fen)
  return createdId
}

//----------------------------------------------------------------------------------
//  fetchPositionId — a held position's pos_id
//  Params:  pos_fen — the 4-field FEN
//  Returns: the pos_id, or null when it isn't held
//----------------------------------------------------------------------------------
async function fetchPositionId(pos_fen: string): Promise<number | null> {
  const fetched = await table_fetch({
    caller: 'fetchPositionId',
    table: 'tpos_positions',
    whereColumnValuePairs: [{ column: 'pos_fen', value: pos_fen }],
    columns: ['pos_id']
  })
  const pos_id: number | null = fetched.data[0]?.pos_id ?? null
  return pos_id
}
