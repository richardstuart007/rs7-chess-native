//==============================================================================================
//  1) DESCRIPTION
//    analysisRun — analyses a game on the phone with native Stockfish, the same way rs7-chess's
//    analyzeGame did: N + 1 positions for N moves (the start position, then the position after
//    each move), one at a time.
//
//    Exports:
//      runGameAnalysis — Game review: from a first position on, kept as rs7-chess's
//                        tgev_game_evals rows (analysis/<game id>.json)
//      runAnalysis     — the engine compare: every position, kept per position
//                        (compare/<gd_gdid>.json)
//      START_FEN       — the standard start position, in gev_fen_after's 4-field form
//
//  2) NOTES
//    Each search uses runSearch with Hash ANALYSIS_HASH_MB and Threads ANALYSIS_THREADS. The
//    engine's score is from the side to move; it is turned to White's side using the FEN's side
//    to move, and a mate in n becomes ±(MATE_CP − n), as rs7-chess stores it. Work held at the
//    chosen depth or deeper is skipped (R8), so a stopped run carries on where it left off.
//
//    The phone has one engine: a run started while another is still on its last position waits
//    for it to end first (e.g. leaving one game and opening another straight away).
//
//  3) CHANGE HISTORY
//    2026-12-24 — new as runCompare's loop in compareRun.ts (PLAN_engine-compare)
//    2026-12-25 — moved here as runAnalysis, shared by Game review and compare; skips positions
//                 held at the chosen depth or deeper (was: any held); one run at a time
//                 (PLAN_game-review step 2)
//    2026-12-26 — runGameAnalysis added: Game review keeps tgev rows from a first position on;
//                 runAnalysis is the compare's only (PLAN_analysis-start-move T3)
//==============================================================================================

import { ANALYSIS_HASH_MB, ANALYSIS_THREADS, MATE_CP } from '@/constants'
import { openNativeEngine } from '@/engineNative'
import { buildGameEvalRow, loadGameEvals } from '@/gameEvals'
import { readNativeResults, saveGameEvals, saveNativeResult } from '@/resultStore'
import type { GamePly, NativePositionResult, NativeResults, ResultFolder, SearchReadout, table_GameEvals } from '@/types'
import { runSearch } from '@/uciSearch'

//
//  The standard starting position, in the same 4-field form as gev_fen_after (no move counters)
//
export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'

//
//  Stockfish's best move when the side to move has no legal move
//
const NO_MOVE = '(none)'

//
//  The run in progress (resolved when it ends), so the next run waits for the engine to be free
//
let previousRun: Promise<void> = Promise.resolve()

//----------------------------------------------------------------------------------
//  runGameAnalysis — Game review's run, kept as tgev_game_evals rows
//  Params:  id                 — the chess.com game number
//           plies              — the game's moves
//           positionFens       — index 0 = the start position, n = after gev_ply n − 1
//           firstPositionIndex — the first position searched (ANALYSIS_FROM_MOVE's)
//           depth              — the depth to search each position to
//           onRows             — called after each row is saved, with every row now held
//           onStatus           — progress text ('Position 12 of 61', 'Starting native engine')
//           shouldStop         — polled between positions; true ends the run there
//  Returns: 'done' when every row from the first position on is held at depth or deeper,
//           'stopped' when shouldStop ended it; rejects on an engine error (rows saved so far
//           are kept)
//----------------------------------------------------------------------------------
export async function runGameAnalysis({
  id,
  plies,
  positionFens,
  firstPositionIndex,
  depth,
  onRows,
  onStatus,
  shouldStop
}: {
  id: number
  plies: GamePly[]
  positionFens: string[]
  firstPositionIndex: number
  depth: number
  onRows: (rows: table_GameEvals[]) => void
  onStatus: (text: string) => void
  shouldStop: () => boolean
}): Promise<'done' | 'stopped'> {
  const ending = await oneRunAtATime(() =>
    analyseGameRows({ id, plies, positionFens, firstPositionIndex, depth, onRows, onStatus, shouldStop })
  )
  return ending
}

