//==============================================================================================
//  1) DESCRIPTION
//    Shared types: the engine test, chess.com's data and the phone's own game records.
//
//    EngineLink    — a running engine: send a UCI command, and subscribe to its output lines
//                    (subscribe returns the unsubscribe function)
//    SearchReadout — what one search shows on screen: the network file(s) the engine reports
//                    using, depth reached, score (from the side to move), best move, engine
//                    speed, the engine's own time and the wall time from 'go' to 'bestmove',
//                    plus a status text
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//    2026-12-24 — SearchReadout.networkText added (test item 4: built-in networks)
//    2026-12-24 — chess.com shapes and the phone's own game records (PLAN_chesscom-download)
//
//    chess.com (field names exactly as chess.com sends them, D3):
//    ChesscomArchives — a player's archive list: one URL per month that has games, oldest first
//    ChesscomMonth    — one month's games
//    ChesscomGame     — one game; only the fields the app reads are required, the rest are kept
//                       in the stored file as received
//    ChesscomSide     — one side of a game (white / black)
//
//    The phone's own records (PLAN_chesscom-download K4):
//    MonthIndexEntry — one month on the phone: its ETag from chess.com (null when none) and when
//                      it was downloaded (or last confirmed unchanged), in ms since 1970
//    MonthIndex      — index.json: month key ('YYYY-MM') → MonthIndexEntry
//    HeldPlayer      — a player on the phone: username (lower case) and the month keys held,
//                      oldest first
//==============================================================================================

export type EngineLink = {
  send: (command: string) => void
  subscribe: (onLine: (line: string) => void) => () => void
}

export type SearchReadout = {
  networkText: string | null
  depth: number | null
  scoreText: string | null
  bestMove: string | null
  nps: number | null
  engineTimeMs: number | null
  wallTimeMs: number | null
  status: string
}

export type ChesscomArchives = {
  archives: string[]
}

export type ChesscomSide = {
  username: string
  rating: number
  result: string
  '@id'?: string
  uuid?: string
}

export type ChesscomGame = {
  url: string
  pgn: string
  time_control: string
  end_time: number
  rated: boolean
  time_class: string
  rules: string
  white: ChesscomSide
  black: ChesscomSide
  eco?: string
  uuid?: string
  fen?: string
  initial_setup?: string
  tcn?: string
  accuracies?: { white: number; black: number }
  tournament?: string
}

export type ChesscomMonth = {
  games: ChesscomGame[]
}

export type MonthIndexEntry = {
  etag: string | null
  downloaded_at: number
}

export type MonthIndex = Record<string, MonthIndexEntry>

export type HeldPlayer = {
  username: string
  months: string[]
}
