import "@fontsource-variable/archivo/wdth.css"
import "./styles.css"
import { BrowserHost } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import { App } from "./App.ts"

const Main = BrowserHost.mount(
  App,
  { route: location.hash.slice(1) },
  document.getElementById("app")!
)

Layer.launch(Main).pipe(Effect.runFork)
