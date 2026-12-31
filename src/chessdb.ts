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
//      bulkUpdateCpLoss           — fills in gam_cp_change where it is empty
//
//  2) NOTES
//    pose_cp is from White's side, as rs7-chess. As rs7-chess, positions before move
//    MIN_ANALYSIS_MOVE_Player are never saved (opening theory).
//
//    tpos_positions also holds every position of the games on the phone (moves 4 to 16), added by
//    buildPositionTree_Player.ts, which counts pos_reached and pos_move_num; most have no score.
//
//    As rs7-chess, a saved score also goes to gam_cp_change of the moves into and out of the
//    position, and to the tgev_game_evals row of every game that reached it.
//
//    Nothing here throws: a database failure is logged by the table functions, and the app
//    carries on as if the position weren't held.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new (PLAN_move-pieces-analyse-variations Part B)
//    2026-12-31 — a save also updates gam_cp_change and tgev_game_evals, as rs7-chess (replaces
//                 D4); bulkUpdateCpLoss (PLAN_games-analysis-app Z2)
//==============================================================================================

import { Chess } from 'chess.js'
import { table_fetch } from 'rs7-shared-native/table_fetch'
import { table_query } from 'rs7-shared-native/table_query'
import { table_write } from 'rs7-shared-native/table_write'
import { write_logging } from 'rs7-shared-native/write_logging'

import { MIN_ANALYSIS_MOVE_Player } from '@/constants'
import { truncateFen } from '@/fen'
import type { GamePly, MultiPvResult, PoseEvals } from '@/types'

