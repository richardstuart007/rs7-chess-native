//==============================================================================================
//  1) DESCRIPTION
//    truncateFen — the 4 positional fields of a FEN (piece placement, side to move, castling, en
//    passant); the halfmove clock and move number are dropped, as they don't make two positions
//    different. The form of tpos_positions.pos_fen. Copied from rs7-chess src/lib/fen.ts.
//
//    Parameters:
//      fen — a FEN (6 fields, or already 4)
//
//    Returns:
//      its first four fields
//
//  3) CHANGE HISTORY
//    2026-12-30 — new: copied from rs7-chess (PLAN_move-pieces-analyse-variations B2)
//==============================================================================================

export function truncateFen(fen: string): string {
  const result = fen.split(' ').slice(0, 4).join(' ')
  return result
}
