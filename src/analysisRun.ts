//==============================================================================================
//  1) DESCRIPTION
//    analysisRun — analyses a game on the phone with native Stockfish, the same way rs7-chess's
//    analyzeGame did: N + 1 positions for N moves (the start position, then the position after
//    each move), one at a time.
//
//    Exports:
//      runGameAnalysis — Game review: from a first position on, kept as rs7-chess's
//                        tgev_game_evals rows
//      runAnalysis     — the engine compare: every position, kept per position
//                        (compare/<gd_gdid>.json)
//      runPositionAnalysis — Position Analysis: the position on the board, several lines
//      START_FEN       — the standard start position, in gev_fen_after's 4-field form
//
//  2) NOTES
//    Each search uses Hash ANALYSIS_HASH_MB and the Threads last chosen (ANALYSIS_THREADS until
//    one is); game runs set MultiPV 1, Position Analysis its own lines. The
//    engine's score is from the side to move; it is turned to White's side using the FEN's side
//    to move, and a mate in n becomes ±(MATE_CP − n), as rs7-chess stores it. Work held at the
//    chosen depth or deeper is skipped (R8), so a stopped run carries on where it left off.
//
//    Game review's run also uses the FEN store (chessdb.ts): a position held there, or in the
//    game's own rows, at the chosen depth or deeper is not searched again, and every position
//    searched is saved there.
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
//    2026-12-26 — remembered Threads, MultiPV set on every search; runGameAnalysis returns
//                 rs7-chess's updatedPlies / skippedPlies; runPositionAnalysis added
//                 (PLAN_analysis-board)
//    2026-12-29 — runGameAnalysis: onPosition, called with each position just before it is
//                 searched (the tablet's board follows the run) (PLAN_phone-test-1-0-12 R10)
//    2026-12-30 — runGameAnalysis reads and fills the FEN store
//                 (PLAN_move-pieces-analyse-variations B5)
//    2026-12-31 — runGameAnalysis saves each row to the database, and gd_final_eval at the end;
//                 a score held only in the game's rows also goes to the FEN store
//                 (PLAN_games-analysis-app Z2)
//==============================================================================================

import { Chess } from 'chess.js'
import { write_logging } from 'rs7-shared-native/write_logging'

import { getPositionEvaluationsBulk, upgradePositionEvaluation } from '@/chessdb'
import { ANALYSIS_HASH_MB, MATE_CP, STOCKFISH_MIN_LINE_DEPTH } from '@/constants'
import { openNativeEngine } from '@/engineNative'
import { truncateFen } from '@/fen'
import { buildGameEvalRow, loadGameEvals, saveFinalEval, uciLineToSans, upsertGameEval_player } from '@/gameEvals'
import { readAnalysisChoices } from '@/gameStore'
import { readNativeResults, saveNativeResult } from '@/resultStore'
import type {
  EngineLink,
  GamePly,
  InfiniteAnalysisUpdate,
  MultiPvResult,
  NativePositionResult,
  NativeResults,
  ResultFolder,
  SearchReadout,
  table_GameEvals
} from '@/types'
import { runSearch, runSearchLines } from '@/uciSearch'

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

type GameRunResult = {
  ending: 'done' | 'stopped'
  updatedPlies: number
  skippedPlies: number
}

//----------------------------------------------------------------------------------
//  runPositionAnalysis — Position Analysis: one search of the position on the board with
//  several lines (MultiPV), as rs7-chess's startInfiniteAnalysis + processUpdate
//  Params:  fen          — the position
//           depth        — the depth the search stops at
//           numLines     — the lines wanted (MultiPV)
//           playedSan    — the game's move from this position ('' at the end of the game), for
//                          isActualMove ("(played)")
//           onUpdate     — called with the live lines as the search deepens
//           registerStop — given the function that stops the search now (Stop)
//  Returns: the last update (the lines at the depth reached), or null when none came
//----------------------------------------------------------------------------------
export async function runPositionAnalysis({
  fen,
  depth,
  numLines,
  playedSan,
  onUpdate,
  registerStop
}: {
  fen: string
  depth: number
  numLines: number
  playedSan: string
  onUpdate: (update: InfiniteAnalysisUpdate) => void
  registerStop: (stop: () => void) => void
}): Promise<InfiniteAnalysisUpdate | null> {
  const latest = await oneRunAtATime(() => analysePosition({ fen, depth, numLines, playedSan, onUpdate, registerStop }))
  return latest
}

