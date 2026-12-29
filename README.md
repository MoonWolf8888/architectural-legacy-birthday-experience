# A Legacy of 54 Years

An interactive architectural birthday experience for Papa.

## Run it
    npm install
    npm run dev      # local preview
    npm run build    # produces a single self-contained dist/index.html

## Make it personal — edit `src/content.ts`
| What | Where |
| --- | --- |
| Captions and dates for the 5 family photos | `LIVING_MEMORIES` |
| Study timeline (6 chapters) | `TIMELINE` |
| Place-card names and wishes (6) | `PLACE_CARDS` |
| Feature-wall message and signature | `FAMILY_MESSAGE` |
| Hallway quotes | `FOYER_QUOTES` |

All names, messages, captions and pictures supplied here are **placeholders** — replace them before sharing.

### The five family photos
Replace `src/assets/img/family-1.jpg` to `family-5.jpg`, keeping the same names (JPG, about 1200 px wide).
The current five are stand-ins. Then update the captions in `LIVING_MEMORIES`, in the same order.

The final greeting script lives in `src/components/Cutscene.tsx` (`SCRIPT`).

## Free hosting on GitHub Pages
1. Push this folder to a GitHub repository (branch `main`).
2. Repository **Settings → Pages → Source: GitHub Actions**.
3. The included workflow builds and publishes the site.

Note: a public Pages site can be seen by anyone with the link — consider that before adding private photos.

## Project map
- `src/plan.ts` — floor plan: the single source for the 2D drawing, 3D model, collision and construction sequence
- `src/art/watercolors.ts` — procedural watercolor & architectural ink-and-wash paintings for the final birthday film
- `src/three/` — house builder, engine (camera, tour, reveal, celebration), materials, effects
- `src/audio/AudioEngine.ts` — original synthesised music and sound effects (nothing licensed or downloaded)
- `src/components/` — screens and overlays
