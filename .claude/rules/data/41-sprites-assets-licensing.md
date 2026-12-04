---
paths:
  - "src/assets/**/*"
  - "public/sprites/**/*"
  - "scripts/assets/**/*"
  - "src/components/PokemonSprite*.tsx"
---
# Pokémon Gen 5 sprites, icon packs and license discipline

- Sprite priority for battle: **exact Gen 5 animation** `gen5ani` (+ back where available). If absent, for Generations 1 to 5 **Showdown `ani`** animated 3D-rendered-looking sprite (+ back); for Generations 6 to 9 the **fan pack "Animated Pokemon System"**, converted into GIFs named as Showdown names its own and fetched from this repository's release (decisions 388, 417). A **form**, of any generation, takes Showdown's `gen5ani` from both sides, else the pack's (a row of `data-sources/pack-forms.json` says which picture, checked against Essentials), else Showdown's Gen 5 still (`gen5`, PNG), never `ani` (decision 421). These are not GLB/FBX or interactive 3D models.
- Use authentic Showdown Pokémon icons, item sprites (`itemicons`), type/category and status visual assets where permitted; favor a cohesive Gen 5 UI, never generic icon substitution when these exist.
- Resolve by normalized `species/form/gender/shiny/view` -> explicit manifest map; do not assume every suffix or form filename exists. Check asset existence at build and runtime, log known fallback mapping only.
- Bundle and version approved assets for offline use; never hotlink each battle from Showdown CDN. Include `width`/`height`, loading states and alt text strategy; avoid layout shift and enormous decoded GIF memory.
- Keep build manifest output including source location, upstream commit/ref, modification, author/attribution and rights status. **Pokémon artwork is copyrighted**; Showdown code's MIT license does not grant all sprite art rights.
- **No automatic publication of unreviewed/community sprites** when rights are unclear. Seek separate permission or owner-approved replacements. Refer to the upstream sprite repo readme for caveats.
- Test missing assets (all generations/forms), 404s, high-DPI scaling, iOS Safari animation, reduced-motion static fallback and low-memory devices.

Sources: https://github.com/smogon/sprites ; https://play.pokemonshowdown.com/sprites/
