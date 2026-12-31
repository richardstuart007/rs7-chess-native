//==============================================================================================
//  1) DESCRIPTION
//    buildPositionTree_Player — records the positions of games not done yet, as rs7-chess's
//    src/lib/analysis/buildPositionTree_Player.ts: replays each game with chess.js, writes one
//    tgam_game_positions row per move (Phase A), then adds the positions to tpos_positions and
//    fills in their ids (Phase B, syncTposFromTgam_Player), then gam_cp_change where both positions
//    are already analysed (bulkUpdateCpLoss, a pipeline step of its own there).
//
//    Parameters:
//      opts.player — one player's games only (default: every player's)
//
//    Returns:
//      ok             — false when the database failed; the next call carries on
//      gamesProcessed — games read in this call
//      positions      — positions written (tgam_game_positions rows with gam_move_num > 0)
//      errors         — games whose moves could not be replayed
//
//  2) NOTES
//    Both sides' moves are recorded, from move MIN_ANALYSIS_MOVE_Player to MAX_ANALYSIS_MOVE_Player.
//    A position reached again in the same game gets its own row each time. A game that ends before
//    the first of those moves gets one '__too_short__' row, so it is not read again.
//
//    A game already recorded is skipped, one that isn't is added, newest first. Each game's rows are
//    written in one statement as soon as it is replayed, and Phase B looks for every row without its
//    ids, so an interrupted call leaves nothing half done that the next one doesn't finish.
//
//    Differences from rs7-chess: the moves come from gd_opening_moves, much quicker to read than
//    gd_pgn and the same moves (gd_pgn is read only for a game that didn't start from the normal
//    position);
//    a game that can't be replayed also gets the '__too_short__' row (there it is tried every run);
//    the thread is released after each game, so the app stays usable; no limit of games a call
//    (there 3,000, written 500 rows at a time); no pipeline log and
//    no treeBuilt count; and pos_reached is added to, never counted again from the games here (there
//    it is counted again). A synced database holds the web's count, which includes the web's games
//    from before DEFAULT_DATE_FROM_Player: counting again would lose those.
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, from rs7-chess (PLAN_games-analysis-app X2)
//    2026-12-31 — gd_positions_purged and the FEN header respected, gam_cp_change filled in, as
//                 rs7-chess (PLAN_games-analysis-app Z2)
//    2027-01-01 — pos_reached is added to, not counted again (PLAN_games-analysis-app Z16)
//==============================================================================================

import { Chess } from 'chess.js'
import { table_query } from 'rs7-shared-native/table_query'
import { write_logging } from 'rs7-shared-native/write_logging'

import { bulkUpdateCpLoss } from '@/chessdb'
import {
  MAX_ANALYSIS_MOVE_Player,
  MIN_ANALYSIS_MOVE_Player,
  POS_REACHED_CHUNK_SIZE_Player
} from '@/constants'
import { truncateFen } from '@/fen'
import { parsePgnHeaders } from '@/parsePgn'

const TOO_SHORT_FEN = '__too_short__'

type GameRecord = {
  gdid: number
  opening_moves: string
  startFen: string | undefined
}

type PositionRecord = {
  gdid: number
  posFen: string
  movePlayed: string
  moveUci: string | null
  resultingFen: string | null
  moveNum: number
}

export async function buildPositionTree_Player(opts: { player?: string } = {}): Promise<{
  ok: boolean
  gamesProcessed: number
  positions: number
  errors: number
}> {
  const minHalfMove = (MIN_ANALYSIS_MOVE_Player - 1) * 2
  const maxHalfMove = MAX_ANALYSIS_MOVE_Player * 2
  const failed = { ok: false, gamesProcessed: 0, positions: 0, errors: 0 }

  const params: (string | number)[] = []
  const conditions = ['NOT EXISTS (SELECT 1 FROM tgam_game_positions WHERE gam_gdid = gd_gdid)', 'NOT gd_positions_purged']
  if (opts.player) conditions.push(`gd_player = $${params.push(opts.player.toLowerCase())}`)
  const whereClause = conditions.join(' AND ')

  const gamesRes = await table_query({
    caller: 'buildPositionTree_fetch',
    table: 'tgd_gamesdecon',
    query: `
      SELECT gd_gdid, gd_opening_moves,
        CASE WHEN instr(gd_pgn, '[SetUp "1"]') > 0 THEN gd_pgn END AS setup_pgn
      FROM tgd_gamesdecon
      WHERE ${whereClause}
      ORDER BY gd_end_time DESC
    `,
    params,
    noLog: true
  })
  if (!gamesRes.ok) return failed
  const games: GameRecord[] = gamesRes.data.map(({ gd_gdid, gd_opening_moves, setup_pgn }) => ({
    gdid: gd_gdid,
    opening_moves: gd_opening_moves ?? '',
    startFen: setup_pgn ? parsePgnHeaders(setup_pgn).fen || undefined : undefined
  }))

  //
  //  Phase A, game by game
  //
  let errors = 0
  let positions = 0
  for (const game of games) {
    let records: PositionRecord[]
    try {
      records = getPositionsFromGame_Player(game, minHalfMove, maxHalfMove)
    } catch (error) {
      write_logging({
        lg_caller: 'buildPositionTree_Player',
        lg_functionname: 'buildPositionTree_Player',
        lg_msg: `Positions of game ${game.gdid} not recorded: ` + (error as Error).message,
        lg_severity: 'W'
      })
      records = [tooShortRecord(game.gdid)]
      errors++
    }
    const isInserted = await insertGamePositions_Player(records)
    if (!isInserted) return failed
    positions += records.filter(record => record.moveNum > 0).length
    await releaseThread()
  }

  //
  //  Phase B runs even with no new games: it finishes an interrupted call
  //
  const synced = await syncTposFromTgam_Player()
  if (!synced.ok) return failed
  await bulkUpdateCpLoss()

  const built = { ok: true, gamesProcessed: games.length, positions, errors }
  return built
}