//----------------------------------------------------------------------------------
//  analyseGameRows — the Game review loop, as rs7-chess analyzeGame: search each position a row
//  still needs, and build a row as soon as both its positions are searched
//  Params:  as runGameAnalysis
//  Returns: 'done' or 'stopped'
//----------------------------------------------------------------------------------
async function analyseGameRows({
  id,
  plies,
  positionFens,
  firstPositionIndex,
  depth,
  onRows,
  onStatus,
  shouldStop
}: {
  id: number
  plies: GamePly[]
  positionFens: string[]
  firstPositionIndex: number
  depth: number
  onRows: (rows: table_GameEvals[]) => void
  onStatus: (text: string) => void
  shouldStop: () => boolean
}): Promise<'done' | 'stopped'> {
  const heldRows = await loadGameEvals(id, plies, positionFens)
  const rowsByPly = new Map(heldRows.map(row => [row.gev_ply, row]))
  //
  //  This run's own search results, by position index, with each position's main line
  //
  const stockResults: Record<number, { result: NativePositionResult; pv: string[] }> = {}
  const link = await openNativeEngine(onStatus)
  const setupCommands = [`setoption name Hash value ${ANALYSIS_HASH_MB}`, `setoption name Threads value ${ANALYSIS_THREADS}`]
  const lastPly = plies.length - 1
  const runCount = positionFens.length - firstPositionIndex

  //------------------------------------------------------------------------------
  //  isRowDone — a row held at the chosen depth or deeper (R8)
  //  Params:  gev_ply — the row
  //  Returns: true when it needs no new search
  //------------------------------------------------------------------------------
  function isRowDone(gev_ply: number): boolean {
    const row = rowsByPly.get(gev_ply)
    const isDone = row !== undefined && row.gev_depth !== null && row.gev_depth >= depth
    return isDone
  }

  for (let positionIndex = firstPositionIndex; positionIndex < positionFens.length; positionIndex++) {
    //
    //  A position belongs to the row of the move into it and the row of the move from it
    //
    const neededPlies = [positionIndex - 1, positionIndex].filter(gev_ply => gev_ply >= 0 && gev_ply <= lastPly)
    const needsSearch = neededPlies.some(gev_ply => !isRowDone(gev_ply))
    if (!needsSearch) continue
    if (shouldStop()) return 'stopped'
    onStatus(`Position ${positionIndex - firstPositionIndex + 1} of ${runCount}`)
    const fen = positionFens[positionIndex]
    const readout = await runSearch({ link, setupCommands, fen, depth, onUpdate: ignoreUpdate })
    stockResults[positionIndex] = { result: nativeResult(fen, readout), pv: readout.pv ?? [] }

    const gev_ply = positionIndex - 1
    if (gev_ply < 0 || isRowDone(gev_ply)) continue
    const before = positionIndex > firstPositionIndex ? (stockResults[positionIndex - 1] ?? null) : null
    const row = buildGameEvalRow(plies[gev_ply], positionFens[gev_ply], before?.result ?? null, before?.pv ?? [], stockResults[positionIndex].result)
    rowsByPly.set(gev_ply, row)
    const rows = [...rowsByPly.values()].sort((rowA, rowB) => rowA.gev_ply - rowB.gev_ply)
    await saveGameEvals(id, rows)
    onRows(rows)
  }
  return 'done'
}

//----------------------------------------------------------------------------------
//  runAnalysis — the engine compare's run: every position, kept per position
//  Params:  folder       — where the game's results are kept ('compare')
//           id           — the game (gd_gdid)
//           positionFens — the positions, index 0 = the start position
//           depth        — the depth to search each position to
//           onResult     — called after each position with every result now held
//           onStatus     — progress text ('Position 12 of 83', 'Starting native engine')
//           shouldStop   — polled between positions; true ends the run after the current position
//  Returns: 'done' when every position has a result at depth or deeper, 'stopped' when
//           shouldStop ended it; rejects on an engine error (the results saved so far are kept)
//----------------------------------------------------------------------------------
export async function runAnalysis({
  folder,
  id,
  positionFens,
  depth,
  onResult,
  onStatus,
  shouldStop
}: {
  folder: ResultFolder
  id: number
  positionFens: string[]
  depth: number
  onResult: (nativeResults: NativeResults) => void
  onStatus: (text: string) => void
  shouldStop: () => boolean
}): Promise<'done' | 'stopped'> {
  const ending = await oneRunAtATime(() => analysePositions({ folder, id, positionFens, depth, onResult, onStatus, shouldStop }))
  return ending
}

//----------------------------------------------------------------------------------
//  oneRunAtATime — runs an analysis once the previous one has ended (one engine on the phone)
//  Params:  run — the analysis to run
//  Returns: the run's own ending
//----------------------------------------------------------------------------------
async function oneRunAtATime(run: () => Promise<'done' | 'stopped'>): Promise<'done' | 'stopped'> {
  const waitFor = previousRun
  let finishRun: () => void = ignoreUpdate
  previousRun = new Promise<void>(resolve => {
    finishRun = resolve
  })
  try {
    await waitFor
    const ending = await run()
    return ending
  } finally {
    finishRun()
  }
}

//----------------------------------------------------------------------------------
//  analysePositions — the compare loop: search each position not already held deep enough,
//  save it
//  Params:  as runAnalysis
//  Returns: 'done' or 'stopped'
//----------------------------------------------------------------------------------
async function analysePositions({
  folder,
  id,
  positionFens,
  depth,
  onResult,
  onStatus,
  shouldStop
}: {
  folder: ResultFolder
  id: number
  positionFens: string[]
  depth: number
  onResult: (nativeResults: NativeResults) => void
  onStatus: (text: string) => void
  shouldStop: () => boolean
}): Promise<'done' | 'stopped'> {
  let nativeResults = await readNativeResults(folder, id)
  const link = await openNativeEngine(onStatus)
  const setupCommands = [`setoption name Hash value ${ANALYSIS_HASH_MB}`, `setoption name Threads value ${ANALYSIS_THREADS}`]

  for (let positionIndex = 0; positionIndex < positionFens.length; positionIndex++) {
    const held = nativeResults[String(positionIndex)]
    if (held !== undefined && held.depth >= depth) continue
    if (shouldStop()) return 'stopped'
    onStatus(`Position ${positionIndex + 1} of ${positionFens.length}`)
    const fen = positionFens[positionIndex]
    const readout = await runSearch({ link, setupCommands, fen, depth, onUpdate: ignoreUpdate })
    const result = nativeResult(fen, readout)
    nativeResults = await saveNativeResult(folder, id, positionIndex, result)
    onResult(nativeResults)
  }
  return 'done'
}
//----------------------------------------------------------------------------------
//  ignoreUpdate — runSearch's progress callback (the screens show positions, not the live
//  lines of one search); also the placeholder before a run's finish function is set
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
