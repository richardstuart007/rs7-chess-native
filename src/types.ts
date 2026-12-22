//==============================================================================================
//  1) DESCRIPTION
//    Shared types for the engine test.
//
//    EngineLink    — a running engine, whichever route: send a UCI command, and subscribe to its
//                    output lines (subscribe returns the unsubscribe function)
//    SearchReadout — what one search shows on screen: depth reached, score (from the side to
//                    move), best move, engine speed, the engine's own time and the wall time
//                    from 'go' to 'bestmove', plus a status text
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//==============================================================================================

export type EngineLink = {
  send: (command: string) => void
  subscribe: (onLine: (line: string) => void) => () => void
}

export type SearchReadout = {
  depth: number | null
  scoreText: string | null
  bestMove: string | null
  nps: number | null
  engineTimeMs: number | null
  wallTimeMs: number | null
  status: string
}