//----------------------------------------------------------------------------------
//  getPositionsFromGame_Player — one game's positions; chess.js only, no database
//  Params:  game        — the game, with its moves in SAN
//           minHalfMove — first half-move to record (0-indexed)
//           maxHalfMove — the half-move to stop before
//  Returns: the positions in move order; the '__too_short__' record when there are none. Throws
//           when a move can't be played
//----------------------------------------------------------------------------------
function getPositionsFromGame_Player(game: GameRecord, minHalfMove: number, maxHalfMove: number): PositionRecord[] {
  const sans = game.opening_moves.split(' ').filter(san => san !== '').slice(0, maxHalfMove)
  if (sans.length <= minHalfMove) return [tooShortRecord(game.gdid)]
  const replay = new Chess(game.startFen)
  const records: PositionRecord[] = []
  for (const [i, san] of sans.entries()) {
    if (i < minHalfMove) {
      replay.move(san)
      continue
    }
    const posFen = truncateFen(replay.fen())
    const move = replay.move(san)
    records.push({
      gdid: game.gdid,
      posFen,
      movePlayed: move.san,
      moveUci: move.lan,
      resultingFen: truncateFen(replay.fen()),
      moveNum: Math.ceil((i + 1) / 2)
    })
  }
  return records
}

//----------------------------------------------------------------------------------
//  tooShortRecord — the one row of a game with no positions to record: marks it as done
//  Params:  gdid — the game
//  Returns: the record (moveNum 0, which every search leaves out)
//----------------------------------------------------------------------------------
function tooShortRecord(gdid: number): PositionRecord {
  const record: PositionRecord = { gdid, posFen: TOO_SHORT_FEN, movePlayed: '', moveUci: null, resultingFen: null, moveNum: 0 }
  return record
}

//----------------------------------------------------------------------------------
//  releaseThread — lets taps and drawing through before going on
//----------------------------------------------------------------------------------
async function releaseThread(): Promise<void> {
  await new Promise<void>(resolve => {
    setTimeout(resolve, 0)
  })
}

//----------------------------------------------------------------------------------
//  insertGamePositions_Player — Phase A: writes one game's tgam_game_positions rows. The ids of the positions are
//  left empty for Phase B
//  Params:  records — the game's positions
//  Returns: false when the database failed
//----------------------------------------------------------------------------------
async function insertGamePositions_Player(records: PositionRecord[]): Promise<boolean> {
  const values = records
    .map((_, i) => {
      const b = i * 6
      const valueList = `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6})`
      return valueList
    })
    .join(', ')
  const params = records.flatMap(record => [
    record.gdid,
    record.posFen,
    record.movePlayed,
    record.moveUci,
    record.resultingFen,
    record.moveNum
  ])
  const inserted = await table_query({
    caller: 'insertGamePositions_Player',
    table: 'tgam_game_positions',
    query: `
      INSERT INTO tgam_game_positions
        (gam_gdid, gam_pos_fen, gam_move_played, gam_move_uci, gam_resulting_fen, gam_move_num)
      VALUES ${values}
    `,
    params,
    isupdate: true,
    noLog: true
  })
  return inserted.ok
}

