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
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test constants
//    2026-12-23 — start position replaced by the position after move 5 of the same game (E-R0b)
//    2026-12-24 — removed ENGINE_WEB_PAGE_URL (WASM engine dropped) and the NNUE_* network
//                 download constants (the native engine's networks are built in, test item 4)
//==============================================================================================

export const ENGINE_TEST_POSITIONS = [
  { label: 'After move 5 (stricade v 1guyk)', fen: 'rnb1kb1r/pp2pppp/2p2n2/q7/8/2N3P1/PPPP1PBP/R1BQK1NR w KQkq - 2 6' },
  { label: 'Middlegame (stricade v 1guyk)', fen: 'r1bq1rk1/1p1n1ppp/2p1pn2/8/N1P1N3/P2P2P1/1P3PBP/1R1Q1RK1 b - - 0 15' }
] as const

export const ENGINE_TEST_DEPTH = 20
export const ENGINE_DEFAULT_THREADS = 1

export const TEST_BUILD = __DEV__ || process.env.EXPO_PUBLIC_DISTRIBUTION === 'test'
