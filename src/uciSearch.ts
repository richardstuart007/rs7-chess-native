//==============================================================================================
//  1) DESCRIPTION
//    runSearch — runs one UCI search on an EngineLink and reports progress: uci / uciok, the
//    setup commands, isready / readyok, ucinewgame, position, go depth N, then streams every
//    'info' line into the readout until 'bestmove'.
//
//    Parameters:
//      link          — the engine to search with
//      setupCommands — commands sent after uciok (e.g. Threads)
//      fen           — the position to search
//      depth         — the depth to search to
//      onUpdate      — called with the readout after every useful line
//
//    Returns:
//      the final readout (status 'Done' or 'Stopped'); rejects if the engine reports an error
//
//  2) NOTES
//    Wall time runs from sending 'go' to receiving 'bestmove'. The engine's own 'time' from its
//    last info line is shown alongside it. A 'stop' (stopSearch) makes the engine answer
//    'bestmove' at once, which ends the search normally.
//    At the start of a search Stockfish reports each network it evaluates with ('info string
//    NNUE evaluation using <file> ...'); those file names fill the readout's networkText.
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//    2026-12-24 — network file names captured into the readout (test item 4)
//    2026-12-26 — the readout keeps the main line (pv), for gev_best_line (PLAN_analysis-start-move)
//    2026-12-26 — the UCI exchange moved into runSearchLines (exported, used by Position
//                 Analysis); only multipv 1 lines fill the readout (PLAN_analysis-board C1)
//==============================================================================================

import type { EngineLink, SearchReadout } from '@/types'

//
//  Stockfish's own UCI text announcing a network in use; the file name is the next word
//
const NETWORK_LINE_START = 'info string NNUE evaluation using '

type LineWaiter = {
  waitFor: (token: string, onOther?: (line: string) => void) => Promise<string>
  close: () => void
}

type PendingWait = {
  token: string
  onOther?: (line: string) => void
  resolve: (line: string) => void
  reject: (error: Error) => void
}

export async function runSearch({
  link,
  setupCommands,
  fen,
  depth,
  onUpdate
}: {
  link: EngineLink
  setupCommands: string[]
  fen: string
  depth: number
  onUpdate: (readout: SearchReadout) => void
}): Promise<SearchReadout> {
  let readout: SearchReadout = emptyReadout('Starting engine')
  onUpdate(readout)
  let startedAt = Date.now()

  //------------------------------------------------------------------------------------------
  //  handleSearchStart — 'go' is about to be sent: the readout shows Searching, the wall time
  //  starts
  //------------------------------------------------------------------------------------------
  function handleSearchStart(): void {
    readout = { ...readout, status: 'Searching' }
    onUpdate(readout)
    startedAt = Date.now()
  }

  //------------------------------------------------------------------------------------------
  //  handleSearchLine — one line while searching, copied into the readout
  //  Params:  line — the engine line
  //------------------------------------------------------------------------------------------
  function handleSearchLine(line: string): void {
    readout = applyInfoLine(readout, line)
    onUpdate(readout)
  }

  const bestLine = await runSearchLines({ link, setupCommands, fen, depth, onStart: handleSearchStart, onLine: handleSearchLine })
  const wallTimeMs = Date.now() - startedAt
  const bestMove = bestLine.split(' ')[1] ?? null
  const reachedDepth = readout.depth !== null && readout.depth >= depth
  const status = reachedDepth ? 'Done' : 'Stopped'
  const finalReadout: SearchReadout = { ...readout, bestMove, wallTimeMs, status }
  onUpdate(finalReadout)
  return finalReadout
}

//----------------------------------------------------------------------------------------------
//  runSearchLines — one UCI search, passing every line the engine sends while it searches to
//  onLine (runSearch's readout, and Position Analysis's MultiPV lines, are built from them)
//  Params:  link          — the engine
//           setupCommands — commands sent after uciok (e.g. Threads, MultiPV)
//           fen           — the position to search
//           depth         — the depth to search to
//           onStart       — called just before 'go' is sent
//           onLine        — called with each line until 'bestmove'
//  Returns: the 'bestmove' line; rejects if the engine reports an error
//----------------------------------------------------------------------------------------------
export async function runSearchLines({
  link,
  setupCommands,
  fen,
  depth,
  onStart,
  onLine
}: {
  link: EngineLink
  setupCommands: string[]
  fen: string
  depth: number
  onStart: () => void
  onLine: (line: string) => void
}): Promise<string> {
  const lines = createLineWaiter(link)
  try {
    link.send('uci')
    await lines.waitFor('uciok')
    for (const command of setupCommands) link.send(command)
    link.send('isready')
    await lines.waitFor('readyok')
    link.send('ucinewgame')
    link.send(`position fen ${fen}`)
    onStart()
    link.send(`go depth ${depth}`)
    const bestLine = await lines.waitFor('bestmove', onLine)
    return bestLine
  } finally {
    lines.close()
  }
}

//----------------------------------------------------------------------------------------------
//  stopSearch — asks the engine to stop the current search (it then sends 'bestmove')
//  Params:  link — the engine
//----------------------------------------------------------------------------------------------
export function stopSearch(link: EngineLink): void {
  link.send('stop')
}

//----------------------------------------------------------------------------------------------
//  emptyReadout — a readout with nothing measured yet
//
//  Params:
//    status — the status text to show
//
//  Returns:
//    the empty readout
//----------------------------------------------------------------------------------------------
export function emptyReadout(status: string): SearchReadout {
  const readout: SearchReadout = {
    networkText: null,
    depth: null,
    scoreText: null,
    bestMove: null,
    nps: null,
    engineTimeMs: null,
    wallTimeMs: null,
    pv: null,
    status
  }
  return readout
}