//----------------------------------------------------------------------------------
//  syncTposFromTgam_Player — Phase B: a tpos_positions row for every position in rows without
//  their ids, the ids filled in, and the new games added to pos_reached. Safe to run at any time
//  Returns: ok — false when the database failed; positionsSynced — the positions touched
//----------------------------------------------------------------------------------
export async function syncTposFromTgam_Player(): Promise<{ ok: boolean; positionsSynced: number }> {
  const failed = { ok: false, positionsSynced: 0 }
  //
  //  pos_color is the FEN's second field. SQLite needs the WHERE before ON CONFLICT
  //
  const ensured = await table_query({
    caller: 'syncTposFromTgam_ensure',
    table: 'tpos_positions',
    query: `
      INSERT INTO tpos_positions (pos_fen, pos_color, pos_reached)
      SELECT fen, substr(fen, instr(fen, ' ') + 1, 1), 0
      FROM (
        SELECT gam_pos_fen AS fen FROM tgam_game_positions
        WHERE gam_pos_id IS NULL AND gam_pos_fen <> $1
        UNION
        SELECT gam_resulting_fen AS fen FROM tgam_game_positions
        WHERE gam_resulting_pos_id IS NULL AND gam_resulting_fen IS NOT NULL
      )
      WHERE true
      ON CONFLICT (pos_fen) DO NOTHING
    `,
    params: [TOO_SHORT_FEN],
    isupdate: true,
    noLog: true
  })
  if (!ensured.ok) return failed
  const beforeRes = await table_query({
    caller: 'syncTposFromTgam_backfillBefore',
    table: 'tgam_game_positions',
    query: `
      UPDATE tgam_game_positions
      SET gam_pos_id = pos_id
      FROM tpos_positions
      WHERE gam_pos_id IS NULL AND gam_pos_fen = pos_fen
      RETURNING gam_pos_id, gam_gdid, gam_move_num
    `,
    isupdate: true,
    noLog: true
  })
  if (!beforeRes.ok) return failed
  const resultingRes = await table_query({
    caller: 'syncTposFromTgam_backfillResulting',
    table: 'tgam_game_positions',
    query: `
      UPDATE tgam_game_positions
      SET gam_resulting_pos_id = pos_id
      FROM tpos_positions
      WHERE gam_resulting_pos_id IS NULL AND gam_resulting_fen = pos_fen
      RETURNING gam_resulting_pos_id
    `,
    isupdate: true,
    noLog: true
  })
  if (!resultingRes.ok) return failed
  const touchedPosIds = new Set<number>([
    ...beforeRes.data.map(row => Number(row.gam_pos_id)),
    ...resultingRes.data.map(row => Number(row.gam_resulting_pos_id))
  ])
  const isRecomputed = await addPosReached_Player(beforeRes.data)
  const synced = { ok: isRecomputed, positionsSynced: touchedPosIds.size }
  return synced
}

//----------------------------------------------------------------------------------
//  addPosReached_Player — adds newly recorded games to pos_reached (the games a position was in),
//  and lowers pos_move_num (the earliest move it was reached) where they reached it earlier. Only
//  the position before each move is counted: the one after it is the next row's
//  Params:  newRows — the tgam_game_positions rows that have just been given their gam_pos_id. A
//                     game's rows all get theirs in the same statement, so no game is added twice
//  Returns: false when the database failed
//----------------------------------------------------------------------------------
async function addPosReached_Player(
  newRows: { gam_pos_id: number; gam_gdid: number; gam_move_num: number }[]
): Promise<boolean> {
  const reachedByPosId = new Map<number, { gdids: Set<number>; moveNum: number }>()
  for (const { gam_pos_id, gam_gdid, gam_move_num } of newRows) {
    const reached = reachedByPosId.get(gam_pos_id)
    if (reached === undefined) {
      reachedByPosId.set(gam_pos_id, { gdids: new Set([gam_gdid]), moveNum: gam_move_num })
      continue
    }
    reached.gdids.add(gam_gdid)
    reached.moveNum = Math.min(reached.moveNum, gam_move_num)
  }
  const positions = [...reachedByPosId.entries()]
  for (let start = 0; start < positions.length; start += POS_REACHED_CHUNK_SIZE_Player) {
    const chunk = positions.slice(start, start + POS_REACHED_CHUNK_SIZE_Player)
    const values = chunk.map((_, i) => `($${i * 3 + 1}, $${i * 3 + 2}, $${i * 3 + 3})`).join(', ')
    const params = chunk.flatMap(([posId, { gdids, moveNum }]) => [posId, gdids.size, moveNum])
    const updated = await table_query({
      caller: 'addPosReached',
      table: 'tpos_positions',
      query: `
        WITH added (added_pos_id, added_reached, added_move_num) AS (VALUES ${values})
        UPDATE tpos_positions
        SET pos_reached = COALESCE(pos_reached, 0) + added_reached,
            pos_move_num = MIN(COALESCE(pos_move_num, added_move_num), added_move_num)
        FROM added
        WHERE pos_id = added_pos_id
      `,
      params,
      isupdate: true,
      noLog: true
    })
    if (!updated.ok) return false
  }
  return true
}
