//==============================================================================================
//  1) DESCRIPTION
//    snapshotRemote — downloads rs7-chess's published snapshot from Cloudflare R2
//    (SNAPSHOT_BASE_URL). Called only when the user taps Sync now.
//
//    Exports:
//      downloadSnapshotDb — downloads the snapshot's SQLite file (SNAPSHOT_DB_FILENAME) into a
//                           file on the tablet
//
//  2) NOTES
//    The download itself is rs7-shared-native's file_download: straight to the tablet's storage, a
//    readable error instead of a throw, the reason in the log, and nothing left behind when it fails.
//    Here are only this app's own values: the address, SNAPSHOT_FETCH_TIMEOUT_MS, SNAPSHOT_MAXBYTES
//    and the texts. The caller (snapshotStore) checks the file before it is used.
//
//  3) CHANGE HISTORY
//    2027-01-01 — new: copied from rs7-bridge-tracker-native (PLAN_games-analysis-app Z10)
//    2027-01-01 — downloads with rs7-shared-native's file_download; a file that is too large is
//                 stopped as soon as that is known (PLAN_tablet-test-1-0-19 A3)
//==============================================================================================

import type { File } from 'expo-file-system'
import { file_download } from 'rs7-shared-native/file_download'

import { SNAPSHOT_BASE_URL, SNAPSHOT_DB_FILENAME, SNAPSHOT_FETCH_TIMEOUT_MS, SNAPSHOT_MAXBYTES } from '@/constants'
import type { CheckResult } from '@/gameCheck'

const BYTES_PER_MB = 1024 * 1024
const NOT_DOWNLOADED_ERROR = 'The games could not be downloaded. Check your internet connection and try again.'

//----------------------------------------------------------------------------------
//  downloadSnapshotDb — downloads the snapshot file
//  Params:  destination — the file to write (replaced if it is there)
//           onProgress  — called with a text for the user as the download goes on
//  Returns: ok, or a readable error
//----------------------------------------------------------------------------------
export async function downloadSnapshotDb(destination: File, onProgress: (text: string) => void): Promise<CheckResult<null>> {
  let shownText = ''

  //
  //  Told many times a second: the text is passed on only when it changes
  //
  function showProgress({ bytesWritten, totalBytes }: { bytesWritten: number; totalBytes: number }): void {
    const text = progressText(bytesWritten, totalBytes)
    if (text === shownText) return
    shownText = text
    onProgress(text)
  }

  const downloaded = await file_download({
    url: SNAPSHOT_BASE_URL + encodeURIComponent(SNAPSHOT_DB_FILENAME),
    destination,
    timeoutMs: SNAPSHOT_FETCH_TIMEOUT_MS,
    maxBytes: SNAPSHOT_MAXBYTES,
    errorMessage: NOT_DOWNLOADED_ERROR,
    caller: 'snapshotRemote',
    onProgress: showProgress
  })
  const result: CheckResult<null> = downloaded.ok
    ? { ok: true, data: null }
    : { ok: false, error: downloaded.error ?? NOT_DOWNLOADED_ERROR }
  return result
}

//----------------------------------------------------------------------------------
//  progressText — how far the download is
//  Params:  bytesWritten — bytes received
//           totalBytes   — the file's size, or below 1 when not known
//  Returns: e.g. 'Downloading 40 of 119 MB…'
//----------------------------------------------------------------------------------
function progressText(bytesWritten: number, totalBytes: number): string {
  const doneMb = Math.floor(bytesWritten / BYTES_PER_MB)
  const totalMb = Math.round(totalBytes / BYTES_PER_MB)
  const text = totalBytes > 0 ? `Downloading ${doneMb} of ${totalMb} MB…` : `Downloading ${doneMb} MB…`
  return text
}