//----------------------------------------------------------------------------------
//  analysePosition — runPositionAnalysis's search: keeps each rank's deepest line, and after each
//  scored line passes on the legal, distinct lines, best first, as rs7-chess
//  Params:  as runPositionAnalysis
//  Returns: as runPositionAnalysis
//----------------------------------------------------------------------------------
async function analysePosition({
  fen,
  depth,
  numLines,
  playedSan,
  onUpdate,
  registerStop
}: {
  fen: string
  depth: number
  numLines: number
  playedSan: string
  onUpdate: (update: InfiniteAnalysisUpdate) => void
  registerStop: (stop: () => void) => void
}): Promise<InfiniteAnalysisUpdate | null> {
  const link: EngineLink = await openNativeEngine(ignoreUpdate)
  const setupCommands = await analysisSetupCommands(numLines)
  const isWhiteToMove = fen.split(' ')[1] !== 'b'
  const legalUcis = legalUciMoves(fen)
  const stockResultsByRank = new Map<number, { cp: number; pv: string[]; depth: number }>()
  let stockMaxDepth = 0
  let latest: InfiniteAnalysisUpdate | null = null

  //------------------------------------------------------------------------------
  //  stopNow — Stop: the engine answers 'bestmove' at once, which ends the search
  //------------------------------------------------------------------------------
  function stopNow(): void {
    link.send('stop')
  }

  //------------------------------------------------------------------------------
  //  handleLine — one engine line: a scored line at STOCKFISH_MIN_LINE_DEPTH or deeper updates
  //  its rank, then the lines are passed on
  //  Params:  line — the engine line
  //------------------------------------------------------------------------------
  function handleLine(line: string): void {
    const isScoredInfo = line.startsWith('info') && line.includes(' score ')
    if (!isScoredInfo) return
    const tokens = line.split(' ')
    const lineDepth = numberAfter(tokens, 'depth') ?? 0
    if (lineDepth < STOCKFISH_MIN_LINE_DEPTH) return
    const rank = numberAfter(tokens, 'multipv') ?? 1
    const scoreIndex = tokens.indexOf('score')
    const cpSideToMove = scoreToCp(`${tokens[scoreIndex + 1]} ${tokens[scoreIndex + 2]}`)
    const pvIndex = tokens.indexOf('pv')
    const pv = pvIndex < 0 ? [] : tokens.slice(pvIndex + 1).filter(token => token !== '')
    const existing = stockResultsByRank.get(rank)
    if (existing === undefined || lineDepth > existing.depth) {
      stockResultsByRank.set(rank, { cp: cpSideToMove, pv, depth: lineDepth })
    }
    stockMaxDepth = Math.max(stockMaxDepth, lineDepth)
    const update: InfiniteAnalysisUpdate = {
      depth: stockMaxDepth,
      lines: displayLines(),
      nodes: numberAfter(tokens, 'nodes') ?? 0,
      nps: numberAfter(tokens, 'nps') ?? 0,
      timeMs: numberAfter(tokens, 'time') ?? 0
    }
    latest = update
    onUpdate(update)
  }

  //------------------------------------------------------------------------------
  //  displayLines — rs7-chess processUpdate: every rank's line, illegal and repeated first
  //  moves dropped, best first for the side to move, the first numLines ranked 1…, and the
  //  game's move marked
  //  Returns: the lines to show
  //------------------------------------------------------------------------------
  function displayLines(): MultiPvResult[] {
    const lines: MultiPvResult[] = [...stockResultsByRank.entries()].map(([rank, data]) => {
      const sans = uciLineToSans(fen, data.pv)
      const cpWhite = isWhiteToMove ? data.cp : -data.cp
      const engineLine: MultiPvResult = {
        rank,
        cp: cpWhite,
        bestMoveUci: data.pv[0] ?? '',
        bestMoveSan: sans[0] ?? '',
        lineSans: sans,
        lineUci: data.pv,
        isActualMove: false
      }
      return engineLine
    })
    const legal = legalUcis.size > 0 ? lines.filter(engineLine => engineLine.bestMoveUci === '' || legalUcis.has(engineLine.bestMoveUci)) : lines
    const seen = new Set<string>()
    const unique = legal.filter(engineLine => {
      const key = engineLine.bestMoveUci || engineLine.bestMoveSan
      if (key === '' || seen.has(key)) return false
      seen.add(key)
      return true
    })
    unique.sort((lineA, lineB) => (isWhiteToMove ? lineB.cp - lineA.cp : lineA.cp - lineB.cp))
    const display = unique.slice(0, numLines).map((engineLine, index) => ({
      ...engineLine,
      rank: index + 1,
      isActualMove: playedSan !== '' && engineLine.bestMoveSan === playedSan
    }))
    return display
  }

  registerStop(stopNow)
  await runSearchLines({ link, setupCommands, fen, depth, onStart: ignoreUpdate, onLine: handleLine })
  return latest
}

