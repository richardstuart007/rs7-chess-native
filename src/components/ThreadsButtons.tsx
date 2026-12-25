//==============================================================================================
//  1) DESCRIPTION
//    ThreadsButtons — the engine Threads choice: one button per ANALYSIS_THREADS_CHOICES value
//    (1 / 2 / 4 / 6), the chosen one shown grey (PLAN_analysis-board T1). A copy of DepthButtons.
//
//    Parameters:
//      threads         — the Threads chosen
//      onThreadsChange — called with the Threads tapped
//
//  2) NOTES
//    A ChoiceButtons row labelled 'Threads'.
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: Threads buttons (PLAN_analysis-board T1)
//==============================================================================================

import ChoiceButtons, { type Choice } from '@/components/ChoiceButtons'
import { ANALYSIS_THREADS_CHOICES } from '@/constants'

type Props = {
  threads: number
  onThreadsChange: (threads: number) => void
}

export default function ThreadsButtons(props: Props) {
  const { threads, onThreadsChange } = props

  const threadsChoices: Choice<number>[] = ANALYSIS_THREADS_CHOICES.map(choice => ({ value: choice, text: String(choice) }))

  return <ChoiceButtons label='Threads' choices={threadsChoices} chosen={threads} onChoose={onThreadsChange} />
}
