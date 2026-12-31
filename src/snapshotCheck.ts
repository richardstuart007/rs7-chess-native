//==============================================================================================
//  1) DESCRIPTION
//    snapshotCheck — the check of an attached snapshot file (SQLite), before the app uses it.
//
//    Exports:
//      checkSnapshotDb — checks the file attached under one alias: its texp_export row, then that
//                        its tables are exactly the tablet's own
//
//  2) NOTES
//    The versions are checked before anything else, for a clear message: exp_version, the file's
//    format, and PRAGMA user_version, the number of SCHEMA_STEPS it was made with. Then each of
//    SNAPSHOT_TABLES is compared with the same table in the database in use: every column in the
//    same order, with the same type, NOT NULL, default and key; and the same indexes. The file
//    becomes the app's database, so nothing may differ. What differs is written to the log; the user
//    sees one message. Never throws: a failed query (a broken file) is a failed check.
//    The alias comes from snapshotStore (letters only), so it can be written into the SQL; an alias
//    can't be a $n placeholder.
//    Copied from rs7-bridge-tracker-native's snapshotCheck.ts, which checks only that the columns it
//    reads are there.
//
//  3) CHANGE HISTORY
//    2027-01-01 — new: copied from rs7-bridge-tracker-native, comparing the whole tables
//                 (PLAN_games-analysis-app Z11)
//==============================================================================================

import { table_query } from 'rs7-shared-native/table_query'
import { write_logging } from 'rs7-shared-native/write_logging'

import { SCHEMA_STEPS, SNAPSHOT_DB_VERSION, SNAPSHOT_TABLES } from '@/constants'
import type { CheckResult } from '@/gameCheck'
import type { table_Export } from '@/types'

const CALLER = 'snapshotCheck'
const NOT_SNAPSHOT_ERROR = 'The downloaded file is not a rs7 Chess data file.'
const VERSION_ERROR = 'The data on the web is for a different version of rs7 Chess. The data you had is unchanged.'

//
//  The database in use, in SQLite's terms
//
const IN_USE = 'main'

//----------------------------------------------------------------------------------
//  checkSnapshotDb — checks the snapshot file attached under one alias
//  Params:  alias — the name it is attached under
//  Returns: its texp_export row, or a readable error
//----------------------------------------------------------------------------------
export async function checkSnapshotDb(alias: string): Promise<CheckResult<table_Export>> {
  const exported = await readExportRow(alias)
  if (!exported.ok) return exported
  const versionRows = await readRows('texp_export', `PRAGMA ${alias}.user_version`)
  const schemaSteps = versionRows?.[0]?.user_version
  if (schemaSteps !== SCHEMA_STEPS.length) {
    const result = refused(`made with ${schemaSteps} schema steps, the app has ${SCHEMA_STEPS.length}`, VERSION_ERROR)
    return result
  }
  for (const table of SNAPSHOT_TABLES) {
    const held = await tableDefinition(IN_USE, table)
    const downloaded = await tableDefinition(alias, table)
    if (held === null || downloaded === null || held !== downloaded) {
      const result = refused(`${table} differs. Here: ${held}. In the file: ${downloaded}`, VERSION_ERROR)
      return result
    }
  }
  return exported
}

//----------------------------------------------------------------------------------
//  readExportRow — reads and checks the texp_export row; exp_version first, for a clear message
//  Params:  alias — the name the file is attached under
//  Returns: the row, or a readable error
//----------------------------------------------------------------------------------
async function readExportRow(alias: string): Promise<CheckResult<table_Export>> {
  const rows = await readRows(
    'texp_export',
    `SELECT exp_version, exp_exported_at, exp_results_to FROM ${alias}.texp_export LIMIT 1`
  )
  const row = rows?.[0] as table_Export | undefined
  if (row === undefined) {
    const result = refused('no texp_export row', NOT_SNAPSHOT_ERROR)
    return result
  }
  if (row.exp_version !== SNAPSHOT_DB_VERSION) {
    const result = refused(`exp_version ${row.exp_version}, the app reads ${SNAPSHOT_DB_VERSION}`, VERSION_ERROR)
    return result
  }
  if (Number.isNaN(Date.parse(row.exp_exported_at))) {
    const result = refused(`exp_exported_at is not a date: ${row.exp_exported_at}`, NOT_SNAPSHOT_ERROR)
    return result
  }
  const result: CheckResult<table_Export> = { ok: true, data: row }
  return result
}

//----------------------------------------------------------------------------------
//  tableDefinition — one table's columns and indexes as a text, to compare two databases
//  Params:  alias — the database the table is in
//           table — the table name
//  Returns: the text, or null when the table isn't there or can't be read
//----------------------------------------------------------------------------------
async function tableDefinition(alias: string, table: string): Promise<string | null> {
  const columns = await readRows(
    table,
    'SELECT name, type, "notnull", dflt_value, pk FROM pragma_table_info($1, $2) ORDER BY cid',
    [table, alias]
  )
  const indexColumns = await readRows(
    table,
    `SELECT list.name AS index_name, list."unique" AS is_unique, list.partial, info.name AS column_name, info."desc" AS is_desc
     FROM pragma_index_list($1, $2) list, pragma_index_xinfo(list.name, $2) info
     WHERE info.key = 1
     ORDER BY list.name, info.seqno`,
    [table, alias]
  )
  if (columns === null || columns.length === 0 || indexColumns === null) return null
  const definition = JSON.stringify([columns.map(row => Object.values(row)), indexColumns.map(row => Object.values(row))])
  return definition
}

//----------------------------------------------------------------------------------
//  refused — a failed check, with the reason written to the log
//  Params:  reason — what was found
//           error  — the message for the user
//  Returns: the error
//----------------------------------------------------------------------------------
function refused(reason: string, error: string): { ok: false; error: string } {
  write_logging({ lg_caller: CALLER, lg_functionname: 'checkSnapshotDb', lg_msg: 'Snapshot not used: ' + reason, lg_severity: 'E' })
  const result: { ok: false; error: string } = { ok: false, error }
  return result
}

//----------------------------------------------------------------------------------
//  readRows — one query of the check. table_query, because the other table functions know no
//  attached file; never from the cache
//  Params:  table  — the table it is about
//           query  — the SQL
//           params — its values
//  Returns: the rows, or null when it failed (logged by table_query)
//----------------------------------------------------------------------------------
async function readRows(table: string, query: string, params: string[] = []): Promise<any[] | null> {
  const fetched = await table_query({ caller: CALLER, table, query, params, noLog: true })
  const rows = fetched.ok ? fetched.data : null
  return rows
}
