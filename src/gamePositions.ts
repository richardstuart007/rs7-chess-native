//==============================================================================================
//  1) DESCRIPTION
//    gamePositions — a chess.com game read with chess.js (PLAN_game-review step 4): its moves and
//    the positions the engine searches, plus the game's id for its analysis file.
//
//    Exports:
//      readGamePlies  — the game's moves (GamePly) and its start position, from the PGN
//      gamePositionFens — the N + 1 positions for N moves: the start, then after each move
//      gameIdFromUrl  — the game number at the end of its chess.com url (R9)
//
//  2) NOTES
//    Mirrors rs7-chess (chess.js 1.4.0): loadPgn, then history({ verbose: true }), whose moves
//    carry the FEN before and after. chess.com's clock comments ({[%clk …]}) are read as
//    comments and ignored. Positions are full six-field FENs.
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review (PLAN_game-review)
//==============================================================================================

import { Chess } from 'chess.js'
import { write_logging } from 'rs7-shared-native/write_logging'

import type { GamePly } from '@/types'

export type GamePlies = {
  startFen: string
  plies: GamePly[]
}

//----------------------------------------------------------------------------------
//  readGamePlies — the game's moves from its PGN
//  Params:  pgn — the game's PGN, as chess.com sends it
//  Returns: the start position and one GamePly per move; null when the PGN can't be read
//----------------------------------------------------------------------------------
export function readGamePlies(pgn: string): GamePlies | null {
  try {
    const chess = new Chess()
    chess.loadPgn(pgn)
    const moves = chess.history({ verbose: true })
    const startFen = moves[0]?.before ?? chess.fen()
    const plies: GamePly[] = moves.map((move, index) => ({
      gev_ply: index,
      gev_san: move.san,
      from: move.from,
      to: move.to,
      gev_fen_after: move.after
    }))
    const gamePlies: GamePlies = { startFen, plies }
    return gamePlies
  } catch (error) {
    write_logging({
      lg_caller: 'gamePositions',
      lg_functionname: 'readGamePlies',
      lg_msg: 'Game moves not read: ' + (error as Error).message,
      lg_severity: 'E'
    })
    return null
  }
}

//----------------------------------------------------------------------------------
//  gamePositionFens — the positions the engine searches, as rs7-chess did
//  Params:  gamePlies — the game's moves
//  Returns: index 0 = the start position, index n = the position after gev_ply n − 1
//----------------------------------------------------------------------------------
export function gamePositionFens(gamePlies: GamePlies): string[] {
  const fens = [gamePlies.startFen, ...gamePlies.plies.map(ply => ply.gev_fen_after)]
  return fens
}

//----------------------------------------------------------------------------------
//  gameIdFromUrl — the game's number, the last part of its chess.com url
//  Params:  url — e.g. 'https://www.chess.com/game/live/123456789'
//  Returns: 123456789; null when the url doesn't end in a number
//----------------------------------------------------------------------------------
export function gameIdFromUrl(url: string): number | null {
  const lastPart = url.split('/').filter(part => part !== '').pop() ?? ''
  const isNumber = /^\d+$/.test(lastPart)
  const gameId = isNumber ? Number(lastPart) : null
  return gameId
}
