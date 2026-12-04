# Skill Observation Log

Observations captured during task-oriented work.

**Status key:** OPEN = not yet actioned | ACTIONED (YYYY-MM-DD) = skill
updated/created | DECLINED (YYYY-MM-DD) = user decided not to pursue —
resolved statuses always carry their resolution date

---

### Observation 1: Convert image data to tables

**Status:** OPEN
**Date:** 2026-11-24
**Session context:** Converting images of tables into Markdown tables for the user.
**Skill:** [None specified/General usage]
**Type:** open-source
**Phase/Area:** Data extraction/formatting

**Issue:** User provides images of tables, requesting conversion. The process is manual and repetitive.

**Suggested improvement:** Consider if an OCR/Table parsing skill would be beneficial to automate this, or if a general "Data extraction from images" skill exists or should be created.

**Principle:** Repetitive manual data extraction from images should be automated using specialized tools or skills.

### Observation 2: Extract shared UI components before a fleet-wide visual refactor

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Converting the posSnackBar POS app (~17 tablet screens) to a modern glass/touch-ready design system
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** Workflow / refactor strategy

**Issue:** The initial instinct was to edit each screen's inline Tailwind classes one by one. The user intervened: "convert everything to components… we just touch the component and pages will auto update." Editing 17 files individually would have been ~17× the work and left every screen drifting apart on future tweaks.

**Suggested improvement:** For a multi-screen app visual overhaul, build a small presentational component library (Button/Card/Chip/Input/Modal) plus a CSS design-token file first, then refactor each screen to consume them. This makes the design system single-sourced. Delegate a single large screen's mechanical swap to one subagent (one writer per file) to keep bulk out of the main context, then verify with tsc + a browser pass.

**Principle:** For fleet-wide UI changes, invest in the shared primitive first so one edit propagates everywhere, rather than repeating the same change across every screen.

### Observation 3: Don't force colors in generic components; use WCAG-checked primitives for status/badges

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** De-fading the POS tablet UI and fixing unreadable status pills and low-contrast filled buttons
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** Component API design + contrast

