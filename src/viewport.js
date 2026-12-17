// Coordinates are measured in screen pixels from the viewport centre.
export class Viewport {
  zoom = 1
  x = 0
  y = 0

  resize(width, height) {
    this.width = width
    this.height = height
    const unit = Math.min(width / 477, height / 655)
    this.w = 477 * unit
    this.h = 655 * unit
    this.limit()
  }

  limit() {
    const bound = (v, size) => Math.sign(v) * Math.min(Math.abs(v), Math.max(0, size / 2))
    this.x = bound(this.x, this.w * this.zoom - this.width)
    this.y = bound(this.y, this.h * this.zoom - this.height)
  }

  scaleAt(factor, x, y) {
    const next = Math.max(1, Math.min(32, this.zoom * factor))
    this.x = x + (this.x - x) * next / this.zoom
    this.y = y + (this.y - y) * next / this.zoom
    this.zoom = next
    this.limit()
  }

  reset() {
    this.x = this.y = 0
    this.zoom = 1
  }
}
