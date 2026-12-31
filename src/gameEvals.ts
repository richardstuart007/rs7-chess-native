//==============================================================================================
//  1) DESCRIPTION
//    gameEvals — Game review's analysis, rs7-chess's tgev_game_evals: building a row from two
//    positions' engine results, and loading and saving a game's rows.
//
//    Exports:
//      buildGameEvalRow — one move's row, as rs7-chess analyzeGame builds its PlyEvaluation
//      loadGameEvals    — a game's rows
//      upsertGameEval_player — saves one row, when deeper than the one held
//      saveFinalEval    — the last position's score into gd_final_eval
//      uciLineToSans    — a UCI line as SAN (also Position Analysis's lines)
//      mergeGameEvalRows — the rows to show: each move's row or the FEN store, whichever is deeper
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
//    2026-12-26 — uciLineToSans exported; applyPositionAnalysis added (PLAN_analysis-board C4)
//    2026-12-30 — mergeGameEvalRows added; the cp change shared as cpChangeFrom
//                 (PLAN_move-pieces-analyse-variations B6)
//    2026-12-31 — the rows are in the database, not a file per game: upsertGameEval_player,
//                 saveFinalEval; applyPositionAnalysis replaced by chessdb.ts's gameContext
//                 (PLAN_games-analysis-app Z2)
//==============================================================================================

import { Chess } from 'chess.js'
import { table_fetch } from 'rs7-shared-native/table_fetch'
import { table_query } from 'rs7-shared-native/table_query'
import { write_logging } from 'rs7-shared-native/write_logging'

import { STOCKFISH_BESTLINE_LENGTH } from '@/constants'
import { truncateFen } from '@/fen'
import { bestMoveSan } from '@/moveReview'
import type { GamePly, NativePositionResult, PoseEvals, table_GameEvals } from '@/types'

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
//  loadGameEvals — a game's tgev_game_evals rows
//  Params:  gdid — the game (gd_gdid)
//  Returns: the rows by gev_ply ([] when none are held or the database failed)
//----------------------------------------------------------------------------------
export async function loadGameEvals(gdid: number): Promise<table_GameEvals[]> {
  const fetched = await table_fetch({
    caller: 'loadGameEvals',
    table: 'tgev_game_evals',
    whereColumnValuePairs: [{ column: 'gev_gdid', value: gdid }],
    orderBy: 'gev_ply'
  })
  const rows: table_GameEvals[] = fetched.data.map(({ gev_best_line, ...row }) => ({
    ...row,
    gev_best_line: gev_best_line === null ? null : JSON.parse(gev_best_line)
  }))
  return rows
}

//----------------------------------------------------------------------------------
//  upsertGameEval_player — saves one move's row as soon as it is analysed, so an interrupted run
//  keeps what it has done. A row already held deeper is kept (rs7-chess)
//  Params:  gdid — the game (gd_gdid)
//           row  — the row
//----------------------------------------------------------------------------------
export async function upsertGameEval_player(gdid: number, row: table_GameEvals): Promise<void> {
  const gev_best_line = row.gev_best_line ? JSON.stringify(row.gev_best_line) : null
  //
  //  table_upsert has no condition on the update, so the depth rule needs table_query
  //
  await table_query({
    caller: 'upsertGameEval_player',
    table: 'tgev_game_evals',
    query: `
      INSERT INTO tgev_game_evals
        (gev_gdid, gev_ply, gev_san, gev_fen_after, gev_cp, gev_cp_change, gev_best_move, gev_best_move_san, gev_best_line, gev_depth)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (gev_gdid, gev_ply) DO UPDATE
        SET gev_san = EXCLUDED.gev_san, gev_fen_after = EXCLUDED.gev_fen_after, gev_cp = EXCLUDED.gev_cp,
            gev_cp_change = EXCLUDED.gev_cp_change, gev_best_move = EXCLUDED.gev_best_move,
            gev_best_move_san = EXCLUDED.gev_best_move_san, gev_best_line = EXCLUDED.gev_best_line,
            gev_depth = EXCLUDED.gev_depth
        WHERE tgev_game_evals.gev_depth < EXCLUDED.gev_depth
    `,
    params: [
      gdid,
      row.gev_ply,
      row.gev_san,
      truncateFen(row.gev_fen_after),
      row.gev_cp,
      row.gev_cp_change ?? null,
      row.gev_best_move,
      row.gev_best_move_san,
      gev_best_line,
      row.gev_depth
    ],
    isupdate: true
  })
}

