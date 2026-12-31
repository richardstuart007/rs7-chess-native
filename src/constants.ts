//==============================================================================================
//  1) DESCRIPTION
//    The project's single constants file — every tunable value.
//
//    Engine test (PLAN_offline-chess-app section E):
//    ENGINE_TEST_POSITIONS  — the two test positions, both from stricade vs 1guyk (gd_gdid 75729):
//                             after move 5 (ply 10, E-R0b) and a middlegame after ply 30 (E-T4)
//    ENGINE_TEST_DEPTH      — agreed search depth for the comparison (E-T4): 20
//    ENGINE_DEFAULT_THREADS — the Threads value the screen starts with: 1, Stockfish's own default
//
//    TEST_BUILD — true when running locally from the PC (__DEV__) and in the test build (eas.json
//                 `test` profile sets EXPO_PUBLIC_DISTRIBUTION='test')
//
//    Database on the phone (rs7-shared-native's db_start, PLAN_use-shared-native):
//    DATABASE_NAME — the SQLite file in the app's storage: 'rs7chess.db'
//    SCHEMA_STEPS  — the app's own tables, one step each, run once on each phone in order. Never
//                    edit or renumber a released step; add a new one. The FEN store, rs7-chess's
//                    tables and columns: tpos_positions (one row per position) and
//                    tpose_positions_eval (its score)
//                    tgd_gamesdecon: one row per game, for the games list and the charts. Left
//                    out: gd_pgn (the downloaded month files hold it), gd_positions_purged and
//                    gd_final_eval (rs7-chess's pipeline only)
//    GAMES_INSERT_CHUNK_SIZE — games written to tgd_gamesdecon in one statement
//    MIN_ANALYSIS_MOVE_Player — positions before this move number are not kept in the FEN store
//                    (opening theory): 4, rs7-chess's name and value
//
//    Look (copied from rs7-bridgequiz-native, PLAN_chesscom-download). The other colours of the
//    shared components (rs7-shared-native) are the package's defaults:
//    APP_BAR_COLOR     — lime green (the project's VS Code colour): passed to AppBar's
//                        backgroundColor and ListBox's borderColor
//    APP_FONTS        — the app's own font, Source Sans 3, loaded in _layout.tsx: regular, bold
//                        and bold italic. One family per style, so never combine them with
//                        fontWeight or fontStyle
//    SET_BOX_COLOR     — light blue: BlueBox (the active player) and the player in use on the
//                        Player screen (text on it is black)
//    SET_BUTTON_COLOR  — blue: BlueBox's and player rows' outline and buttons
//    SCORE_COLOR_GOOD  — green: the matching rows on the Compare screen
//
//    chess.com (PLAN_chesscom-download):
//    CHESSCOM_API_BASE_URL     — chess.com's public player API; a player's archive list is
//                                <base><username>/games/archives
//    CHESSCOM_FETCH_TIMEOUT_MS — give up on a download after this long (K8: 15 s, as bridgequiz)
//
//    App updates (rs7-bridgequiz-native's names):
//    ANDROID_APK_URL           — fixed download of the newest live release — never change
//    GITHUB_LATEST_RELEASE_URL — GitHub's address of the newest release, read by the update banner
//
//    Analysis (game review and engine compare; rs7-chess's own values so the runs match):
//    ANALYSIS_HASH_MB — Stockfish Hash for an analysis run: 128, rs7-chess's STOCKFISH_HASH
//    ANALYSIS_THREADS — Stockfish Threads for an analysis run: 4 (was 1; faster, user
//                       2026-12-26). The Threads until one is chosen (then remembered)
//    MATE_CP          — rs7-chess's mate scale: mate in n is stored as ±(MATE_CP − n)
//    ANALYSIS_FROM_MOVE — Game review analyses from this move number on: 5, the From move
//                       rs7-chess types inline (Math.min(5, totalFullMoves)); named after its fromMove
//    STOCKFISH_BESTLINE_LENGTH — moves kept in gev_best_line: 5, rs7-chess's name and value
//    ANALYSIS_DEPTH_CHOICES — the Game review depth buttons (PLAN_game-review R7): 12 / 16 / 20 / 24
//    STOCKFISH_REANALYZE_DEFAULT_DEPTH — the Game Analysis depth until one is chosen (then the
//                             phone remembers it): 20, rs7-chess's name and value
//    ANALYSIS_THREADS_CHOICES — the Threads buttons: 1 / 2 / 4 / 6 (default ANALYSIS_THREADS;
//                             the choice is remembered and used by Game review and Compare)
//
//    Position Analysis (the position on the board; rs7-chess's names and values):
//    STOCKFISH_DEEP_ANALYSIS_DEPTH  — its Depth: 24 (always opens at this; not remembered)
//    STOCKFISH_DEEP_ANALYSIS_MULTIPV — its Lines: 3 (always opens at this; not remembered)
//    STOCKFISH_DEEP_ANALYSIS_LINES_CHOICES — the Lines buttons: 1–5, rs7-chess's Lines list
//    STOCKFISH_MIN_LINE_DEPTH — engine lines below this depth are not shown: 4, the value
//                             rs7-chess's startInfiniteAnalysis types inline (depth >= 4)
//    PLAYER_BAR_TOP_COLORS / PLAYER_BAR_BOTTOM_COLORS — the player bars above / below the board:
//                             rs7-chess's gray-600 / white / blue-400 / red-400 and green-50 /
//                             green-200 / gray-900 / blue-400 / red-600
//    ENGINE_LINE_PLAYED_COLORS — an engine line that is the game's move: rs7-chess's amber-50 /
//                             amber-300
//    ANALYZE_POSITION_BUTTON_COLOR — Analyze Position: rs7-chess's purple-600
//    STOCKFISH_BLUNDER_CP / _MISTAKE_CP / _INACCURACY_CP — a move losing more than this many cp
//                             (from the mover's side) is a blunder / mistake / inaccuracy:
//                             200 / 100 / 50, rs7-chess's values and names
//    CLASSIFICATION_SQUARE_COLORS — the colour of each badge, on the board's squares and in the
//                             move list: rs7-chess's values and name
//    LAST_MOVE_SQUARE_COLOR — the from / to squares of the move just played, when it has no
//                             badge colour: rs7-chess's value
//    BEST_MOVE_ARROW_COLOR  — the arrow for the engine's best move in the position on the board:
//                             green, rs7-chess's position page
//    CLASSIFICATION_BADGE_COLORS — the analysis panel's count badges: background and text,
//                             rs7-chess's red-500 / orange-500 / yellow-400 with white / white /
//                             black text
//    STOP_BUTTON_COLOR      — the analysis Stop button: rs7-chess's red-500
//    ANALYSIS_PROGRESS_COLOR — the analysis progress bar: rs7-chess's blue-500
//    CLASSIFICATION_TEXT_COLORS — the move table's move text per badge: rs7-chess MoveTree_shared's
//                             red-600 / orange-500 / yellow-600 / blue-600 (good), same name
//    MOVE_UNANALYSED_COLOR  — a move with no analysis: rs7-chess's gray-700
//    MOVE_ACTIVE_COLOR      — the current move's background: rs7-chess's green-200
//    MOVE_ANNOTATION_COLOR  — the ?? / ? / ?! after a move: rs7-chess's blue-500
//    EVAL_NEGATIVE_COLOR / EVAL_POSITIVE_COLOR — an Eval cell's score: red-600 below 0,
//                             gray-900 otherwise (rs7-chess evalColor)
//    EVAL_DEPTH_COLOR       — the (depth) after a score: rs7-chess's gray-400
//    VARIATION_COLORS       — a variation: its moves and the "Variation" label (rs7-chess's
//                             blue-600), its line's background (gray-50) and left edge (blue-300)
//    MOVE_TABLE_ROW_HEIGHT  — a Moves table row's height
//    TABLET_MIN_SHORT_SIDE  — a screen whose shorter side is at least this (dp) is a tablet
//                             (Android's sw600dp); a phone gets the reduced layout
//    APP_BUTTON_SIZES       — AppButton's padding and font: smaller on a phone, the original
//                             12 / 14 / 16 on a tablet (passed to MyButton's size)
//    APP_BUTTON_DISABLED_COLOR — grey: a disabled AppButton or player-row button, solid (MyButton's
//                             disabledBackgroundColor); also the chosen value in ChoiceButtons
//    GAME_BOARD_SIZE        — the tablet's board is never bigger than this (dp): 480, the size
//                             rs7-chess's game board types inline (ChessBoardView_shared
//                             boardStyle '480px'); the phone's board is full width
//
//    Games list, filters and Rating Graph (rs7-chess's names and values):
//    INCLUDED_TIME_CLASSES_Player / TIME_CLASSES_Player / getPlayerTimeClasses — the time classes
//                             the Rating Graph offers, per player
//    DEFAULT_DATE_FROM_Player — the From date until one is set; also how far back the history
//                             button downloads
//    DEFAULT_GRAPH_LIMIT / _GRANULARITY / _TIME_CLASS — the Rating Graph's Records (0 = All),
//                             Granularity and Time to start with
//    GRAPH_LIMIT_OPTIONS, OPTIONS_COLOR, OPTIONS_TIME_CLASS, OPTIONS_RESULT, OPTIONS_TERMINATION —
//                             the filters' choices
//    GAME_LIST_ROWS_DEFAULT_Player / GAME_LIST_ROWS_OPTIONS_Player — games per page
//    PLACEHOLDER_TEXT_FILTER — the hint in an empty text filter
//    GLOBAL_FILTER_BORDER_COLOR — purple-400: the outline of a filter shared by every screen
//                             (rs7-chess's GLOBAL_FILTER_BORDER_CLASS)
//    GAME_LIST_COLUMN_WIDTHS — the games table's column widths (dp)
//    RESULT_COLORS / OPP_RATING_COLORS — green-600 / red-600 / gray-500 for the result; the
//                             opponent's rating red-500 when a weaker player won, blue-500 when a
//                             stronger one lost
//    PLAYER_COLORS / GRAPH_HEIGHT / GRAPH_GRID_COLOR — the Rating Graph's lines, height and grid
//    GRAPH_FILTER_WIDTH / GRAPH_PLAYER_FILTER_WIDTH — the Rating Graph's dropdowns (dp), and its
//                             wider Player dropdown
//    FILTER_BUTTON_SIZE / FILTER_PENDING_COLOR — the filter buttons; red-500 while a changed
//                             filter waits for Refresh
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test constants
//    2026-12-23 — start position replaced by the position after move 5 of the same game (E-R0b)
//    2026-12-24 — removed ENGINE_WEB_PAGE_URL (WASM engine dropped) and the NNUE_* network
//                 download constants (the native engine's networks are built in, test item 4)
//    2026-12-24 — look constants copied from rs7-bridgequiz-native (APP_BAR_COLOR lime green);
//                 CHESSCOM_API_BASE_URL and CHESSCOM_FETCH_TIMEOUT_MS added
//    2026-12-24 — COMPARE_HASH_MB, COMPARE_THREADS and MATE_CP added (engine compare)
//    2026-12-25 — COMPARE_HASH_MB / COMPARE_THREADS renamed ANALYSIS_HASH_MB / ANALYSIS_THREADS
//                 (same values, used by game review too); ANALYSIS_DEPTH_CHOICES,
//                 ANALYSIS_DEPTH_DEFAULT, the STOCKFISH_*_CP limits and
//                 CLASSIFICATION_SQUARE_COLORS added (PLAN_game-review); LAST_MOVE_SQUARE_COLOR
//                 added
//    2026-12-25 — CLASSIFICATION_BADGE_COLORS, STOP_BUTTON_COLOR and ANALYSIS_PROGRESS_COLOR
//                 added (PLAN_analysis-panel)
//    2026-12-26 — ANALYSIS_THREADS 1 → 4; ANALYSIS_FROM_MOVE 5, STOCKFISH_BESTLINE_LENGTH 5 and
//                 the move table colours added
//                 (PLAN_analysis-start-move)
//    2026-12-26 — ANALYSIS_DEPTH_DEFAULT (16) replaced by STOCKFISH_REANALYZE_DEFAULT_DEPTH (20);
//                 ANALYSIS_THREADS_CHOICES, the Position Analysis values and the player bar /
//                 engine line colours added (PLAN_analysis-board)
//    2026-12-26 — MOVE_TABLE_ROW_HEIGHT (30) and MOVE_TABLE_MIN_ROWS (6) added
//                 (PLAN_phone-test-1-0-10)
//    2026-12-28 — TABLET_MIN_SHORT_SIDE (600) and APP_BUTTON_SIZES added; MOVE_TABLE_MIN_ROWS now
//                 for the upright tablet only (PLAN_phone-test-1-0-11)
//    2026-12-28 — GAME_BOARD_SIZE (480) added: the tablet board, as rs7-chess; MOVE_TABLE_MIN_ROWS
//                 removed (the tablet no longer shrinks the board) (PLAN_phone-test-1-0-12)
//    2026-12-29 — APP_BAR_TEST_COLOR, APP_BAR_HEIGHT, AUTHOR_COLOR, APP_PALE_COLOR and ROW_COLOR
//                 removed: the components moved to rs7-shared-native, whose defaults are the
//                 same values (PLAN_use-shared-native)
//    2026-12-30 — DATABASE_NAME ('rs7chess.db') and SCHEMA_STEPS (empty) added
//                 (PLAN_use-shared-native)
//    2026-12-30 — APP_BUTTON_DISABLED_COLOR ('#6b7280', was typed in AppButton and PlayerRow)
//                 added (PLAN_shared-1-0-5-my-components)
//    2026-12-30 — SCHEMA_STEPS 1 and 2 (the FEN store), MIN_ANALYSIS_MOVE_Player and
//                 VARIATION_COLORS added (PLAN_move-pieces-analyse-variations)
//    2026-12-30 — ANDROID_APK_URL, GITHUB_LATEST_RELEASE_URL and BEST_MOVE_ARROW_COLOR added
//                 (PLAN_games-analysis-app S30, G10)
//    2026-12-30 — SCHEMA_STEPS 3 (tgd_gamesdecon), and the games list, filter and Rating Graph
//                 values added (PLAN_games-analysis-app T)
//    2026-12-31 — GRAPH_FILTER_WIDTH (130) and GRAPH_PLAYER_FILTER_WIDTH (150) added; the games
//                 table's Color, Time and Result columns 96, were 76 / 76 / 68, for the shared
//                 MySelect (PLAN_games-analysis-app U3)
//==============================================================================================

