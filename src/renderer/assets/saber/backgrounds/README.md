# Saber scenic wallpapers

All thirteen scenes were accepted by the user on 2026-11-08, with a default
30-minute rotation interval. These files are independent environment-only PNGs,
not UI screenshots: no Saber, ornamental frame, metal platform, panel tint,
buttons or footer are baked into them.

Created with the built-in Image Gen tool from the corresponding accepted mockups
listed in `artifacts/saber-background-reference/preview-set-13.json`. Prompts asked
to reconstruct the underlying scenery, remove all character/interface/frame
elements, retain the selected architecture/perspective and midnight-blue art
direction, and avoid people, magical circles and floating particles. Native
3840 x 2160 was requested; the tool actually returned **1672 x 941** for each
asset. No upscaling was performed; these are not native 4K images.

The original scene references used to design the accepted mockups are catalogued
at <https://trypticon.org/trips/japan-2010/fate/> and locally under
`artifacts/saber-background-reference`. They were visual references, not copied
production wallpapers. Production assets are these generated sibling PNGs.

| Asset | Scene |
| --- | --- |
| fuyuki-bridge.png | 冬木大桥 |
| emiya-courtyard.png | 卫宫宅庭院 |
| ryuudou-gate.png | 柳洞寺月夜 |
| emiya-storehouse.png | 卫宫宅仓库 |
| tohsaka-residence.png | 远坂宅灯火 |
| school-gate.png | 学园校门薄暮 |
| archery-hall.png | 弓道场静夜 |
| school-rooftop.png | 学园天台暮色 |
| church-exterior.png | 冬木教会月夜 |
| church-chapel.png | 礼拜堂烛光 |
| temple-courtyard.png | 柳洞寺静庭 |
| einzbern-castle.png | 爱因兹贝伦雪夜 |
| residential-slope.png | 冬木坡道雨后 |

`saber-wallpapers.ts` supplies stable scene IDs/localized names and Vite-resolved
asset URLs. `SaberWallpaperBackdrop` consumes these as the full-cover app-owned
scenic layer. Image metadata/hashes and a review contact sheet are recorded under
`artifacts/saber-background-reference/clean-assets-*`.

The assets were inspected visually for unwanted UI/people. This is asset
inspection only, not verification of the app's rendered composition, opacity,
terminal contrast, timed transitions or performance. No app/test/build/install
was run as part of this source-only change.
