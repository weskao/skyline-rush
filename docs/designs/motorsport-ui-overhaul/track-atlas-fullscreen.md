# Track Atlas: dedicated selection screen

This implementation follows the [full-screen race setup decision](fullscreen-race-setup-design.md). The atlas now occupies the full game viewport instead of a floating window. The reference is [Gran Turismo 7's World Circuits](https://www.gran-turismo.com/us/gt7/manual/worldcircuit/01): circuit browsing has its own screen, and looking up a detail is separate from confirming the circuit. Skyline Rush keeps its own button materials, poster art, route tools, and color semantics.

- Desktop keeps a scrollable row of full-size posters, separate environment filters, and a fixed briefing and selection dock. The poster row's height is capped so the supplied art's native pixel-density target still applies even when the background fills the viewport.
- Tablets and portrait phones scroll the track grid independently of the title and action dock. Short landscape touch layouts keep the action dock beside the grid. Folded devices place the entire interactive screen in the visible scene pane; the hinge and second pane are never interactive.
- Back, Escape, and browser Back return to the Home trigger, while previewing a route restores focus to that route’s trigger inside the atlas. The native top-layer mechanics are kept internally for route-preview layering, accessibility, and the existing download-and-select lock. An empty backdrop or the hinge cannot dismiss this full-screen route.

The mobile card and selected Route Brief photographs extend behind the small controls without a dark lower half. Local backing below the title/status maintains contrast without obscuring the road, buildings, or terrain.