//----------------------------------------------------------------------------------
//  saveFinalEval — the score of a game's last position into gd_final_eval, when it has none yet
//  (rs7-chess's evaluateGameEndings never replaces one either)
//  Params:  gdid — the game (gd_gdid)
//           cp   — the score, from White's side
//----------------------------------------------------------------------------------
export async function saveFinalEval(gdid: number, cp: number): Promise<void> {
  await table_query({
    caller: 'saveFinalEval',
    table: 'tgd_gamesdecon',
    query: 'UPDATE tgd_gamesdecon SET gd_final_eval = $1 WHERE gd_gdid = $2 AND gd_final_eval IS NULL',
    params: [cp, gdid],
    isupdate: true
  })
}

//----------------------------------------------------------------------------------
//  mergeGameEvalRows — the rows to show (B6, D4): a move whose position is held deeper in the FEN
//  store than in its own row takes the store's score and depth. gev_cp_change is worked out from
//  the scores shown, as rs7-chess, so it is right when another game's analysis changed one of
//  them. For display only, never saved
//  Params:  rows      — the game's rows
//           plies     — the game's moves
//           poseEvals — the FEN store's scores
//  Returns: the rows, by gev_ply
//----------------------------------------------------------------------------------
export function mergeGameEvalRows(rows: table_GameEvals[], plies: GamePly[], poseEvals: PoseEvals): table_GameEvals[] {
  const rowsByPly = new Map(rows.map(row => [row.gev_ply, row]))
  const mergedRows: table_GameEvals[] = []
  let previousCp: number | null = null
  for (const { gev_ply, gev_san, gev_fen_after } of plies) {
    const row = rowsByPly.get(gev_ply)
    const poseEval = poseEvals[truncateFen(gev_fen_after)]
    const isPoseDeeper = poseEval !== undefined && poseEval.pose_depth > (row?.gev_depth ?? 0)
    const emptyRow = { gev_ply, gev_san, gev_fen_after, gev_best_move: null, gev_best_move_san: null }
    const gev_cp = isPoseDeeper ? poseEval.pose_cp : (row?.gev_cp ?? null)
    if (isPoseDeeper || row !== undefined) {
      const gev_depth = isPoseDeeper ? poseEval.pose_depth : (row?.gev_depth ?? null)
      const gev_cp_change = cpChangeFrom(gev_ply, previousCp, gev_cp) ?? row?.gev_cp_change ?? null
      mergedRows.push({ ...(row ?? emptyRow), gev_cp, gev_depth, gev_cp_change })
    }
    previousCp = gev_cp
  }
  return mergedRows
}

//----------------------------------------------------------------------------------
//  cpChangeFrom — a move's gev_cp_change, from the mover's own side (rs7-chess)
//  Params:  gev_ply    — the move (White moves on even plies)
//           previousCp — the score before it, or null
//           gev_cp     — the score after it, or null
//  Returns: the change, or null when either score isn't known
//----------------------------------------------------------------------------------
function cpChangeFrom(gev_ply: number, previousCp: number | null, gev_cp: number | null): number | null {
  if (previousCp === null || gev_cp === null) return null
  const isWhiteMove = gev_ply % 2 === 0
  const gev_cp_change = isWhiteMove ? gev_cp - previousCp : previousCp - gev_cp
  return gev_cp_change
}

//----------------------------------------------------------------------------------
//  uciLineToSans — a line of UCI moves as SAN, played from a position (rs7-chess uciLineToSans)
//  Params:  fen      — the position the line starts from
//           uciMoves — the moves (e.g. ['e2e4', 'e7e5'])
//  Returns: the moves in SAN, stopping at the first that can't be played
//----------------------------------------------------------------------------------
export function uciLineToSans(fen: string, uciMoves: string[]): string[] {
  const sans: string[] = []
  try {
    const chess = new Chess(fen)
    for (const uciMove of uciMoves) {
      const move = chess.move({ from: uciMove.slice(0, 2), to: uciMove.slice(2, 4), promotion: uciMove.slice(4) || undefined })
      sans.push(move.san)
    }
  } catch (error) {
    write_logging({
      lg_caller: 'gameEvals',
      lg_functionname: 'uciLineToSans',
      lg_msg: 'Best line not read: ' + (error as Error).message,
      lg_severity: 'W'
    })
  }
  return sans
}
