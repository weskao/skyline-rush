# Track Atlas: dedicated selection screen

This implementation follows the [full-screen race setup decision](fullscreen-race-setup-design.md). The atlas now occupies the full game viewport instead of a floating window. The reference is [Gran Turismo 7's World Circuits](https://www.gran-turismo.com/us/gt7/manual/worldcircuit/01): circuit browsing has its own screen, and looking up a detail is separate from confirming the circuit. Skyline Rush keeps its own button materials, poster art, route tools, and color semantics.

- Desktop keeps a scrollable row of full-size posters, separate environment filters, and a fixed briefing and selection dock. The poster row's height is capped so the supplied art's native pixel-density target still applies even when the background fills the viewport.
- Tablets and portrait phones scroll the track grid independently of the title and action dock. Short landscape touch layouts keep the action dock beside the grid. Folded devices place the entire interactive screen in the visible scene pane; the hinge and second pane are never interactive.
- Back, Escape, and browser Back return to the Home trigger, while previewing a route restores focus to that route’s trigger inside the atlas. The native top-layer mechanics are kept internally for route-preview layering, accessibility, and the existing download-and-select lock. An empty backdrop or the hinge cannot dismiss this full-screen route.

The mobile card and selected Route Brief photographs extend behind the small controls without a dark lower half. Local backing below the title/status maintains contrast without obscuring the road, buildings, or terrain.


## Scroll continuation

The clipped right poster in the desktop review is the continuation signal:
soften only that edge while later posters remain. Both edges can signal in the
middle. On touch devices, the same rule follows the vertical grid and does not
mask the pinned controls. In forced colors it yields to native scrollbar and
navigation controls. No changes were made to the card width, carousel snap,
download selection, route dialog or original track images.

The compact photo treatment uses the desktop midnight blue at the foot of the
art, fades to transparent sooner and keeps small labels readable with a soft
text shadow. The independent route brief places contrast behind its text, not
over the entire landscape.


The pending choice has a warm title, visible amber check and stronger internal
edge. The applied route stays cool when it is not the pending choice. Download
status and keyboard focus keep their own signals; Forced Colors displays a
system-colored check. The brief selection animation is omitted in reduced motion.


On wide desktops both the metal and the underlying photo share a steeper
parallelogram with four rounded corners; older CSS engines keep its softened
multi-point fallback. Fonts and interactive regions don't skew. The independent
download control is inset to clear the diagonal, and keyboard focus paints the
same rim rather than forming an outside frame.


## Mobile atmosphere

One original GPT Image backdrop serves Track Atlas and Mode on compact touch
viewports. Polytool `towebp -c -q 78` encoded the native 1536 × 1024 source
without upscaling (59,496 bytes). It renders at a maximum of 512 CSS px wide.
The single decorated plane is non-interactive, behind all live content, and
disabled in Forced Colors. Asset failure leaves the original background.
The source concept is shown in the [design preview](visual-overhaul-preview.html#mobile-setup-atmosphere).

Tested from the real pages in narrow portrait, short landscape and a book fold
in Traditional Chinese: title, route status, Close, confirmation, mode summary,
expandable rules and Done are not covered. Touch interaction still works when
the backdrop does not load. No track photo or modal layer is replaced.

## Selection feedback

參考 [Gran Turismo 7 的 World Circuits](https://www.gran-turismo.com/us/gt7/manual/worldcircuit/01) 與 [Forza 的賽事設定流程](https://support.forza.net/hc/en-us/articles/21424324412051-Forza-Motorsport-Quick-Start-Guide)，保留瀏覽、暫選與確認之間的分工。Skyline Rush 以琥珀色標示暫選、青色標示已套用的路線；選取後只讓既有邊緣原地短暫亮一次，不加掃光，大圖不位移、不循環閃爍。右上勾記使用切角金屬徽章，強制色彩保留系統高對比勾記；減少動態與舒適模式只顯示靜態狀態。
