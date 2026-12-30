//==============================================================================================
//  1) DESCRIPTION
//    Shared types: the engine test, chess.com's data and the phone's own game records.
//
//    EngineLink    — a running engine: send a UCI command, and subscribe to its output lines
//                    (subscribe returns the unsubscribe function)
//    SearchReadout — what one search shows on screen: the network file(s) the engine reports
//                    using, depth reached, score (from the side to move), best move, engine
//                    speed, the engine's own time and the wall time from 'go' to 'bestmove',
//                    the main line (pv, UCI moves) and a status text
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
//                      it was downloaded (or last confirmed unchanged), in ms since 1970;
//                      is_deconstructed once its games are in tgd_gamesdecon
//    MonthIndex      — index.json: month key ('YYYY-MM') → MonthIndexEntry
//    HeldPlayer      — a player on the phone: username (lower case) and the month keys held,
//                      oldest first
//
//    Engine compare (PLAN_engine-compare; rs7-chess's column names kept):
//    table_GamesDecon — the compare game's tgd_gamesdecon row (src/data/compareGame.json)
//    table_GamesDeconRow — a tgd_gamesdecon row on the phone (SCHEMA_STEPS 3): rs7-chess's
//                      columns without gd_pgn; gd_is_rated is 1 or 0 (SQLite)
//    table_GameEvals  — one tgev_game_evals row, rs7-chess's columns (gev_cp from White's side;
//                      gev_gevid / gev_gdid left out): the compare game's saved rows and, since
//                      2026-12-26, the rows Game review stores (gev_best_line / gev_cp_change
//                      are absent in the compare file)
//    CompareGameFile  — the whole file: the game row and its eval rows, by gev_ply
//    NativePositionResult — the phone's native Stockfish result for one position: its FEN, cp
//                      from White's side (mate as ±(MATE_CP − n)), best move (UCI), depth
//                      reached, nodes/s and search time
//    NativeResults    — compare/<gd_gdid>.json (and v1.0.8's analysis/<game id>.json, converted
//                      once): position index ('0' = start position, 'n' = after gev_ply n − 1)
//                      → NativePositionResult
//
//    Game review (PLAN_game-review):
//    ResultFolder       — where a game's results file lives: 'compare' or 'analysis'
//    GameEvalsFile      — analysis/<game id>.json: the game's tgev_game_evals rows, by gev_ply
//    GamePly            — one move of a game read from its PGN: gev_ply (0 = White's first move),
//                         SAN, UCI from / to squares and the FEN after it
//    MoveClassification — a move's badge from its cp loss, rs7-chess's four values
//
//    Position Analysis (PLAN_analysis-board; rs7-chess's names):
//    MultiPvResult          — one engine line: rank, cp from White's side (mate as ±(MATE_CP − n)),
//                             its first move (UCI / SAN), the whole line (SAN / UCI), and
//                             isActualMove (rs7-chess's _isActualMove: the move the game played)
//    InfiniteAnalysisUpdate — the live state of a Position Analysis: deepest depth, the lines,
//                             nodes, nodes/s and the engine's time (ms)
//
//    The FEN store (PLAN_move-pieces-analyse-variations Part B; rs7-chess's column names):
//    PoseEval  — a position's score from tpose_positions_eval (pose_cp from White's side)
//    PoseEvals — 4-field FEN (pos_fen) → PoseEval
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//    2026-12-24 — SearchReadout.networkText added (test item 4: built-in networks)
//    2026-12-24 — chess.com shapes and the phone's own game records (PLAN_chesscom-download)
//    2026-12-24 — engine compare types (PLAN_engine-compare)
//    2026-12-25 — ResultFolder, GamePly, MoveClassification (PLAN_game-review)
//    2026-12-26 — table_GameEvals + gev_best_line, gev_cp_change; GameEvalsFile; SearchReadout.pv
//                 (PLAN_analysis-start-move T3)
//    2026-12-26 — MultiPvResult, InfiniteAnalysisUpdate (PLAN_analysis-board)
//    2026-12-30 — PoseEval, PoseEvals (PLAN_move-pieces-analyse-variations)
//    2026-12-30 — table_GamesDeconRow; MonthIndexEntry.is_deconstructed (PLAN_games-analysis-app T)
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
  pv: string[] | null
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
  is_deconstructed?: boolean
}

export type MonthIndex = Record<string, MonthIndexEntry>

export type HeldPlayer = {
  username: string
  months: string[]
}

export type table_GamesDecon = {
  gd_gdid: number
  gd_white_username: string
  gd_black_username: string
  gd_white_rating: number
  gd_black_rating: number
  gd_player: string
  gd_player_color: string
  gd_player_result: string
  gd_opponent_username: string
  gd_opponent_rating: number
  gd_time_class: string
  gd_time_control: string | null
  gd_end_time: number
  gd_eco_code: string | null
  gd_opening_name: string | null
  gd_game_url: string | null
  gd_pgn: string | null
}

export type table_GamesDeconRow = Omit<table_GamesDecon, 'gd_pgn'> & {
  gd_is_rated: number
  gd_termination: string | null
  gd_opening_moves: string | null
  gd_chesscom_uuid: string | null
}

export type table_GameEvals = {
  gev_ply: number
  gev_san: string
  gev_fen_after: string
  gev_cp: number | null
  gev_best_move: string | null
  gev_best_move_san: string | null
  gev_best_line?: string[] | null
  gev_depth: number | null
  gev_cp_change?: number | null
}

export type CompareGameFile = {
  tgd_gamesdecon: table_GamesDecon
  tgev_game_evals: table_GameEvals[]
}

export type NativePositionResult = {
  fen: string
  cp: number
  best_move: string | null
  depth: number
  nps: number | null
  time_ms: number
}

export type NativeResults = Record<string, NativePositionResult>

export type ResultFolder = 'compare' | 'analysis'

export type GameEvalsFile = {
  tgev_game_evals: table_GameEvals[]
}

export type GamePly = {
  gev_ply: number
  gev_san: string
  from: string
  to: string
  gev_fen_after: string
}

export type MoveClassification = 'blunder' | 'mistake' | 'inaccuracy' | 'good'

export type MultiPvResult = {
  rank: number
  cp: number
  bestMoveUci: string
  bestMoveSan: string
  lineSans: string[]
  lineUci: string[]
  isActualMove: boolean
}

export type PoseEval = {
  pose_cp: number
  pose_best_move: string | null
  pose_depth: number
}

export type PoseEvals = Record<string, PoseEval>

export type InfiniteAnalysisUpdate = {
  depth: number
  lines: MultiPvResult[]
  nodes: number
  nps: number
  timeMs: number
}
