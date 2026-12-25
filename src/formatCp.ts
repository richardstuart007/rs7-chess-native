//==============================================================================================
//  1) DESCRIPTION
//    formatCp — a centipawn value as pawns to 2 decimal places, with an explicit + / − sign,
//    and mate-in-N for mate-scaled scores. Copied exactly from rs7-chess src/lib/formatCp.ts
//    (agreed in PLAN_game-review), its 10000 replaced by the same value's constant MATE_CP.
//
//    Parameters:
//      cp — the centipawn value
//
//    Returns:
//      the score text, e.g. '+1.25', '-0.40', 'M3', '-M2'
//
//  2) NOTES
//    As rs7-chess, mate is shown only for |cp| ≥ MATE_CP; a stored mate in 3 (9997) shows as
//    +99.97 (rs7-chess behaviour, kept on purpose: "Copy rs7-chess exactly").
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: copied from rs7-chess for the move table (PLAN_analysis-start-move)
//==============================================================================================

import { MATE_CP } from '@/constants'

export function formatCp(cp: number): string {
  if (Math.abs(cp) >= MATE_CP) {
    const result = cp > 0 ? `M${MATE_CP - cp}` : `-M${MATE_CP + cp}`
    return result
  }
  const val = (cp / 100).toFixed(2)
  const result = cp > 0 ? `+${val}` : val
  return result
}