import type { SchemaStep } from 'rs7-shared-native/structures'

export const ENGINE_TEST_POSITIONS = [
  { label: 'After move 5 (stricade v 1guyk)', fen: 'rnb1kb1r/pp2pppp/2p2n2/q7/8/2N3P1/PPPP1PBP/R1BQK1NR w KQkq - 2 6' },
  { label: 'Middlegame (stricade v 1guyk)', fen: 'r1bq1rk1/1p1n1ppp/2p1pn2/8/N1P1N3/P2P2P1/1P3PBP/1R1Q1RK1 b - - 0 15' }
] as const

export const ENGINE_TEST_DEPTH = 20
export const ENGINE_DEFAULT_THREADS = 1

export const TEST_BUILD = __DEV__ || process.env.EXPO_PUBLIC_DISTRIBUTION === 'test'

export const DATABASE_NAME = 'rs7chess.db'
export const SCHEMA_STEPS: SchemaStep[] = [
  {
    step: 1,
    description: 'tpos_positions',
    sql: `CREATE TABLE tpos_positions (
      pos_id INTEGER PRIMARY KEY AUTOINCREMENT,
      pos_fen TEXT NOT NULL UNIQUE,
      pos_reached INTEGER DEFAULT 0,
      pos_color TEXT,
      pos_move_num INTEGER
    )`
  },
  {
    step: 2,
    description: 'tpose_positions_eval',
    sql: `CREATE TABLE tpose_positions_eval (
      pose_pos_id INTEGER NOT NULL PRIMARY KEY,
      pose_cp INTEGER,
      pose_depth INTEGER,
      pose_best_move TEXT
    )`
  },
  {
    step: 3,
    description: 'tgd_gamesdecon',
    sql: `CREATE TABLE tgd_gamesdecon (
      gd_gdid INTEGER PRIMARY KEY,
      gd_white_username TEXT NOT NULL,
      gd_black_username TEXT NOT NULL,
      gd_white_rating INTEGER NOT NULL,
      gd_black_rating INTEGER NOT NULL,
      gd_player TEXT NOT NULL,
      gd_player_color TEXT NOT NULL,
      gd_player_result TEXT NOT NULL,
      gd_opponent_username TEXT NOT NULL,
      gd_opponent_rating INTEGER NOT NULL,
      gd_time_class TEXT NOT NULL,
      gd_time_control TEXT,
      gd_is_rated INTEGER NOT NULL DEFAULT 1,
      gd_termination TEXT,
      gd_end_time INTEGER NOT NULL,
      gd_eco_code TEXT,
      gd_opening_name TEXT,
      gd_game_url TEXT,
      gd_opening_moves TEXT,
      gd_chesscom_uuid TEXT
    );
    CREATE UNIQUE INDEX idx_tgd_chesscom_uuid ON tgd_gamesdecon (gd_chesscom_uuid);
    CREATE INDEX idx_tgd_end_time ON tgd_gamesdecon (gd_end_time DESC);
    CREATE INDEX idx_tgd_player ON tgd_gamesdecon (gd_player)`
  }
]
export const GAMES_INSERT_CHUNK_SIZE = 100
export const MIN_ANALYSIS_MOVE_Player = 4

