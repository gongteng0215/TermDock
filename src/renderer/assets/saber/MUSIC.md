# Saber music

`saber-knight-pride.mp3` is the audio from the MP4 supplied by the user for this
feature. The source MP4 is unchanged and is not included in the application.

- Display title: 騎士王の誇り · 骑士王的荣耀 (from the user's filename).
- Input audio: AAC, 48 kHz, stereo, approximately 216.6 kb/s.
- Input duration: 142.08 seconds.
- Output: MP3, libmp3lame, 192 kb/s, original sample rate/channel count.
- Size: 3,411,143 bytes.
- SHA-256: `8cd47dc8abd82cd7bcc68c1e8a53d6ac382aff7bbd34e4af52dd1e9683a63413`.

Conversion uses the first audio stream, no video, no trimming/normalization,
and ID3v2.3 title metadata. MP3 is lossy; the source filename's Hi-Res claim is
not used as an output quality claim. No lyrics are transcribed.

The temporary conversion tools/archive live under `artifacts/media-tools` and
are not app dependencies or packaged files. The Windows build source is linked
from [FFmpeg's download page](https://ffmpeg.org/download.html):
[Gyan builds](https://www.gyan.dev/ffmpeg/builds/). The downloaded archive's
SHA-256 matched its published checksum before extraction.

## Playlist additions (2026-11-08)

Display-language revision: the appearance popup, music controls and animation
labels are fixed English at the user's request. Per their clarification, the
catalog retains original Japanese/English track and artist names, including
樹海. The first title is 騎士王の誇り without a Chinese gloss. Audio files, IDs, order
and preference keys are unchanged. This source-only revision was not built,
tested or installed.

Sixteen additional user-supplied local MP4s were converted into `music/*.mp3`.
All use the first audio stream, libmp3lame at 192 kb/s, original sample rate and
channel count, no normalization and no trimming. Source MP4s are unchanged.
The new MP3s total 55,599,878 bytes (53.02 MiB), approximately 38.59 minutes.
Input/output container durations differ by at most 0.037 seconds due to codec
framing. This does not imply content was cut. MP3 remains a lossy format.

Playlist order, after the original 騎士王の誇り:

1. 運命の夜
2. 孤独な巡礼
3. 聖杯
4. 英霊鎮魂
5. 雲は染まりゆく
6. 朽ちた血統
7. 麗しき花々
8. 今はその剣を置いて
9. 約束された勝利 - Kenji Kawai ver.
10. 絆
11. 凶兆
12. 天地咆哮
13. 群雄疾走
14. あなたがいた森 (TVサイズ)
15. ヒカリ · 樹海
16. LAST STARDUST · Aimer

`music/conversion-manifest.json` records source basenames, source/output SHA-256,
durations, sizes and encoding details. The conversion script and full local-path
record are under `artifacts/media-tools`; neither is an app runtime dependency.
The original `saber-knight-pride.mp3` retains its SHA-256 above.

The 17-track player lives in the bottom-right appearance popup, under 人物与音乐.
It provides a track selector, previous/next, pause/play/retry, mute and volume,
plus list loop (default), single-track loop and shuffle (no consecutive repeat).
Previous returns through a bounded history of selections when available.
Selected track, playback mode and volume are remembered separately. The player
always starts paused; the existing volume preference and 25% default are kept.
Changing tracks preserves the user's playing/paused intent. Closing the popup
keeps music playing; leaving the Saber skin unmounts and pauses the audio.
Animation pause/visibility remains independent.

Conversion metadata and source wiring were inspected only. No playback test,
test suite, typecheck, build, installation, app launch or native window operation
was performed for this playlist addition. Runtime playback remains unverified.