**Issue:** Routed colored status badges (Ocupada/Pendente/Pendente AT/oven state) through the generic `Chip` while ALSO passing a custom `className` with status bg/text. Chip always paints its own `bg + text-color`, so the two collided — `text-white` from `active` landed on a light sky chip (≈1.3:1, unreadable). Separately, white text on the brand teal (#00a6b4 ≈ 3.0:1) and terracotta (≈3.9:1) filled buttons failed WCAG AA for small text.

**Suggested improvement:** (1) Give status/badge a dedicated stateless primitive (e.g. `StatusPill`) that does not force a background, exposing tone-based accessible pairs; never send status colors through an interactive component that owns its colors. (2) Check contrast numerically (body ≥4.5:1, large/UI ≥3:1); darken filled surfaces' backgrounds (not text) until white text clears AA, preferring the darker step of the same hue to keep brand identity. (3) When a color is theme-driven at runtime (JS-recomputed tokens), fix collisions by moving usage to a known-darker token rather than editing the base hex.

**Principle:** A component that always paints its own bg/text can't be re-skinned by className without collision — composable primitives must have predictable, non-conflicting style ownership; contrast must be measured, not eyeballed, and fixed by adjusting the surface, not the label.

### Observation 4: Status badge sharing a row with a long title truncates the title

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Rebuilding quick-access cards as grid cards in a POS table view
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** Card layout / overflow

**Issue:** Moving a wide card into a 4-5 column grid kept the title and status badge on the same flex row. With `min-w-0` + `truncate` on the title, the label collapsed to "Balc..." even though the card had room. Ellipsis made an important label unreadable, and the problem was invisible in code review.

**Suggested improvement:** When a card title is variable-length, give it its own row and move the status badge beside the subtitle row (or below), so the badge's fixed width never competes with the title. Verify with `scrollWidth > clientWidth` on the title element rather than eyeballing a screenshot.

**Principle:** Fixed-width decorations (badges, icons) must not share a flex row with variable-length labels unless the label can wrap; measure text overflow programmatically.

### Observation 5: CSS zoom does not trigger media queries

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Verifying a 5-column responsive grid in an in-app Chromium browser
**Skill:** browser
**Type:** open-source
**Phase/Area:** Responsive verification

**Issue:** To preview the `lg:` breakpoint without resizing the window, `document.documentElement.style.zoom = '0.78'` was used. Layout columns stayed at the smaller breakpoint because Chromium zoom does not change the CSS viewport / media-query width; the screenshot looked scaled but did not exercise the breakpoint.

**Suggested improvement:** To verify a breakpoint, resize the actual viewport/window (or use a viewport override/device emulation), or reason from measured card widths at the real breakpoint (computed `grid-template-columns` and card `getBoundingClientRect().width`). Never treat zoom as a breakpoint simulator.

**Principle:** Verify responsive behavior at the real media-query width; scaling hacks that leave the CSS viewport unchanged do not exercise breakpoints.

### Observation 6: Compacting a segmented control into a cycling icon button

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Replacing a 4-option status segmented control with a compact filter button
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** Filter/toolbar UX

**Issue:** Collapsing a segmented control into a single icon button risks hiding the current filter state. Cycling through options on click also makes the active state easy to lose.

**Suggested improvement:** Show the active option's label (and count) next to the filter icon, highlight the button when a non-default filter is active, and keep a tooltip ("click to toggle"). Cycle back to the default option so there is always a path back.

**Principle:** When compressing multi-option controls, preserve visible state and a clear path back to the default; never rely on an icon alone to communicate an active filter.

### Observation 7: Global :hover rules leak onto unrelated elements

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Removing a hover shadow from a nav bar in a POS app
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** CSS hover ownership

**Issue:** The nav bar, menu button and static panels all shared a `.glass` class whose `:hover` rule added a lift shadow and transform. Removing Tailwind hover utilities from the nav did nothing because the effect came from the shared class-level rule, so it kept appearing everywhere `.glass` was used, including non-interactive panels.

**Suggested improvement:** Put hover affordances on the specific interactive component (utility classes or a dedicated class), not on a surface/decorative class shared by static panels. When asked to remove a hover effect, search the stylesheets for the class itself, not only for `hover:` utilities.

**Principle:** Hover feedback belongs to the interactive element that opts in, never to a globally shared surface class; a shared class-level `:hover` leaks the effect onto every user of that class.

### Observation 8: Full-bleed media at the top of cards

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Reworking product cards on a POS counter-sale screen
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** Card anatomy / media

**Issue:** Product cards had the image inside the card's padding with its own rounded container, leaving a visible gap around the photo. The user wanted the photo to sit flush against the card's top and side edges.

**Suggested improvement:** For media-topped cards, set the card to `padded={false}` + `overflow-hidden`, put the image as the first child with no margin or inner radius, and apply the padding only to the content block below the media. The card's own `border-radius` then clips the image corners automatically.

**Principle:** Media at the top of a card should bleed to the card's rounded edges; pad the content, not the media, and let the card's overflow clip the corners.

### Observation 9: Per-screen header duplication drifts into missing navigation

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Adding the nav menu button to every POS view
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** Layout shell / headers

**Issue:** Fourteen screens each hand-built their own header card (title, subtitle, search, actions, status pills). A shared `ScreenHeader` already existed but only one screen used it, so every new cross-cutting feature (menu button, operator switcher, clock) had to be added fourteen times and was missing everywhere.

**Suggested improvement:** Make the header a single shared component from the first screen and treat per-screen extras as props (`search`, `actions`). When a cross-cutting UI element is requested, grep for hand-rolled equivalents of the shared component before editing each screen.

**Principle:** If the same layout shell appears on more than two screens, it is a component — the second copy is the signal, not the tenth.

### Observation 1: Repeated card anatomy should be one primitive with slots

**Status:** OPEN
**Date:** 2026-12-04
**Session context:** Product cards copied across four POS screens
**Skill:** frontend-design
**Type:** open-source
**Phase/Area:** Card composition

**Issue:** The same media-topped card (image, badges, title, subtitle, price row, add button) was copy-pasted in Balcão, Pedido da Mesa, Produção and Nova Encomenda. A visual fix (full-bleed image) had to be repeated per screen and the copies had already drifted in padding, title size and badge styling.

**Suggested improvement:** Build one `ProductCard` with slots/props for media height, overlays, eyebrow, title/subtitle, standard price footer or a custom footer. Similarly, KPI tiles became `StatCard` (label, value, icon, tone, tinted, onClick) and empty states became `EmptyState`.

**Principle:** Extract a card primitive when the second variant appears; encode visual differences as props (tone, size, slots) so fixes land in one place.