//----------------------------------------------------------------------------------
//  analysisSetupCommands — the engine options for a search: Hash ANALYSIS_HASH_MB, the Threads
//  last chosen (Game Analysis's Threads buttons; ANALYSIS_THREADS until one is chosen) and
//  MultiPV (1 for the game runs, so a Position Analysis's lines setting never carries over)
//  Params:  multiPv — the lines to search
//  Returns: the setoption commands
//----------------------------------------------------------------------------------
async function analysisSetupCommands(multiPv: number): Promise<string[]> {
  const { analysis_threads } = await readAnalysisChoices()
  const setupCommands = [
    `setoption name Hash value ${ANALYSIS_HASH_MB}`,
    `setoption name Threads value ${analysis_threads}`,
    `setoption name MultiPV value ${multiPv}`
  ]
  return setupCommands
}

//----------------------------------------------------------------------------------
//  legalUciMoves — every legal move in a position, in UCI (to drop engine lines that aren't)
//  Params:  fen — the position
//  Returns: the moves; empty when the FEN can't be read (then nothing is dropped, as rs7-chess)
//----------------------------------------------------------------------------------
function legalUciMoves(fen: string): Set<string> {
  const legalUcis = new Set<string>()
  try {
    const validator = new Chess(fen)
    for (const move of validator.moves({ verbose: true })) legalUcis.add(move.from + move.to + (move.promotion ?? ''))
  } catch (error) {
    write_logging({
      lg_caller: 'analysisRun',
      lg_functionname: 'legalUciMoves',
      lg_msg: 'Legal moves not read: ' + (error as Error).message,
      lg_severity: 'W'
    })
  }
  return legalUcis
}

//----------------------------------------------------------------------------------
//  numberAfter — the number following a keyword in an info line
//  Params:  tokens  — the line split on spaces
//           keyword — e.g. 'multipv'
//  Returns: the number, or null when the keyword is absent
//----------------------------------------------------------------------------------
function numberAfter(tokens: string[], keyword: string): number | null {
  const index = tokens.indexOf(keyword)
  if (index < 0) return null
  const value = Number(tokens[index + 1])
  const result = Number.isFinite(value) ? value : null
  return result
}