//----------------------------------------------------------------------------------------------
//  createLineWaiter — subscribes to the engine's lines and lets runSearch wait for the first
//  line starting with a given token, passing every other line to a callback meanwhile. Any
//  engine error line rejects the wait.
//
//  Params:
//    link — the engine
//
//  Returns:
//    waitFor (wait for a token) and close (unsubscribe)
//----------------------------------------------------------------------------------------------
function createLineWaiter(link: EngineLink): LineWaiter {
  let pending: PendingWait | null = null
  const unsubscribe = link.subscribe(handleLine)

  //------------------------------------------------------------------------------------------
  //  handleLine — routes one engine line to the current wait
  //  Params:  line — one output line
  //------------------------------------------------------------------------------------------
  function handleLine(line: string): void {
    if (pending === null) return
    const current = pending
    if (isErrorLine(line)) {
      pending = null
      current.reject(new Error(line))
      return
    }
    if (line.startsWith(current.token)) {
      pending = null
      current.resolve(line)
      return
    }
    current.onOther?.(line)
  }

  //------------------------------------------------------------------------------------------
  //  waitFor — resolves with the first line starting with token
  //  Params:  token — e.g. 'uciok';  onOther — called with every other line meanwhile
  //  Returns: the matching line
  //------------------------------------------------------------------------------------------
  function waitFor(token: string, onOther?: (line: string) => void): Promise<string> {
    const promise = new Promise<string>((resolve, reject) => {
      pending = { token, onOther, resolve, reject }
    })
    return promise
  }

  const waiter: LineWaiter = { waitFor, close: unsubscribe }
  return waiter
}

//----------------------------------------------------------------------------------------------
//  isErrorLine — true for an engine line reporting a failure (e.g. a network file not found)
//
//  Params:
//    line — one output line
//
//  Returns:
//    true when the line reports an error
//----------------------------------------------------------------------------------------------
function isErrorLine(line: string): boolean {
  const isError = line.startsWith('ERROR') || line.startsWith('info string ERROR')
  return isError
}

//----------------------------------------------------------------------------------------------
//  applyInfoLine — copies depth, score, speed, time, the main line and its first move from an
//  'info' line into the readout, and a network line's file name into networkText; other lines
//  leave it unchanged. Bound scores (lowerbound / upperbound) are skipped, as they are not final
//  for that depth.
//
//  Params:
//    readout — the readout so far
//    line    — one output line
//
//  Returns:
//    the updated readout
//----------------------------------------------------------------------------------------------
function applyInfoLine(readout: SearchReadout, line: string): SearchReadout {
  if (line.startsWith(NETWORK_LINE_START)) {
    const withNetwork = addNetwork(readout, line)
    return withNetwork
  }

  const isScoredInfo = line.startsWith('info ') && line.includes(' score ') && line.includes(' pv ')
  const isBound = line.includes('lowerbound') || line.includes('upperbound')
  if (!isScoredInfo || isBound) return readout

  const tokens = line.split(' ')
  //
  //  Only the engine's best line (multipv 1) fills the readout, in case MultiPV is above 1
  //
  const multipv = readNumberAfter(tokens, 'multipv')
  if (multipv !== null && multipv !== 1) return readout
  const depth = readNumberAfter(tokens, 'depth')
  const nps = readNumberAfter(tokens, 'nps')
  const engineTimeMs = readNumberAfter(tokens, 'time')
  const scoreIndex = tokens.indexOf('score')
  const scoreKind = tokens[scoreIndex + 1] ?? ''
  const scoreValue = tokens[scoreIndex + 2] ?? ''
  const scoreText = `${scoreKind} ${scoreValue}`
  const pvIndex = tokens.indexOf('pv')
  const bestMove = tokens[pvIndex + 1] ?? readout.bestMove
  const pv = tokens.slice(pvIndex + 1).filter(token => token !== '')

  const updated: SearchReadout = {
    ...readout,
    depth: depth ?? readout.depth,
    nps: nps ?? readout.nps,
    engineTimeMs: engineTimeMs ?? readout.engineTimeMs,
    scoreText,
    bestMove,
    pv
  }
  return updated
}

//----------------------------------------------------------------------------------------------
//  addNetwork — adds the file name from a network line to the readout's networkText (each name
//  once; Stockfish repeats them on every search)
//
//  Params:
//    readout — the readout so far
//    line    — a line starting with NETWORK_LINE_START
//
//  Returns:
//    the updated readout
//----------------------------------------------------------------------------------------------
function addNetwork(readout: SearchReadout, line: string): SearchReadout {
  const filename = line.slice(NETWORK_LINE_START.length).split(' ')[0] ?? ''
  const known = readout.networkText === null ? [] : readout.networkText.split(', ')
  const isNew = filename !== '' && !known.includes(filename)
  const names = isNew ? [...known, filename] : known
  const networkText = names.length === 0 ? null : names.join(', ')
  const updated: SearchReadout = { ...readout, networkText }
  return updated
}

//----------------------------------------------------------------------------------------------
//  readNumberAfter — the number following a keyword in an info line
//
//  Params:
//    tokens  — the line split on spaces
//    keyword — e.g. 'depth'
//
//  Returns:
//    the number, or null when the keyword is absent
//----------------------------------------------------------------------------------------------
function readNumberAfter(tokens: string[], keyword: string): number | null {
  const index = tokens.indexOf(keyword)
  if (index < 0) return null
  const value = Number(tokens[index + 1])
  const result = Number.isFinite(value) ? value : null
  return result
}
