# Menu click feedback

Four short, synthesized cockpit sounds use the existing game SFX volume and mute control. They are built at playback by the existing audio engine, require no download, and do not duck music.

| Cue | Buttons that did not have their own feedback |
| --- | --- |
| Tap | Open a menu or dialog, browse track and camera controls, garage tools, help and disclosure controls |
| Select | Stage a track, change a filter or tab, toggle a setting, select another option |
| Confirm | Complete mode setup, start a download/update or cloud sync, confirm dialogs, continue from results |
| Back | Close dialogs, return from the mode gallery or garage studio, cancel confirmations |

Gameplay-only held controls, hover, drag, noninteractive content, and disabled/locked controls do not click. Race start, confirmed track selection, screenshots, rewards and other actions with dedicated cues keep their original sounds instead of playing two. Pointer, tap and native keyboard button activation use the same feedback. New action buttons get a default sound; use `data-click-sfx="back"`, `"confirm"`, or `"own"` when a control needs to declare its role or will play its own delayed effect.