export const APP_BAR_COLOR = '#4d7c0f'

export const APP_FONTS = {
  regular: 'SourceSans3_400Regular',
  bold: 'SourceSans3_700Bold',
  boldItalic: 'SourceSans3_700Bold_Italic'
} as const

export const SET_BOX_COLOR = '#BFDBFE'
export const SET_BUTTON_COLOR = '#1d4ed8'

export const SCORE_COLOR_GOOD = '#15803d'

export const CHESSCOM_API_BASE_URL = 'https://api.chess.com/pub/player/'

export const CHESSCOM_FETCH_TIMEOUT_MS = 15000

export const ANDROID_APK_URL = 'https://github.com/richardstuart007/rs7-chess-native/releases/latest/download/rs7Chess.apk'
export const GITHUB_LATEST_RELEASE_URL = 'https://api.github.com/repos/richardstuart007/rs7-chess-native/releases/latest'

export const ANALYSIS_HASH_MB = 128
export const ANALYSIS_THREADS = 4
export const MATE_CP = 10000

export const ANALYSIS_FROM_MOVE = 5

export const STOCKFISH_BESTLINE_LENGTH = 5

export const ANALYSIS_DEPTH_CHOICES = [12, 16, 20, 24] as const
export const STOCKFISH_REANALYZE_DEFAULT_DEPTH = 20
export const ANALYSIS_THREADS_CHOICES = [1, 2, 4, 6] as const

