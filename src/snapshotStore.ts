//==============================================================================================
//  1) DESCRIPTION
//    saveDownloadedSnapshot — makes the tablet's database a fresh copy of rs7-chess's (prod),
//    keeping what only the tablet has. Steps: rs7-chess's snapshot is downloaded next to the
//    database in use (snapshotRemote) and checked (snapshotCheck); the tablet's own rows are added to
//    it (carryOverTabletRows); the app is told to use it from now on. The caller then restarts the
//    app.
//
//    Parameters:
//      onProgress — called with a text for the user before each step
//
//    Returns:
//      ok, or a readable error: the database in use is then as it was
//
//  2) NOTES
//    There are two database files, DATABASE_NAME and DATABASE_NAME_ALTERNATE. A sync always writes
//    the one not in use, so nothing in the one in use is changed or deleted, and the copy before
//    the last sync stays on the tablet until the next one.
//
//    One way only: nothing goes to the web. A row that has left the web is gone here too, unless it
//    is the tablet's own:
//      a game — its gd_gdid is above WEB_GDID_MAX (chess.com's number, see deconstructGames_Player)
//               and the web doesn't have the game (gd_chesscom_uuid). Its tgam_game_positions
//               rows are not copied: buildPositionTree_Player makes them again at the next start
//      a position's score — the web has none, or a shallower one. pos_id differs between the two, so
//               positions are matched by pos_fen
//      a move's analysis — the web has none for that game and move, or a shallower one
//    A score of a position that has since left the web can't be told from the tablet's own, so it
//    is kept.
//
//    A file that fails a step is deleted. Named as rs7-bridge-tracker-native's, which only reads its
//    snapshot, so keeps it apart from the app's own database.
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, as syncDatabase (PLAN_games-analysis-app Z4)
//    2027-01-01 — the snapshot comes from R2, not from a program on the PC, and is checked before it
//                 is used; the time kept is the export's (PLAN_games-analysis-app Z10 to Z12)
//==============================================================================================

import { Directory, File, Paths } from 'expo-file-system'
import { db_attach } from 'rs7-shared-native/db_attach'
import { db_detach } from 'rs7-shared-native/db_detach'
import { table_query } from 'rs7-shared-native/table_query'

import { DATABASE_NAME, DATABASE_NAME_ALTERNATE, POS_REACHED_CHUNK_SIZE_Player, WEB_GDID_MAX } from '@/constants'
import type { CheckResult } from '@/gameCheck'
import { readDatabaseName, writeSyncedDatabase } from '@/gameStore'
import { checkSnapshotDb } from '@/snapshotCheck'
import { downloadSnapshotDb } from '@/snapshotRemote'

const CALLER = 'snapshotStore'
const NOT_SAVED_ERROR = 'The synced data could not be saved on this tablet. The data you had is unchanged.'

//
//  The folder expo-sqlite keeps databases in, and the files SQLite may keep beside one
//
const DATABASE_FOLDER = 'SQLite'
const DATABASE_FILE_SUFFIXES = ['', '-wal', '-shm', '-journal']

//
//  The name the downloaded file is attached under; the database in use is SQLite's "main"
//
const WEB = 'web'

export async function saveDownloadedSnapshot(onProgress: (text: string) => void): Promise<CheckResult<null>> {
  const usedName = await readDatabaseName()
  const newName = usedName === DATABASE_NAME ? DATABASE_NAME_ALTERNATE : DATABASE_NAME
  onProgress('Downloading the games…')
  const file = await emptyPlaceFor(newName)
  if (file === null) return notSaved()
  const result = await fillAndSwitch(file, newName, onProgress)
  if (!result.ok) await emptyPlaceFor(newName)
  return result
}

//----------------------------------------------------------------------------------
//  fillAndSwitch — downloads the snapshot, checks it, adds the tablet's own rows and makes it the
//  database to use
//  Params:  file       — where to put it
//           newName    — that file's name
//           onProgress — called with a text for the user before each step
//  Returns: ok, or a readable error
//----------------------------------------------------------------------------------
async function fillAndSwitch(file: File, newName: string, onProgress: (text: string) => void): Promise<CheckResult<null>> {
  const downloaded = await downloadSnapshotDb(file, onProgress)
  if (!downloaded.ok) return downloaded

  onProgress('Checking the download…')
  const attached = await db_attach({ path: file.uri, alias: WEB, caller: CALLER })
  if (!attached.ok) return notSaved()
  const checked = await checkSnapshotDb(WEB)
  if (!checked.ok) return checked

  onProgress("Adding this tablet's own games and analysis…")
  const months = await carryOverTabletRows()
  const detached = await db_detach({ alias: WEB, caller: CALLER })
  if (months === null || !detached.ok) return notSaved()

  const isWritten = await writeSyncedDatabase(newName, { at: Date.parse(checked.data.exp_exported_at), months })
  if (!isWritten) return notSaved()
  const result: CheckResult<null> = { ok: true, data: null }
  return result
}

//----------------------------------------------------------------------------------
//  notSaved — the error for a sync that failed on the tablet (the reason is in the log)
//  Returns: the error
//----------------------------------------------------------------------------------
function notSaved(): CheckResult<null> {
  const result: CheckResult<null> = { ok: false, error: NOT_SAVED_ERROR }
  return result
}