//----------------------------------------------------------------------------------
//  runGameAnalysis — Game review's run, kept as tgev_game_evals rows
//  Params:  gdid               — the game (gd_gdid)
//           plies              — the game's moves
//           positionFens       — index 0 = the start position, n = after gev_ply n − 1
//           firstPositionIndex — the first position searched (ANALYSIS_FROM_MOVE's)
//           depth              — the depth to search each position to
//           onRows             — called after each row is saved, with every row now held
//           onStatus           — progress text ('Position 12 of 61', 'Starting native engine')
//           onPosition         — called with a position's index just before it is searched
//           shouldStop         — polled between positions; true ends the run there
//  Returns: ending — 'done' when every row from the first position on is held at depth or
//                    deeper, 'stopped' when shouldStop ended it
//           updatedPlies — the rows this run built (rs7-chess's updatedPlies)
//           skippedPlies — the rows already held at depth or deeper, kept (rs7-chess's
//                          skippedPlies)
//           Rejects on an engine error (rows saved so far are kept)
//----------------------------------------------------------------------------------
export async function runGameAnalysis({
  gdid,
  plies,
  positionFens,
  firstPositionIndex,
  depth,
  onRows,
  onStatus,
  onPosition,
  shouldStop
}: {
  gdid: number
  plies: GamePly[]
  positionFens: string[]
  firstPositionIndex: number
  depth: number
  onRows: (rows: table_GameEvals[]) => void
  onStatus: (text: string) => void
  onPosition: (positionIndex: number) => void
  shouldStop: () => boolean
}): Promise<GameRunResult> {
  const runResult = await oneRunAtATime(() =>
    analyseGameRows({ gdid, plies, positionFens, firstPositionIndex, depth, onRows, onStatus, onPosition, shouldStop })
  )
  return runResult
}

