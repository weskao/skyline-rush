# Full-screen race setup — Stage 18 design decision

[Main artwork gallery](visual-overhaul-preview.html#color-followup) · [TODO — 18-06](TODO.md#stage-18--color-artwork-and-icon-replacement)

## Decision

Treat choosing a mode or track as a major pre-race destination, not a small alert. Prefer app-viewport full screen for either picker when users need a catalog, comparison, detailed rules or download management; keep compact dialog for confirmation, errors or simple information. Do not invoke browser fullscreen, force orientation, duplicate renderers, or replace live data with art. Keep existing UI until new full-screen layout and behavior are validated.

| Device | Track picker | Mode picker |
|---|---|---|
| Desktop | Header/Back, environment filter, poster grid, selected live route/metadata, confirmation footer | Featured mode cards plus real supported mode catalog, selected rules/eligibility, sticky Done/Start only as supported |
| Portrait | Header/Back, scrollable readable poster cards, selected route details section, safe-area anchored confirmation/download | Single scroll column of featured and secondary modes, selected summary then existing setup, anchored Done/Start |
| Landscape / short viewport | Left browse list, right selected route preview and download/confirm; independent scroll and no road background interaction | Left mode tiles/list, right briefing/settings, sticky action row; no clipped headers or touch targets |

## Interaction and boundaries

- Keep real applied vs staged track/mode, access, track compatibility, downloads, offline/error, cancellation, retry, required-update and current mode configuration. Back cancels staged state only under existing semantics; confirm applies selected item. Preserve current Home/results/other entry, browser Back/Escape, focus, background inertness and route map details. Keep close/confirm at least 44 CSS px. No new game modes, invented rules or economy.
- Use existing approved posters and 12 mode WebPs. Reference [track and mode concept](concept-art/color-followup/track-mode-overhaul.webp), [mobile track board](mobile-track-artboard.html), [mobile mode board](mode-mobile-control-board.html); they are inputs, not already full-screen screen captures. Draw dedicated full-screen refinements, test and review before release.
- Sources: [GT7](https://www.gran-turismo.com/us/gt7/manual/worldcircuit/01), [Forza Motorsport](https://support.forza.net/hc/en-us/articles/21424324412051-Forza-Motorsport-Quick-Start-Guide), [F1 25](https://help.ea.com/en/articles/f1/f1-25/car-setups-guide/), [Asphalt Legends Unite](https://www.gameloft.com/newsroom/asphalt-legends-unite-launch). Their public documentation establishes separate selection and race setup stages; it does not prove a universal modal/fullscreen rule.

## Implemented follow-up

The real Mode and Track screens now share heading placement and visual hierarchy.
In the actual Chromium captures used for the review, Mode has an inset, top-aligned
brief and a one-shot selected surface; Track keeps the amber selection, distinct
download state, and four rounded poster corners on desktop. The mobile reference
now includes [the shared low-contrast WebP](visual-overhaul-preview.html#mobile-setup-atmosphere),
shown behind actual touch controls without hiding the route image. No claim of
pixel equality or final visual A/B/physical sign-off is made.
