# Track Atlas — selected panorama

[Gran Turismo 7 World Circuits](https://www.gran-turismo.com/us/gt7/manual/worldcircuit/10)
keeps track choice distinct from entering an event, while
[Forza Motorsport's official Featured Multiplayer overview](https://forza.net/news/forza-motorsport-multiplayer)
puts the route and conditions before race entry.
[EA SPORTS WRC's Quick Play notes](https://www.ea.com/games/ea-sports-wrc/wrc-24/news/patch-216)
also distinguish event setup from the location reveal. The shared idea is to
bring one location into focus without committing to the race. The expanding
card and its timing are original to this Atlas, not a copy of those animations.

- Wide desktop: a staged poster expands 86–144 CSS px over 320 ms. The gallery
  follows the center of the widening card until its layout transition settles,
  even if it outlasts the scroll easing. It clamps at the first and last track
  and stops scripted scrolling immediately for manual input. Arrow keys keep
  fully visible cards still and reveal hidden choices by the closest edge.
  Browse arrows fade out when the real edge prevents movement, without changing
  tab order for the remaining controls or shifting the art. The old card
  contracts within the same grid. No card is overlaid on another.
- Compact, touch and pen: pull back the crop on the original imagery instead of
  moving tap targets. Download and confirm keep their existing placement and
  behavior. No strobe, sweep, secondary sound, new bitmap, or changed gameplay.
- Reduced motion and Comfort: show the final composition without the reveal
  animation. Forced colors keeps native focus and no image-reveal animation.
  Reuse the existing click sound and player audio setting.

The v2 interaction follows the distinction between focus and activation in
[Xbox accessibility guidance](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/112)
and [Apple's focus and selection guidance](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection).
The selected marker is centered on the warm corner that grows out of the
upper and trailing rim; there is no independent button. Every explicit
activation has one finite rim response, with no scanning shimmer. Confirmation
and the existing selection sound retain their separate behavior.
