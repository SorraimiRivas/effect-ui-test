# Lathe

A landing page for an invented software studio. The interface is
[Effect UI](https://ui.effect.website), every animation is
[GSAP](https://gsap.com), and the steel part is drawn by
[three.js](https://threejs.org) on WebGPU. There is no React.

The studio name and its contact details are placeholders. The four case studies are
real projects, shown with screenshots of their own designs
(`public/img/cases/`). Sites are shown in a browser window and the app in an
iPhone; both frames are drawn in the page, so they stay sharp at any size. The
ones that are live link to the real site. The
four cards in the Studio section are drawn in
[`design/screens.html`](design/screens.html); run `node design/shoot.cjs` to
render them again.

## Run it

```sh
pnpm install
pnpm dev      # open the address it prints
pnpm test     # update tests, in Node
pnpm build    # type check, then build to dist/
```

Chrome, Edge and Safari draw the part with WebGPU, and Firefox does on some
platforms. Anywhere else three.js falls back to WebGL 2 on its own. The
colophon in the footer says which one you got.

## The route

The scroll follows one drawn route. A circle is a transition, a cross is a
section revealing itself, and the lines between are the part travelling.

```
intro ── ◯ ── ✕        the hero irises into Services
✕ ── ◯ ── ✕            Work wipes in, then irises into Process
✕ ── ◯ ──              Studio wipes in, then irises into Contact
```

- **◯ iris.** The part comes to the middle of the screen and turns to face
  you, so it reads as a circle. The circle opens until it is the next panel.
- **── wipe.** The part crosses the screen and the next panel follows it.
- **✕ reveal.** Each panel first draws the outline of its chess piece, then
  its headline rises line by line, then the rest.

On a wide screen the six panels are stacked in one sticky stage and a single
scrubbed timeline plays the route, snapping to each panel. On a phone, or for
someone who asked for less motion, the panels are an ordinary page and each
one reveals as it arrives.

### Long jumps

A link that would jump more than one panel does not race through the panels
between. The page in view breaks into particles on the WebGPU canvas, the
scroll moves while nothing can be seen, and the particles settle as the page
that was asked for.

- GSAP paints a likeness of both pages into two canvases
  ([`src/motion/crossing.ts`](src/motion/crossing.ts)): each word where the
  browser laid it out, each picture, each rule and button.
- three.js draws one particle for about every two pixels. Where each one
  sits, how far it strays and what colour it is are worked out on the GPU from
  its number and one `progress` value, so nothing is stored per particle.
- The moment the particles settle, the real page takes over from its likeness.

### Case studies

The address after the `#` picks the page: nothing for the home page, `#work`
for the list of case studies, `#work-azenta` and so on for each one. These are
ordinary scrolling pages ([`src/CaseStudies.ts`](src/CaseStudies.ts)), and
each case study arrives in a way borrowed from its subject
([`src/motion/caseMotion.ts`](src/motion/caseMotion.ts)): Azenta's pictures
print like a till roll, Kasara's line fills as you scroll, Fungi's headings
are typed, and Edesur's five screens drift at different speeds. A project that
is live carries a gold chess piece that links to the real site.

## How the three libraries meet

| File | What it holds |
| --- | --- |
| [`src/App.ts`](src/App.ts) | The page, in Effect UI. The Model holds what the interface decides: which project is in view, which photo is on top, whether the menu is open, where a link wants to travel. |
| [`src/motion/choreography.ts`](src/motion/choreography.ts) | Every animation, in GSAP: the scroll route, the reveals, the draggable work carousel, the photo deck, the menu. |
| [`src/motion/turnedPart.ts`](src/motion/turnedPart.ts) | The steel chess piece, in three.js. Six pieces, one per panel from the king down to the pawn, blended as the route moves. |
| [`src/motion/crossing.ts`](src/motion/crossing.ts) | The long jump: paints the two pages and holds the numbers the particles are drawn from. |
| [`src/motion/pieces.ts`](src/motion/pieces.ts) | The six chess pieces as numbers. three.js turns them into solids, and the page draws the same shapes as outlines beside each heading and in the rail. |
| [`src/motion/rig.ts`](src/motion/rig.ts) | One plain object. GSAP tweens its numbers and three.js reads them every frame. This is the whole bridge between the two. |
| [`src/content.ts`](src/content.ts) | The words and the pictures. |

Effect UI reaches the other two through mounts, which are its version of a
`useEffect` that owns something imperative:

- `Choreograph` runs GSAP over the page's markup. The Model's decisions reach
  it as a stream, so pressing "next" becomes a Message, then a new Model, then
  a tween. What GSAP decides, such as where a thrown carousel settles, comes
  back as a Message.
- `RunBackdrop` starts the renderer on the canvas and reports which backend
  it got.

Two things were done to keep GSAP and Effect UI out of each other's way:

- GSAP only ever writes inline styles, and the view never sets any, so a
  re-render has nothing to undo.
- The stage is held with `position: sticky`, not ScrollTrigger's `pin`,
  because pinning moves the element in the DOM behind the renderer's back.

## Things to know

- Effect UI is a public preview and is not on npm. `package.json` pins one
  snapshot build by commit. Expect its API to change.
- The site is static. `pnpm build` writes `dist/` with relative paths, so it
  can be served from any folder.