//----------------------------------------------------------------------------------
//  analyseGameRows — the Game review loop, as rs7-chess analyzeGame: search each position a row
//  still needs, and build a row as soon as both its positions are searched
//  Params:  as runGameAnalysis
//  Returns: as runGameAnalysis
//----------------------------------------------------------------------------------
async function analyseGameRows({
  gdid,
  plies,
  positionFens,
  firstPositionIndex,
  depth,
  onRows,
  onStatus,
  onPosition,
  shouldStop
}: {
  gdid: number
  plies: GamePly[]
  positionFens: string[]
  firstPositionIndex: number
  depth: number
  onRows: (rows: table_GameEvals[]) => void
  onStatus: (text: string) => void
  onPosition: (positionIndex: number) => void
  shouldStop: () => boolean
}): Promise<GameRunResult> {
  const heldRows = await loadGameEvals(gdid)
  const rowsByPly = new Map(heldRows.map(row => [row.gev_ply, row]))
  const poseEvals = await getPositionEvaluationsBulk(positionFens)
  //
  //  This run's results, by position index, with each position's main line ([] when the
  //  position was held and not searched, as rs7-chess)
  //
  const stockResults: Record<number, { result: NativePositionResult; pv: string[] }> = {}
  const link = await openNativeEngine(onStatus)
  const setupCommands = await analysisSetupCommands(1)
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

  //------------------------------------------------------------------------------
  //  heldResult — a position's result already held at the chosen depth or deeper: the deeper of
  //  the FEN store and the game's own rows (rs7-chess getFenEvalsForSkipCheck)
  //  Params:  positionIndex — the position
  //  Returns: the result, or null when the position must be searched
  //------------------------------------------------------------------------------
  function heldResult(positionIndex: number): NativePositionResult | null {
    const fen = positionFens[positionIndex]
    const poseEval = poseEvals[truncateFen(fen)]
    const row = rowsByPly.get(positionIndex - 1)
    const pose_depth = poseEval?.pose_depth ?? 0
    const gev_depth = row?.gev_depth ?? 0
    if (poseEval !== undefined && pose_depth >= depth && pose_depth >= gev_depth) {
      const poseResult = { fen, cp: poseEval.pose_cp, best_move: poseEval.pose_best_move, depth: pose_depth, nps: null, time_ms: 0 }
      return poseResult
    }
    //
    //  A row holds the score after its move; the best move there is in the next move's row.
    //  Without it the position is searched, so the next row doesn't lose its best move
    //
    const best_move = rowsByPly.get(positionIndex)?.gev_best_move ?? null
    const isBestMoveKnown = best_move !== null || positionIndex > lastPly
    if (row === undefined || row.gev_cp === null || gev_depth < depth || !isBestMoveKnown) return null
    const rowResult = { fen, cp: row.gev_cp, best_move, depth: gev_depth, nps: null, time_ms: 0 }
    return rowResult
  }

  //------------------------------------------------------------------------------
  //  buildRow — the row of the move into a position, built and saved. Saved before the FEN store
  //  passes the position's score on to the games' rows, which would leave this one without its
  //  best move
  //  Params:  positionIndex — the position, its result (and the one before's) in stockResults
  //------------------------------------------------------------------------------
  async function buildRow(positionIndex: number): Promise<void> {
    const gev_ply = positionIndex - 1
    const before = positionIndex > firstPositionIndex ? (stockResults[positionIndex - 1] ?? null) : null
    const row = buildGameEvalRow(plies[gev_ply], positionFens[gev_ply], before?.result ?? null, before?.pv ?? [], stockResults[positionIndex].result)
    rowsByPly.set(gev_ply, row)
    updatedPlies++
    await upsertGameEval_player(gdid, row)
  }

  //------------------------------------------------------------------------------
  //  saveToFenStore — a position's result into the FEN store, unless it is there as deep
  //  Params:  result — the result
  //------------------------------------------------------------------------------
  async function saveToFenStore({ fen, cp, best_move, depth: pose_depth }: NativePositionResult): Promise<void> {
    const heldDepth = poseEvals[truncateFen(fen)]?.pose_depth ?? 0
    if (heldDepth >= pose_depth) return
    await upgradePositionEvaluation({ fen, pose_cp: cp, pose_best_move: best_move, pose_depth })
  }

  //------------------------------------------------------------------------------
  //  heldRowsInOrder — every row held, by gev_ply
  //  Returns: the rows
  //------------------------------------------------------------------------------
  function heldRowsInOrder(): table_GameEvals[] {
    const rows = [...rowsByPly.values()].sort((rowA, rowB) => rowA.gev_ply - rowB.gev_ply)
    return rows
  }

  //
  //  The run's rows (the move into the first position to the last move): those already held
  //  at depth or deeper are kept, as rs7-chess counts its skippedPlies
  //
  const runPlies = plies.map(ply => ply.gev_ply).filter(gev_ply => gev_ply >= firstPositionIndex - 1)
  const skippedPlies = runPlies.filter(gev_ply => isRowDone(gev_ply)).length
  let updatedPlies = 0

  for (let positionIndex = firstPositionIndex; positionIndex < positionFens.length; positionIndex++) {
    //
    //  A position belongs to the row of the move into it and the row of the move from it
    //
    const neededPlies = [positionIndex - 1, positionIndex].filter(gev_ply => gev_ply >= 0 && gev_ply <= lastPly)
    const needsSearch = neededPlies.some(gev_ply => !isRowDone(gev_ply))
    if (!needsSearch) continue
    if (shouldStop()) {
      const stoppedResult: GameRunResult = { ending: 'stopped', updatedPlies, skippedPlies }
      return stoppedResult
    }
    const held = heldResult(positionIndex)
    if (held !== null) {
      stockResults[positionIndex] = { result: held, pv: [] }
    } else {
      onStatus(`Position ${positionIndex - firstPositionIndex + 1} of ${runCount}`)
      onPosition(positionIndex)
      const fen = positionFens[positionIndex]
      const readout = await runSearch({ link, setupCommands, fen, depth, onUpdate: ignoreUpdate })
      const result = nativeResult(fen, readout)
      stockResults[positionIndex] = { result, pv: readout.pv ?? [] }
    }

    const gev_ply = positionIndex - 1
    const isRowNeeded = gev_ply >= 0 && !isRowDone(gev_ply)
    if (isRowNeeded) await buildRow(positionIndex)
    await saveToFenStore(stockResults[positionIndex].result)
    if (isRowNeeded) onRows(heldRowsInOrder())
  }
  const lastCp = rowsByPly.get(lastPly)?.gev_cp ?? null
  if (lastCp !== null) await saveFinalEval(gdid, lastCp)
  const doneResult: GameRunResult = { ending: 'done', updatedPlies, skippedPlies }
  return doneResult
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
async function oneRunAtATime<T>(run: () => Promise<T>): Promise<T> {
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
  const setupCommands = await analysisSetupCommands(1)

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
