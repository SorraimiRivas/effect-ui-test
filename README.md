# Strange attractors

Five chaotic systems, each traced live by up to a million points. The
interface is [Effect UI](https://ui.effect.website), the drawing is
[three.js](https://threejs.org) on WebGPU, and there is no React.

![The Lorenz attractor drawn by 262,144 points](docs/lorenz.jpg)

## Run it

```sh
pnpm install
pnpm dev      # open the address it prints
pnpm test     # update and view tests, in Node
pnpm build    # type check, then build to dist/
```

Chrome, Edge and Safari draw it with WebGPU, and Firefox does on some
platforms. Anywhere else three.js falls back to WebGL 2 on its own. The status
line on the page says which one you got.

## How the two halves meet

Effect UI owns the state and three.js owns the canvas. They meet in one place,
a mount, in [`src/Stage.ts`](src/Stage.ts):

| File | What it holds |
| --- | --- |
| [`src/App.ts`](src/App.ts) | The page. Its Model is the settings: which attractor, its parameters, how many points, speed, running. Every control sends a Message and `update` is the only place the Model changes. |
| [`src/Stage.ts`](src/Stage.ts) | The canvas. It gets the settings as props and issues the `RunAttractor` mount with them. Its own Model holds what the scene reports back: the backend and the frame rate. |
| [`src/scene/attractorScene.ts`](src/scene/attractorScene.ts) | Plain three.js. A compute pass moves every point along the system each frame, and one instanced sprite draws them. It knows nothing about Effect UI. |
| [`src/specimens.ts`](src/specimens.ts) | The five systems: names, equations, parameter ranges. |

The mount is the equivalent of a `useEffect` that owns a renderer, with the
parts spelled out:

- The body runs once, when the canvas is in the page, in a scope that closes
  when the canvas goes. Closing it disposes the renderer.
- New settings arrive as a stream, so moving a slider updates a uniform. The
  scene is not rebuilt.
- What the scene reports (started, frame rate, failed) comes back as Messages.
- three.js is imported inside the mount, so it loads in a chunk of its own
  after the page has painted.

Tests never start the renderer. `App.story.test.ts` drives `update` directly,
and `Stage.scene.test.ts` names the mount, checks the settings it was given,
and plays the scene's replies by hand.

## Things to know

- Effect UI is a public preview and is not on npm. `package.json` pins one
  snapshot build by commit. Expect its API to change.
- The site is static. `pnpm build` writes `dist/` with relative paths, so it
  can be served from any folder.