//
//  gam_cp_change from the mover's side, for the rows whose two positions both have a score. The
//  scores' table is read twice, so its columns need the alias
//
const CP_CHANGE_UPDATE = `
  UPDATE tgam_game_positions
  SET gam_cp_change =
    CASE WHEN pos_color = 'w'
      THEN e_after.pose_cp  - e_before.pose_cp
      ELSE e_before.pose_cp - e_after.pose_cp
    END
  FROM tpos_positions,
       tpose_positions_eval e_before,
       tpose_positions_eval e_after
  WHERE gam_pos_id = pos_id
    AND e_before.pose_pos_id = gam_pos_id
    AND e_after.pose_pos_id = gam_resulting_pos_id
    AND e_before.pose_cp IS NOT NULL
    AND e_after.pose_cp IS NOT NULL
`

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
//  persistAnalysisLines — saves a finished Position Analysis, as rs7-chess: each line's resulting
//  position, and the analysed position itself (its score is its best line's)
//  Params:  fen   — the position analysed
//           lines — the engine lines, best first
//           depth — the depth reached
//           game  — the game it is a position of (gd_gdid), the ply that led to it and the game's
//                   moves, or null on a variation. The position's own row, and the row of the move
//                   the game went on with when a line has it, are then saved too
//  Returns: updated — the positions saved; total — the positions tried
//----------------------------------------------------------------------------------
export async function persistAnalysisLines(
  fen: string,
  lines: MultiPvResult[],
  depth: number,
  game: { gdid: number; ply: number; plies: GamePly[] } | null
): Promise<{ updated: number; total: number }> {
  const ownPly = game?.plies[game.ply]
  const playedPly = game?.plies[game.ply + 1]
  let updated = 0
  for (const line of lines) {
    const resultingFen = fenAfterMove(fen, line.bestMoveUci)
    if (resultingFen === null) continue
    const isPlayedLine = playedPly !== undefined && line.bestMoveSan === playedPly.gev_san
    const isLineSaved = await upgradePositionEvaluation({
      fen: resultingFen,
      pose_cp: line.cp,
      pose_best_move: line.lineUci[1] ?? null,
      pose_depth: depth,
      gameContext: game !== null && isPlayedLine ? { gdid: game.gdid, ply: playedPly.gev_ply, san: playedPly.gev_san } : undefined
    })
    if (isLineSaved) updated++
  }
  const topLine = lines.find(line => line.rank === 1)
  if (topLine !== undefined) {
    const isOwnSaved = await upgradePositionEvaluation({
      fen,
      pose_cp: topLine.cp,
      pose_best_move: topLine.bestMoveUci || null,
      pose_depth: depth,
      force: true,
      gameContext: game !== null && ownPly !== undefined ? { gdid: game.gdid, ply: ownPly.gev_ply, san: ownPly.gev_san } : undefined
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
//           gameContext    — the game (gd_gdid), ply and move that led to the position, when it is
//                            a game's own move: its tgev_game_evals row is added when missing
//  Returns: true when saved; false when not deeper, before MIN_ANALYSIS_MOVE_Player, or failed
//----------------------------------------------------------------------------------
export async function upgradePositionEvaluation({
  fen,
  pose_cp,
  pose_best_move,
  pose_depth,
  force = false,
  gameContext
}: {
  fen: string
  pose_cp: number
  pose_best_move: string | null
  pose_depth: number
  force?: boolean
  gameContext?: { gdid: number; ply: number; san: string }
}): Promise<boolean> {
  const moveNumber = Number(fen.split(' ')[5])
  if (Number.isFinite(moveNumber) && moveNumber < MIN_ANALYSIS_MOVE_Player) return false
  const pos_fen = truncateFen(fen)
  const pos_id = await getOrCreatePosition(pos_fen)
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
  if (!isSaved) return false
  await table_query({
    caller: 'upgradePositionEvaluation_recompute_cp_change',
    table: 'tgam_game_positions',
    query: `${CP_CHANGE_UPDATE} AND (gam_pos_id = $1 OR gam_resulting_pos_id = $1)`,
    params: [pos_id],
    isupdate: true
  })
  if (gameContext) await upsertGevFromPosition(gameContext, pos_fen, pose_cp, pose_depth, force)
  await cascadeToGev(pos_fen, pose_cp, pose_depth, force)
  return true
}

//----------------------------------------------------------------------------------
//  upsertGevFromPosition — a position's score as the tgev_game_evals row of the move that led to
//  it (rs7-chess upgradePositionEvaluation_gev_upsert): the row's best move is left as it is
//  Params:  gameContext — the game, ply and move
//           pos_fen     — the 4-field FEN
//           cp, depth   — the score
//           force       — true: whatever depth the row has; false: only when deeper
//----------------------------------------------------------------------------------
async function upsertGevFromPosition(
  { gdid, ply, san }: { gdid: number; ply: number; san: string },
  pos_fen: string,
  cp: number,
  depth: number,
  force: boolean
): Promise<void> {
  const depthGuard = force ? '' : 'WHERE tgev_game_evals.gev_depth < EXCLUDED.gev_depth'
  const previousCp = 'COALESCE((SELECT gev_cp FROM tgev_game_evals WHERE gev_gdid = $1 AND gev_ply = $2 - 1), 0)'
  await table_query({
    caller: 'upgradePositionEvaluation_gev_upsert',
    table: 'tgev_game_evals',
    query: `
      INSERT INTO tgev_game_evals (gev_gdid, gev_ply, gev_san, gev_fen_after, gev_cp, gev_depth, gev_cp_change)
      VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $2 % 2 = 0 THEN $5 - ${previousCp} ELSE ${previousCp} - $5 END)
      ON CONFLICT (gev_gdid, gev_ply) DO UPDATE
        SET gev_cp = EXCLUDED.gev_cp, gev_depth = EXCLUDED.gev_depth, gev_cp_change = EXCLUDED.gev_cp_change
        ${depthGuard}
    `,
    params: [gdid, ply, san, pos_fen, cp, depth],
    isupdate: true
  })
}

//----------------------------------------------------------------------------------
//  cascadeToGev — a position's score into every game's row that reached it (rs7-chess
//  upgradePositionEvaluation_cascade_tgev)
//  Params:  pos_fen   — the 4-field FEN
//           cp, depth — the score
//           force     — true: whatever depth a row has; false: only shallower rows
//----------------------------------------------------------------------------------
async function cascadeToGev(pos_fen: string, cp: number, depth: number, force: boolean): Promise<void> {
  const depthGuard = force ? '' : 'AND gev_depth < $2'
  const previousCp = 'COALESCE((SELECT prev.gev_cp FROM tgev_game_evals prev WHERE prev.gev_gdid = t.gev_gdid AND prev.gev_ply = t.gev_ply - 1), 0)'
  await table_query({
    caller: 'upgradePositionEvaluation_cascade_tgev',
    table: 'tgev_game_evals',
    query: `
      UPDATE tgev_game_evals AS t
      SET gev_cp = $1,
          gev_depth = $2,
          gev_cp_change = CASE WHEN gev_ply % 2 = 0 THEN $1 - ${previousCp} ELSE ${previousCp} - $1 END
      WHERE gev_fen_after = $3 ${depthGuard}
    `,
    params: [cp, depth, pos_fen],
    isupdate: true
  })
}

//----------------------------------------------------------------------------------
//  bulkUpdateCpLoss — fills in gam_cp_change for every row still without one whose two positions
//  both have a score
//----------------------------------------------------------------------------------
export async function bulkUpdateCpLoss(): Promise<void> {
  await table_query({
    caller: 'bulkUpdateCpLoss',
    table: 'tgam_game_positions',
    query: `${CP_CHANGE_UPDATE} AND gam_cp_change IS NULL`,
    isupdate: true,
    noLog: true
  })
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