export const STOCKFISH_DEEP_ANALYSIS_DEPTH = 24
export const STOCKFISH_DEEP_ANALYSIS_MULTIPV = 3
export const STOCKFISH_DEEP_ANALYSIS_LINES_CHOICES = [1, 2, 3, 4, 5] as const
export const STOCKFISH_MIN_LINE_DEPTH = 4

export const PLAYER_BAR_TOP_COLORS = { background: '#4b5563', text: '#ffffff', rating: '#60a5fa', score: '#f87171' }
export const PLAYER_BAR_BOTTOM_COLORS = { background: '#f0fdf4', border: '#bbf7d0', text: '#111827', rating: '#60a5fa', score: '#dc2626' }
export const ENGINE_LINE_PLAYED_COLORS = { background: '#fffbeb', border: '#fcd34d' }
export const ANALYZE_POSITION_BUTTON_COLOR = '#9333ea'

export const STOCKFISH_BLUNDER_CP = 200
export const STOCKFISH_MISTAKE_CP = 100
export const STOCKFISH_INACCURACY_CP = 50

export const CLASSIFICATION_SQUARE_COLORS: Record<string, string> = {
  blunder: 'rgba(239, 68, 68, 0.6)',
  mistake: 'rgba(249, 115, 22, 0.6)',
  inaccuracy: 'rgba(234, 179, 8, 0.5)'
}