//----------------------------------------------------------------------------------
//  emptyPlaceFor — removes the database file not in use, so a new one can take its place
//  Params:  databaseName — the file's name
//  Returns: where to put the new one, or null when the old one couldn't be removed
//----------------------------------------------------------------------------------
async function emptyPlaceFor(databaseName: string): Promise<File | null> {
  //
  //  A sync that failed part-way may have left it attached
  //
  const detached = await db_detach({ alias: WEB, caller: CALLER })
  if (!detached.ok) return null
  try {
    const folder = new Directory(Paths.document, DATABASE_FOLDER)
    for (const suffix of DATABASE_FILE_SUFFIXES) {
      const oldFile = new File(folder, databaseName + suffix)
      if (oldFile.exists) oldFile.delete()
    }
    const file = new File(folder, databaseName)
    return file
  } catch {
    return null
  }
}

//----------------------------------------------------------------------------------
//  carryOverTabletRows — adds the tablet's own rows to the downloaded file, and the record of the
//  schema steps, so the app opens it as a database that is up to date
//  Returns: each player's month ('YYYY-MM') of the newest game on the web, or null when a step
//           failed or the file has no games
//----------------------------------------------------------------------------------
async function carryOverTabletRows(): Promise<Record<string, string> | null> {
  //
  //  Read before the tablet's own games are added
  //
  const monthRows = await runSync(
    'months',
    'tgd_gamesdecon',
    `SELECT gd_player, strftime('%Y-%m', MAX(gd_end_time), 'unixepoch') AS month FROM ${WEB}.tgd_gamesdecon GROUP BY gd_player`
  )
  if (monthRows === null || monthRows.length === 0) return null

  if (!(await carryOverGames())) return null
  if (!(await carryOverPositionEvals())) return null
  if (!(await carryOverGameEvals())) return null
  if (!(await copySchemaSteps())) return null

  const months: Record<string, string> = Object.fromEntries(monthRows.map(({ gd_player, month }) => [gd_player, month]))
  return months
}

//----------------------------------------------------------------------------------
//  carryOverGames — the tablet's own games, with chess.com's number as gd_gdid
//  Returns: false when the database failed
//----------------------------------------------------------------------------------
async function carryOverGames(): Promise<boolean> {
  const added = await runSync(
    'games',
    'tgd_gamesdecon',
    `INSERT INTO ${WEB}.tgd_gamesdecon
     SELECT * FROM main.tgd_gamesdecon
     WHERE gd_gdid > $1
       AND NOT EXISTS (SELECT 1 FROM ${WEB}.tgd_gamesdecon copied WHERE copied.gd_chesscom_uuid = main.tgd_gamesdecon.gd_chesscom_uuid)`,
    [WEB_GDID_MAX]
  )
  const isDone = added !== null
  return isDone
}

//----------------------------------------------------------------------------------
//  carryOverPositionEvals — the positions analysed only here, or deeper here than on the web; then
//  gam_cp_change of the moves into and out of them
//  Returns: false when the database failed
//----------------------------------------------------------------------------------
async function carryOverPositionEvals(): Promise<boolean> {
  const added = await runSync(
    'positions',
    'tpos_positions',
    `INSERT INTO ${WEB}.tpos_positions (pos_fen, pos_color)
     SELECT pos_fen, pos_color
     FROM main.tpos_positions JOIN main.tpose_positions_eval ON pose_pos_id = pos_id
     WHERE pose_cp IS NOT NULL
     ON CONFLICT (pos_fen) DO NOTHING`
  )
  if (added === null) return false
  const deeper = await runSync(
    'positionEvals',
    'tpose_positions_eval',
    `INSERT INTO ${WEB}.tpose_positions_eval AS held (pose_pos_id, pose_cp, pose_depth, pose_best_move)
     SELECT copied.pos_id, pose_cp, pose_depth, pose_best_move
     FROM main.tpose_positions_eval
     JOIN main.tpos_positions own ON own.pos_id = pose_pos_id
     JOIN ${WEB}.tpos_positions copied ON copied.pos_fen = own.pos_fen
     WHERE pose_cp IS NOT NULL
     ON CONFLICT (pose_pos_id) DO UPDATE
       SET pose_cp = EXCLUDED.pose_cp, pose_depth = EXCLUDED.pose_depth, pose_best_move = EXCLUDED.pose_best_move
       WHERE COALESCE(held.pose_depth, 0) < EXCLUDED.pose_depth
     RETURNING pose_pos_id`
  )
  if (deeper === null) return false
  const posIds: number[] = deeper.map(({ pose_pos_id }) => pose_pos_id)
  for (let start = 0; start < posIds.length; start += POS_REACHED_CHUNK_SIZE_Player) {
    const chunk = posIds.slice(start, start + POS_REACHED_CHUNK_SIZE_Player)
    const placeholders = chunk.map((_, index) => `$${index + 1}`).join(', ')
    const updated = await runSync(
      'cpChange',
      'tgam_game_positions',
      `UPDATE ${WEB}.tgam_game_positions
       SET gam_cp_change = CASE WHEN pos_color = 'w' THEN e_after.pose_cp - e_before.pose_cp ELSE e_before.pose_cp - e_after.pose_cp END
       FROM ${WEB}.tpos_positions, ${WEB}.tpose_positions_eval e_before, ${WEB}.tpose_positions_eval e_after
       WHERE gam_pos_id = pos_id
         AND e_before.pose_pos_id = gam_pos_id
         AND e_after.pose_pos_id = gam_resulting_pos_id
         AND e_before.pose_cp IS NOT NULL
         AND e_after.pose_cp IS NOT NULL
         AND (gam_pos_id IN (${placeholders}) OR gam_resulting_pos_id IN (${placeholders}))`,
      chunk
    )
    if (updated === null) return false
  }
  return true
}

