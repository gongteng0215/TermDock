# Saber theme artwork

`saber-idle.png` is the transparent, full-body character extracted with the built-in
image-generation tool from the user's selected Royal Watch design. It preserves
the leaning elbow, silver armor, blue cape and gold sword. It is used by
`SaberCompanion` and the theme picker. The transparent canvas is intentionally
preserved. The 622 × 979 animated crop and full PNG fallback share the complete
workbench scene's origin and scale. The actor is not a separately sized portrait.

Source reference: `codex-clipboard-86ec361e-99ed-4fba-aabd-e2f8f68b8c22.png`.
Generated cutout: `exec-015cf396-ad80-46b5-894f-8aae1cd578b5.png` (2026-11-06).
Prompt: extract only the exact character, cape, armor, hair, gauntlets, boots and
sword; preserve face, proportions, pose, colors, scale and placement; remove UI,
window, platform and background; retain genuine transparency.

`saber-window-chassis.png` copies the existing original-layout background plate,
1606 × 979, SHA-256
`4e5d1cdcb500edbaae72f751b93832cde457a79a9e04bf5963b008a69967e08d`.
`SaberWorkbenchFrame` uses an INLINE even-odd clip to expose the ornamental outer
frame/platform and exterior background. The header interior is also cut out;
a separate proportional crop shows only the static branding, so widening the
chassis does not stretch logo text. The complete sample workspace and raster
window buttons are cut out. Never use this file unclipped:
it contains sample UI and monitoring values. Live components fill the cutouts.
The rejected small handcrafted support SVG is removed from source.

`saber-elbow-rest-source.png` is an unchanged copy of the user's selected Royal
Watch reference. The character-free chassis plate is missing the protruding gold
ledge under the elbow. `SaberWorkbenchFrame` clips this source image inline to
ONLY that ledge (approximately x=1208..1256, y=224..247), including its silver top
and gold front face. It is positioned behind the actor using the same upright
anchor and height-based unit; the vertical offset follows the extracted actor's
slightly higher elbow. Never show this source unclipped: the rest contains the
original reference character and sample UI. No image generation or character
replacement is used for this restoration.

`saber-crest.png` reuses the generated crest from the user's earlier Saber
workbench design. `saber-scene.png` is retained as an earlier source asset and is
no longer used by the active skin; it must not reintroduce the old banner portrait.

The app uses the generated artwork only. The downloaded Mizuki MMD model and its
textures are not included. The idle animation uses the accepted cloth GIF's
six-second local mesh deformation, rendered from this same original PNG. It
does not scale the entire character, swap poses or use a rigged 3D model. The GIF
review's sample controls are not shown by the renderer. Decorative artwork cannot
receive mouse or keyboard input;
only the explicit motion button is interactive.

The sword's flowing light, guard glint and tip/base halo are procedural emission
in the existing cloth renderer's fragment pass, aligned to the original PNG's
blade. They do not replace/repaint this source image or move the sword geometry.
They follow the same visible-window clock, pause toggle and reduced-motion state
as the cloth. Loss of window focus alone no longer stops playback.

`saber-eyes-closed.png` is a square closed-eyelid edit produced with the built-in
imagegen tool from an enlarged source head crop (original x=1270, y=0, 320 × 320).
Generated file: `exec-2b8550a7-89dd-45e7-8b22-b1cda3387c7e.png`.
It is sampled ONLY inside the two feathered eye masks, not shown as a whole face.
This keeps the original portrait outside the eye patches. A local load/upload
failure retains open eyes and the remaining animation.

Prompt: edit only both eyes to gently closed lids for a relaxed blink; preserve
the exact identity, pose, crop, proportions, cheek/nose/mouth shading, hair,
armor, lighting and navy background; no zoom/recenter/head turn/smile/makeup or
color change. Use the same square composition; the app samples only eye patches.

Hair wind is procedural local mesh motion on the original artwork. Source roots,
braid and face are pinned; only free fringe/side-lock tips and ahoge receive the
new wind offsets. The closed-eye generation is not used to replace hair imagery.

Floating light points (the full-figure motes and the sword's rising sparks) have
been removed from source at the user's request. The current faint white body
backlight and silhouette glow are CSS effects; no additional raster asset is used.

The brand crop's bright lettering/crest receives a source-code SVG luminance-mask
gold tint in `SaberWorkbenchFrame`; the original chassis PNG is unchanged. This
keeps the original letter shapes/navy plate without generating replacement art.

`saber-knight-pride.mp3` is extracted from the user's supplied MP4 for the optional
footer music player. See `MUSIC.md` for extraction details and provenance.

The thirteen rotating Fate/stay night environment wallpapers are separate PNGs
under `backgrounds/`. See `backgrounds/README.md` for the scene list, generation
provenance, actual native dimensions and limits of asset-only inspection.