export const CLASSIFICATION_BADGE_COLORS = {
  blunder: { background: '#ef4444', text: '#ffffff' },
  mistake: { background: '#f97316', text: '#ffffff' },
  inaccuracy: { background: '#facc15', text: '#000000' }
}

export const STOP_BUTTON_COLOR = '#ef4444'
export const ANALYSIS_PROGRESS_COLOR = '#3b82f6'

export const BEST_MOVE_ARROW_COLOR = 'green'
export const LAST_MOVE_SQUARE_COLOR = 'rgba(255, 255, 0, 0.3)'

export const CLASSIFICATION_TEXT_COLORS: Record<string, string> = {
  blunder: '#dc2626',
  mistake: '#f97316',
  inaccuracy: '#ca8a04',
  good: '#2563eb'
}
export const MOVE_UNANALYSED_COLOR = '#374151'
export const MOVE_ACTIVE_COLOR = '#bbf7d0'
export const MOVE_ANNOTATION_COLOR = '#3b82f6'
export const VARIATION_COLORS = { text: '#2563eb', background: '#f9fafb', border: '#93c5fd' }
export const MOVE_TABLE_ROW_HEIGHT = 30
export const TABLET_MIN_SHORT_SIDE = 600
export const GAME_BOARD_SIZE = 480
export const APP_BUTTON_SIZES = {
  phone: { paddingVertical: 6, paddingHorizontal: 10, fontSize: 14 },
  tablet: { paddingVertical: 12, paddingHorizontal: 14, fontSize: 16 }
} as const
export const APP_BUTTON_DISABLED_COLOR = '#6b7280'
export const EVAL_NEGATIVE_COLOR = '#dc2626'
export const EVAL_POSITIVE_COLOR = '#111827'
export const EVAL_DEPTH_COLOR = '#9ca3af'

