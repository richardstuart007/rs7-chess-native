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
//    Look (copied from rs7-bridgequiz-native, PLAN_chesscom-download):
//    APP_BAR_COLOR     — lime green (the project's VS Code colour): the top bar with the app name,
//                        and ListBox's outline
//    APP_BAR_TEST_COLOR — dark red: the top bar in the test build (TEST_BUILD), so it can't be
//                        mistaken for the real app
//    APP_BAR_HEIGHT    — height of that top bar (AppBar), not counting the phone's status strip;
//                        also the size of its back arrow's tap area
//    AUTHOR_COLOR      — clearer dark green: a ListBox's heading
//    APP_PALE_COLOR    — pale green: ListBox's background
//    ROW_COLOR         — butter yellow: the rows in a ListBox (text is black)
//    APP_FONTS         — the app's own font, Source Sans 3, loaded in _layout.tsx: regular, bold
//                        and bold italic. One family per style, so never combine them with
//                        fontWeight or fontStyle
//    SET_BOX_COLOR     — light blue: BlueBox (the active player) and the player in use on the
//                        Player screen (text on it is black)
//    SET_BUTTON_COLOR  — blue: BlueBox's and player rows' outline and buttons
//    SCORE_COLOR_GOOD / _FAIR / _POOR — green / amber / red: the Win / Draw / Loss badges
//
//    chess.com (PLAN_chesscom-download):
//    CHESSCOM_API_BASE_URL     — chess.com's public player API; a player's archive list is
//                                <base><username>/games/archives
//    CHESSCOM_FETCH_TIMEOUT_MS — give up on a download after this long (K8: 15 s, as bridgequiz)
//
//    Engine compare (PLAN_engine-compare P4 / P5, rs7-chess's own values so the runs match):
//    COMPARE_HASH_MB — Stockfish Hash for the compare run: 128, rs7-chess's STOCKFISH_HASH
//    COMPARE_THREADS — Stockfish Threads for the compare run: 1
//    MATE_CP         — rs7-chess's mate scale: mate in n is stored as ±(MATE_CP − n)
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test constants
//    2026-12-23 — start position replaced by the position after move 5 of the same game (E-R0b)
//    2026-12-24 — removed ENGINE_WEB_PAGE_URL (WASM engine dropped) and the NNUE_* network
//                 download constants (the native engine's networks are built in, test item 4)
//    2026-12-24 — look constants copied from rs7-bridgequiz-native (APP_BAR_COLOR lime green);
//                 CHESSCOM_API_BASE_URL and CHESSCOM_FETCH_TIMEOUT_MS added
//    2026-12-24 — COMPARE_HASH_MB, COMPARE_THREADS and MATE_CP added (engine compare)
//==============================================================================================

export const ENGINE_TEST_POSITIONS = [
  { label: 'After move 5 (stricade v 1guyk)', fen: 'rnb1kb1r/pp2pppp/2p2n2/q7/8/2N3P1/PPPP1PBP/R1BQK1NR w KQkq - 2 6' },
  { label: 'Middlegame (stricade v 1guyk)', fen: 'r1bq1rk1/1p1n1ppp/2p1pn2/8/N1P1N3/P2P2P1/1P3PBP/1R1Q1RK1 b - - 0 15' }
] as const

export const ENGINE_TEST_DEPTH = 20
export const ENGINE_DEFAULT_THREADS = 1

export const TEST_BUILD = __DEV__ || process.env.EXPO_PUBLIC_DISTRIBUTION === 'test'

export const APP_BAR_COLOR = '#4d7c0f'
export const APP_BAR_TEST_COLOR = '#8B1E1E'
export const APP_BAR_HEIGHT = 44
export const AUTHOR_COLOR = '#166534'
export const APP_PALE_COLOR = '#E3EDE6'
export const ROW_COLOR = '#FFF4CC'

export const APP_FONTS = {
  regular: 'SourceSans3_400Regular',
  bold: 'SourceSans3_700Bold',
  boldItalic: 'SourceSans3_700Bold_Italic'
} as const

export const SET_BOX_COLOR = '#BFDBFE'
export const SET_BUTTON_COLOR = '#1d4ed8'

export const SCORE_COLOR_GOOD = '#15803d'
export const SCORE_COLOR_FAIR = '#b45309'
export const SCORE_COLOR_POOR = '#b91c1c'

export const CHESSCOM_API_BASE_URL = 'https://api.chess.com/pub/player/'

export const CHESSCOM_FETCH_TIMEOUT_MS = 15000

export const COMPARE_HASH_MB = 128
export const COMPARE_THREADS = 1
export const MATE_CP = 10000
