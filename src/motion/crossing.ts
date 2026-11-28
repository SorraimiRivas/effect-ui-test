/**
 * A long jump between panels: the page in view breaks into particles, and the
 * particles settle as the page that was asked for.
 *
 * Like `rig`, this is a plain object shared by GSAP and three.js. GSAP paints
 * a picture of each page into `from` and `to` and tweens `progress`. three.js
 * draws one particle for every couple of pixels and colours it from the two
 * pictures.
 */
export interface Crossing {
  /** A picture of the page being left, and of the page being arrived at. */
  readonly from: HTMLCanvasElement
  readonly to: HTMLCanvasElement
  /** The grounds of those two pages. */
  groundFrom: string
  groundTo: string
  /** Goes up whenever the pictures were repainted. */
  painted: number
  /** 0: the first page, whole. 0.5: scattered. 1: the second page, whole. */
  progress: number
  /** How much the particles cover the real page. 0 puts them away. */
  cover: number
  /** Which way the jump goes: 1 forward, -1 back. */
  direction: number
  /** Set by the renderer once it can draw a crossing. */
  ready: boolean
}

export const crossing: Crossing = {
  from: document.createElement("canvas"),
  to: document.createElement("canvas"),
  groundFrom: "#0e1012",
  groundTo: "#0e1012",
  painted: 0,
  progress: 0,
  cover: 0,
  direction: 1,
  ready: false
}

const visible = (color: string) => !/(, 0\)|\/ 0\)|transparent)$/.test(color)

/**
 * Paints what a panel shows into `canvas`: its words where they sit, its
 * pictures, its rules and buttons. It is a likeness, not a screenshot. The
 * particles only need the ink in the right places, and the real page takes
 * over the moment they settle.
 */
export const paintPanel = (body: HTMLElement, stage: HTMLElement, canvas: HTMLCanvasElement) => {
  const frame = stage.getBoundingClientRect()
  canvas.width = Math.round(frame.width)
  canvas.height = Math.round(frame.height)
  const context = canvas.getContext("2d")!
  context.clearRect(0, 0, canvas.width, canvas.height)
  const inFrame = (box: DOMRect) =>
    box.width > 0 && box.height > 0 && box.right > frame.left && box.left < frame.right &&
    box.bottom > frame.top && box.top < frame.bottom
  const range = document.createRange()

  const walker = document.createTreeWalker(body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (node instanceof Text) {
      const text = node.data
      if (text.trim() === "" || node.parentElement === null) continue
      // Rolling text keeps a hidden whole copy for screen readers. Its letters are drawn instead.
      if (node.parentElement.classList.contains("roll-words")) continue
      const style = getComputedStyle(node.parentElement)
      const outlined = !visible(style.color)
      context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      // The typeface's width axis. A canvas only takes it as a keyword.
      const width = parseFloat(style.fontStretch) || 100
      context.fontStretch = width >= 119 ? "expanded" : width >= 106 ? "semi-expanded" : "normal"
      context.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing
      context.textBaseline = "middle"
      context.fillStyle = style.color
      context.strokeStyle = "rgb(232 230 224 / 0.55)"
      context.lineWidth = 1
      // Word by word, so every word lands where the browser laid it out.
      for (const word of text.matchAll(/\S+/g)) {
        range.setStart(node, word.index)
        range.setEnd(node, word.index + word[0].length)
        const box = range.getBoundingClientRect()
        if (!inFrame(box)) continue
        const x = box.left - frame.left
        const y = box.top - frame.top + box.height / 2
        // Fit the word to the width the browser gave it, whatever the font's width axis says.
        if (outlined) context.strokeText(word[0], x, y, box.width)
        else context.fillText(word[0], x, y, box.width)
      }
      continue
    }
    if (!(node instanceof HTMLElement || node instanceof SVGElement)) continue
    const box = node.getBoundingClientRect()
    if (!inFrame(box)) continue
    const x = box.left - frame.left
    const y = box.top - frame.top

    if (node instanceof HTMLImageElement) {
      if (!node.complete || node.naturalWidth === 0) continue
      // Only the top photo of the deck, and every photo cropped to its frame.
      const holder = node.closest<HTMLElement>(".frame, .deck-card")
      if (holder?.classList.contains("deck-card") === true) {
        const top = Math.max(
          ...Array.from(holder.parentElement!.children, (card) =>
            Number(getComputedStyle(card).zIndex) || 0)
        )
        if ((Number(getComputedStyle(holder).zIndex) || 0) < top) continue
      }
      const clip = (holder ?? node).getBoundingClientRect()
      const scale = Math.max(box.width / node.naturalWidth, box.height / node.naturalHeight)
      const width = node.naturalWidth * scale
      const height = node.naturalHeight * scale
      context.save()
      context.beginPath()
      context.rect(clip.left - frame.left, clip.top - frame.top, clip.width, clip.height)
      context.clip()
      context.drawImage(node, x + (box.width - width) / 2, y + (box.height - height) / 2, width, height)
      context.restore()
      continue
    }
    if (node instanceof SVGElement) {
      const path = node.classList.contains("piece-mark") ? node.querySelector("path") : null
      if (path !== null) {
        // The piece outline, scaled from its 100 by 120 box to where it sits.
        context.save()
        context.translate(x, y)
        context.scale(box.width / 100, box.height / 120)
        context.strokeStyle = getComputedStyle(node).stroke
        context.lineWidth = 3
        context.stroke(new Path2D(path.getAttribute("d") ?? ""))
        context.restore()
      }
      continue
    }
    const style = getComputedStyle(node)
    const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 0, box.height / 2)
    if (visible(style.backgroundColor) && !node.classList.contains("deck-card") &&
      !node.classList.contains("frame")) {
      context.fillStyle = style.backgroundColor
      context.beginPath()
      context.roundRect(x, y, box.width, box.height, radius)
      context.fill()
    }
    if (parseFloat(style.borderTopWidth) > 0 && visible(style.borderTopColor)) {
      context.strokeStyle = style.borderTopColor
      context.lineWidth = parseFloat(style.borderTopWidth)
      context.beginPath()
      context.roundRect(x + 0.5, y + 0.5, box.width - 1, box.height - 1, radius)
      context.stroke()
    }
  }
}
