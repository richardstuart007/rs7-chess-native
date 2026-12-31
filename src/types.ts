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
//                      deconstructed_in is the database (DATABASE_NAME) its games were written to
//    MonthIndex      — index.json: month key ('YYYY-MM') → MonthIndexEntry
//    HeldPlayer      — a player on the phone: username (lower case) and the month keys held,
//                      oldest first; synced is set when their games came from a sync: when the web
//                      exported them (ms), and the month ('YYYY-MM') of the newest one
//    table_Export    — texp_export, the one row that says what a snapshot from rs7-chess is:
//                      exp_version (file format), exp_exported_at (ISO, UTC), exp_results_to (the
//                      newest game's date, 'YYYY-MM-DD')
//
//    Engine compare (PLAN_engine-compare; rs7-chess's column names kept):
//    table_GamesDecon — the compare game's tgd_gamesdecon row (src/data/compareGame.json)
//    table_GamesDeconRow — a tgd_gamesdecon row on the phone: rs7-chess's columns; gd_is_rated
//                      and gd_positions_purged are 1 or 0 (SQLite)
//    table_GameEvals  — one tgev_game_evals row, rs7-chess's columns (gev_cp from White's side;
//                      gev_gevid / gev_gdid left out): the compare game's saved rows and, since
//                      2026-12-31, the phone's own table (gev_best_line / gev_cp_change
//                      are absent in the compare file)
//    CompareGameFile  — the whole file: the game row and its eval rows, by gev_ply
//    NativePositionResult — the phone's native Stockfish result for one position: its FEN, cp
//                      from White's side (mate as ±(MATE_CP − n)), best move (UCI), depth
//                      reached, nodes/s and search time
//    NativeResults    — compare/<gd_gdid>.json: position index ('0' = start position, 'n' = after
//                      gev_ply n − 1) → NativePositionResult
//
//    Game review (PLAN_game-review):
//    ResultFolder       — where a game's results file lives: 'compare'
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
//    Openings (PLAN_games-analysis-app W):
//    OpeningScore — one opening's games and score (score_pct: win 100, draw 50, loss 0, averaged)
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
//    2026-12-31 — OpeningScore (PLAN_games-analysis-app W)
//    2026-12-31 — table_GamesDeconRow has every column; MonthIndexEntry.deconstructed_in replaces
//                 is_deconstructed; GameEvalsFile and the 'analysis' folder removed
//                 (PLAN_games-analysis-app Z)
//    2026-12-31 — HeldPlayer.synced (PLAN_games-analysis-app Z4)
//    2027-01-01 — table_Export (PLAN_games-analysis-app Z11)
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
  deconstructed_in?: string
}

export type MonthIndex = Record<string, MonthIndexEntry>

export type HeldPlayer = {
  username: string
  months: string[]
  synced: { at: number; month: string } | null
}

export type table_Export = {
  exp_version: number
  exp_exported_at: string
  exp_results_to: string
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

export type table_GamesDeconRow = table_GamesDecon & {
  gd_is_rated: number
  gd_termination: string | null
  gd_opening_moves: string | null
  gd_chesscom_uuid: string | null
  gd_positions_purged: number
  gd_final_eval: number | null
}

export type OpeningScore = {
  gd_eco_code: string
  gd_opening_name: string
  games: number
  score_pct: number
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

export type ResultFolder = 'compare'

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
