import "@fontsource/stix-two-text/400.css"
import "@fontsource/stix-two-text/400-italic.css"
import "@fontsource/stix-two-text/600.css"
import "./styles.css"
import { BrowserHost } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import { App } from "./App.ts"

const Main = BrowserHost.mount(
  App,
  { reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches },
  document.getElementById("app")!
)

Layer.launch(Main).pipe(Effect.runFork)
