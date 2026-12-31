//==============================================================================================
//  1) DESCRIPTION
//    parsePgn — reads a game's PGN for its tgd_gamesdecon row, copied from rs7-chess
//    src/lib/parsePgn.ts.
//
//    Exports:
//      parsePgnHeaders      — eco, ecoUrl, openingName, termination, timeControl and fen from
//                             a PGN
//      countMoves           — how many half-moves the game has
//      parsePgnOpening      — the game's moves without clocks and move numbers
//      normalizeTermination — chess.com's termination text as rs7-chess's short label
//
//  2) NOTES
//    rs7-chess's parsePgnHeaders also reads UTCDate and Result, not needed here. fen is only here:
//    the start position of a game that didn't start from the normal one.
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: copied from rs7-chess (PLAN_analysis-board)
//    2026-12-30 — parsePgnOpening, copied from rs7-chess (PLAN_games-analysis-app T2)
//    2026-12-31 — countMoves, copied from rs7-chess; headers timeControl and fen
//                 (PLAN_games-analysis-app Z2)
//==============================================================================================

export type PgnHeaders = {
  eco: string
  ecoUrl: string
  openingName: string
  termination: string
  timeControl: string
  fen: string
}

//----------------------------------------------------------------------------------
//  parsePgnHeaders — parse the headers from a PGN string
//  Params:  pgn — the game's PGN
//  Returns: the parsed PGN headers ('' when one is absent)
//----------------------------------------------------------------------------------
export function parsePgnHeaders(pgn: string): PgnHeaders {
  const eco = getHeader(pgn, 'ECO')
  const ecoUrl = getHeader(pgn, 'ECOUrl')
  const termination = getHeader(pgn, 'Termination')
  const timeControl = getHeader(pgn, 'TimeControl')
  const fen = getHeader(pgn, 'FEN')
  const openingName = extractOpeningName(ecoUrl)
  const headers: PgnHeaders = { eco, ecoUrl, openingName, termination, timeControl, fen }
  return headers
}

//----------------------------------------------------------------------------------
//  countMoves — count half-moves (ply) from PGN move text
//  Params:  pgn — the game's PGN
//  Returns: the number of moves in the game
//----------------------------------------------------------------------------------
export function countMoves(pgn: string): number {
  const moveText = pgn.replace(/\[.*?\]\s*/g, '').trim()
  const cleaned = moveText
    .replace(/\{[^}]*\}/g, '')
    .replace(/\$\d+/g, '')
    .replace(/1-0|0-1|1\/2-1\/2|\*/g, '')
    .replace(/\d+\.\.\./g, '')
    .replace(/\d+\./g, '')
    .trim()
  if (!cleaned) return 0
  const moves = cleaned.split(/\s+/).filter(move => move.length > 0)
  const moveCount = moves.length
  return moveCount
}

//----------------------------------------------------------------------------------
//  parsePgnOpening — extract first N half-moves from a PGN string
//  Params:  pgn       — the game's PGN
//           halfMoves — how many half-moves of the opening to keep (default 999)
//  Returns: the game's opening moves
//----------------------------------------------------------------------------------
export function parsePgnOpening(pgn: string, halfMoves: number = 999): string {
  const moveText = pgn.replace(/\[[\s\S]*?\]\s*/g, '').trim()
  const cleaned = moveText
    .replace(/\{[^}]*\}/g, '')
    .replace(/\$\d+/g, '')
    .replace(/1-0|0-1|1\/2-1\/2|\*/g, '')
    .replace(/\d+\.{1,3}/g, '')
    .trim()
  const moves = cleaned.split(/\s+/).filter(move => move.length > 0)
  const openingMoves = moves.slice(0, halfMoves).join(' ')
  return openingMoves
}

//----------------------------------------------------------------------------------
//  normalizeTermination — map raw chess.com termination string to short label
//  Params:  raw — the raw termination text (may be undefined)
//  Returns: the normalized termination label
//----------------------------------------------------------------------------------
export function normalizeTermination(raw: string | undefined): string {
  if (!raw) return ''
  const t = raw.toLowerCase()
  if (t.includes('won by resignation')) return 'Resignation'
  if (t.includes('won on time')) return 'Time'
  if (t.includes('won by checkmate')) return 'Checkmate'
  if (t.includes('won - game abandoned')) return 'Abandoned'
  if (t.includes('drawn by repetition')) return 'Repetition'
  if (t.includes('drawn by timeout')) return 'Timeout'
  if (t.includes('drawn by agreement')) return 'Agreement'
  if (t.includes('drawn by insufficient')) return 'Insufficient'
  if (t.includes('drawn by stalemate')) return 'Stalemate'
  if (t.includes('drawn by 50-move')) return '50 Moves'
  return raw
}

//----------------------------------------------------------------------------------
//  extractOpeningName — parse opening name from ECOUrl
//  Params:  ecoUrl — the ECO/opening URL from the PGN
//  Returns: the opening name ('' when there is none)
//----------------------------------------------------------------------------------
function extractOpeningName(ecoUrl: string): string {
  if (!ecoUrl) return ''
  const match = ecoUrl.match(/\/openings\/([^?#]+)/)
  if (!match) return ''
  let name = match[1]
  //
  //  Remove move notation suffixes (e.g., "-2...d6-3.d4", "-1...g6-2.g3")
  //
  name = name.replace(/-\d+\.{1,3}[a-zA-Z0-9+#=].*$/, '')
  name = name.replace(/-/g, ' ')
  name = name.replace(/\s+/g, ' ').trim()
  return name
}

//----------------------------------------------------------------------------------
//  getHeader — extract a single PGN header value by tag name
//  Params:  pgn — the game's PGN
//           tag — the header tag name, e.g. 'ECO'
//  Returns: the tag's value ('' when absent)
//----------------------------------------------------------------------------------
function getHeader(pgn: string, tag: string): string {
  const match = pgn.match(new RegExp(`\\[${tag}\\s+"([^"]*)"\\]`))
  const value = match?.[1] ?? ''
  return value
}
