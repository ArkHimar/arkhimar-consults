# ArkHimar portfolio design prompt

Redesign the portfolio at [arkhimar.com/portfolio](https://www.arkhimar.com/portfolio) for Emmanuel Ayobami Olaniyan. Show his work across AI Automation, Graphics Design, Software Development, and Architecture. Keep the existing navy, gold, and architectural visual language. Use [Tobi Dokun’s portfolio](https://tobi-dokun.vercel.app/) as a motion reference and [the Tumble Deck showcase](https://21st.dev/?q=portfolio+website&preview=%2F%40kedhareswer%2Fcomponents%2Ftumble-deck-showcase) as a reference for the hinged card motion. Create the composition from ArkHimar’s own typography, copy, and artwork.

## Hero

Use an approved portrait of Emmanuel in a framed right-hand column. Pair it with the existing first-person headline, a brief description of the four practices, and the two existing calls to action. Let the portrait overlap a restrained drafting grid behind it. Keep the name, headline, and buttons in normal document flow. On narrow screens, show one column with a deliberately cropped portrait and enough room below it for the actions. If the portrait asset is pending, use the existing architectural imagery as the fallback.

Introduce the hero in one short sequence. Fade the frame in first, then settle the text and actions with a stagger of roughly 60 milliseconds. On devices with a precise pointer, allow a small shift of the grid or crop as the pointer moves. Keep text and action hit areas fixed. Use a visible underline or border on focus. Keep the initial hero content readable before JavaScript runs.

## Selected work

Create four self-contained project decks using the published portfolio catalog. Give each practice a distinct accent within the site palette and preserve the project artwork’s colour. Show a shallow stack, one featured project, its position and description, and a link when a destination exists. Hinge the outgoing card from its bottom edge. Let the next card move forward as the outgoing card settles, and wrap in both directions. Artwork with portrait proportions should fit whole within the showcase.

Support previous and next buttons, keyboard arrows, horizontal touch swipes, and desktop drag. Route wheel input to a focused deck and preserve page scrolling in the surrounding layout. Let each deck keep its own position. Keep the static project list available as an alternate view, along with category filters and complete project links.

## Interaction and performance

Use subtle zoom inside already-clipped images, animated borders on card hover or focus, and short button transitions between 150 and 250 milliseconds. Keep project titles and actions discoverable on touch. Where a page has a scroll reveal, trigger it once and keep the movement short. Respect the visitor’s reduced-motion preference by replacing the 3D transition and parallax with immediate changes. Preserve visible keyboard focus, use touch targets of at least 44 pixels, and keep vertical touch scrolling and pinch zoom available. Lazy-load project covers outside the first view and animate transforms through animation frames only while a deck is moving.

Validate the hero crop, paper edges, artwork, links, and controls at 320, 390, 768, 1024, and 1440 pixels. Exercise keyboard-only navigation, a mobile swipe, backward wrap, all four independent decks, reduced motion, and the project list with JavaScript disabled. Preserve existing project URLs and the contact flow.
