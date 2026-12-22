//==============================================================================================
//  1) DESCRIPTION
//    The project's single constants file — every tunable value.
//
//    Engine test (PLAN_offline-chess-app section E):
//    ENGINE_TEST_POSITIONS  — the two agreed test positions (E-T4): the start position and a
//                             middlegame from stricade vs 1guyk (gd_gdid 75729, after ply 30)
//    ENGINE_TEST_DEPTH      — agreed search depth for the comparison (E-T4): 20
//    ENGINE_DEFAULT_THREADS — the Threads value the screen starts with: 1, Stockfish's own default
//                             (the native engine can use more; the WebView engine is single-thread)
//
//    Native engine (route a, dawikk-stockfish) network files:
//    NNUE_BASE_URL       — where the networks are downloaded from on first use (Stockfish's own
//                          file server; the same address the package's build uses)
//    NNUE_BIG_FILENAME   — the big network (about 109 MB)
//    NNUE_SMALL_FILENAME — the small network (about 3.4 MB)
//    NNUE_FOLDER         — folder in the app's document storage that holds them
//
//    WebView engine (route b):
//    ENGINE_WEB_PAGE_URL — the engine host page inside the APK (copied there by app.config.ts)
//
//    TEST_BUILD — true when running locally from the PC (__DEV__) and in the test build (eas.json
//                 `test` profile sets EXPO_PUBLIC_DISTRIBUTION='test')
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test constants
//==============================================================================================

export const ENGINE_TEST_POSITIONS = [
  { label: 'Start position', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' },
  { label: 'Middlegame (stricade v 1guyk)', fen: 'r1bq1rk1/1p1n1ppp/2p1pn2/8/N1P1N3/P2P2P1/1P3PBP/1R1Q1RK1 b - - 0 15' }
] as const

export const ENGINE_TEST_DEPTH = 20
export const ENGINE_DEFAULT_THREADS = 1

export const NNUE_BASE_URL = 'https://data.stockfishchess.org/nn/'
export const NNUE_BIG_FILENAME = 'nn-c0ae49f08b40.nnue'
export const NNUE_SMALL_FILENAME = 'nn-37f18f62d772.nnue'
export const NNUE_FOLDER = 'nnue'

export const ENGINE_WEB_PAGE_URL = 'file:///android_asset/engine/index.html'

export const TEST_BUILD = __DEV__ || process.env.EXPO_PUBLIC_DISTRIBUTION === 'test'