export const INCLUDED_TIME_CLASSES_Player = ['blitz', 'rapid']
export const TIME_CLASSES_Player: Record<string, string[]> = {
  stricade: ['blitz'],
  astarrboy: ['blitz', 'rapid']
}
export const DEFAULT_DATE_FROM_Player = '2024-01-01'
export const DEFAULT_GRAPH_LIMIT = 0
export const DEFAULT_GRAPH_GRANULARITY = 'week'
export const DEFAULT_GRAPH_TIME_CLASS = 'blitz'
export const GRAPH_LIMIT_OPTIONS = [
  { value: '1000', label: '1,000' },
  { value: '10000', label: '10,000' },
  { value: '0', label: 'All' }
]
export const OPTIONS_COLOR = [{ value: '', label: 'All' }, { value: 'white', label: 'white' }, { value: 'black', label: 'black' }]
export const OPTIONS_TIME_CLASS = [{ value: '', label: 'All' }, { value: 'blitz', label: 'blitz' }, { value: 'rapid', label: 'rapid' }]
export const OPTIONS_RESULT = [
  { value: '', label: 'All' },
  { value: 'win', label: 'win' },
  { value: 'loss', label: 'loss' },
  { value: 'draw', label: 'draw' }
]
export const OPTIONS_TERMINATION = [
  'Resignation',
  'Checkmate',
  'Time',
  'Repetition',
  'Agreement',
  'Stalemate',
  'Insufficient',
  '50 Moves',
  'Timeout',
  'Abandoned'
]
export const GAME_LIST_ROWS_DEFAULT_Player = 20
export const GAME_LIST_ROWS_OPTIONS_Player = [10, 15, 20, 50] as const
export const PLACEHOLDER_TEXT_FILTER = 'Filter...'
export const GLOBAL_FILTER_BORDER_COLOR = '#c084fc'
export const GAME_LIST_COLUMN_WIDTHS = {
  number: 44,
  player: 100,
  date: 112,
  gdid: 116,
  color: 96,
  timeClass: 96,
  opponent: 150,
  opponentRating: 124,
  myRating: 72,
  result: 96,
  termination: 116,
  opening: 280,
  eco: 60,
  action: 84
} as const
export const RESULT_COLORS: Record<string, string> = { win: '#16a34a', loss: '#dc2626', draw: '#6b7280' }
export const OPP_RATING_COLORS = { lostToWeaker: '#ef4444', beatStronger: '#3b82f6' }
export const PLAYER_COLORS = ['#2563eb', '#dc2626', '#16a34a', '#9333ea']
export const GRAPH_HEIGHT = 300
export const GRAPH_GRID_COLOR = '#f0f0f0'
export const GRAPH_FILTER_WIDTH = 130
export const GRAPH_PLAYER_FILTER_WIDTH = 150
export const FILTER_BUTTON_SIZE = { paddingVertical: 6, paddingHorizontal: 10, fontSize: 13, minHeight: 36 } as const
export const FILTER_PENDING_COLOR = '#ef4444'

//----------------------------------------------------------------------------------
//  getPlayerTimeClasses — per-player allowed time classes, falls back to the global default
//  Params:  player — the player's username
//  Returns: the player's time classes, or INCLUDED_TIME_CLASSES_Player when there is no override
//----------------------------------------------------------------------------------
export function getPlayerTimeClasses(player: string): string[] {
  const timeClasses = TIME_CLASSES_Player[player.toLowerCase()] ?? INCLUDED_TIME_CLASSES_Player
  return timeClasses
}