//----------------------------------------------------------------------------------
//  carryOverGameEvals — the moves analysed only here, or deeper here than on the web, under the
//  game's number in the new file; and the final evaluation of a game that has none there
//  Returns: false when the database failed
//----------------------------------------------------------------------------------
async function carryOverGameEvals(): Promise<boolean> {
  const added = await runSync(
    'gameEvals',
    'tgev_game_evals',
    `INSERT INTO ${WEB}.tgev_game_evals AS held
       (gev_gdid, gev_ply, gev_san, gev_fen_after, gev_cp, gev_best_move, gev_best_move_san, gev_best_line, gev_depth, gev_cp_change)
     SELECT copied.gd_gdid, gev_ply, gev_san, gev_fen_after, gev_cp, gev_best_move, gev_best_move_san, gev_best_line, gev_depth, gev_cp_change
     FROM main.tgev_game_evals
     JOIN main.tgd_gamesdecon own ON own.gd_gdid = gev_gdid
     JOIN ${WEB}.tgd_gamesdecon copied ON copied.gd_chesscom_uuid = own.gd_chesscom_uuid
     WHERE true
     ON CONFLICT (gev_gdid, gev_ply) DO UPDATE
       SET gev_san = EXCLUDED.gev_san, gev_fen_after = EXCLUDED.gev_fen_after, gev_cp = EXCLUDED.gev_cp,
           gev_best_move = EXCLUDED.gev_best_move, gev_best_move_san = EXCLUDED.gev_best_move_san,
           gev_best_line = EXCLUDED.gev_best_line, gev_depth = EXCLUDED.gev_depth, gev_cp_change = EXCLUDED.gev_cp_change
       WHERE COALESCE(held.gev_depth, 0) < EXCLUDED.gev_depth`
  )
  if (added === null) return false
  const updated = await runSync(
    'finalEval',
    'tgd_gamesdecon',
    `UPDATE ${WEB}.tgd_gamesdecon AS copied
     SET gd_final_eval = own.gd_final_eval
     FROM main.tgd_gamesdecon own
     WHERE own.gd_chesscom_uuid = copied.gd_chesscom_uuid AND copied.gd_final_eval IS NULL AND own.gd_final_eval IS NOT NULL`
  )
  const isDone = updated !== null
  return isDone
}

//----------------------------------------------------------------------------------
//  copySchemaSteps — rs7-shared-native's record of the app's schema steps, so that db_start doesn't
//  make the tables again. The table is made with its own definition; the package adds its other
//  tables itself
//  Returns: false when the database failed
//----------------------------------------------------------------------------------
async function copySchemaSteps(): Promise<boolean> {
  const definition = await runSync(
    'schemaStepsRead',
    'xsp_schemasteps',
    "SELECT sql FROM main.sqlite_master WHERE type = 'table' AND name = 'xsp_schemasteps'"
  )
  const createSql: string | undefined = definition?.[0]?.sql
  if (createSql === undefined) return false
  const created = await runSync(
    'schemaStepsCreate',
    'xsp_schemasteps',
    createSql.replace(/^CREATE TABLE\s+"?xsp_schemasteps"?/i, `CREATE TABLE ${WEB}.xsp_schemasteps`)
  )
  if (created === null) return false
  const copied = await runSync(
    'schemaStepsCopy',
    'xsp_schemasteps',
    `INSERT INTO ${WEB}.xsp_schemasteps (sp_owner, sp_step, sp_description, sp_datetime)
     SELECT sp_owner, sp_step, sp_description, sp_datetime FROM main.xsp_schemasteps WHERE sp_owner = 'app' ORDER BY sp_step`
  )
  const isDone = copied !== null
  return isDone
}

//----------------------------------------------------------------------------------
//  runSync — one statement of the sync. table_query, because the other table functions know no
//  attached file
//  Params:  step   — which one, for the log
//           table  — the table it is about
//           query  — the SQL
//           params — its values
//  Returns: the rows, or null when it failed (logged by table_query)
//----------------------------------------------------------------------------------
async function runSync(step: string, table: string, query: string, params: number[] = []): Promise<any[] | null> {
  const done = await table_query({ caller: `${CALLER}_${step}`, table, query, params, isupdate: true, noLog: true })
  const rows = done.ok ? done.data : null
  return rows
}
