interface Bounds {
  left: number
  top: number
  width: number
  height: number
}

interface Transform {
  x: number
  y: number
  k: number
}

// The transparent canvas spans the viewport, while interaction stays anchored
// to the right column. Convert browser coordinates back to simulation space.
export function viewportGraphPoint(
  clientX: number,
  clientY: number,
  bounds: Bounds,
  transform: Transform,
) {
  return {
    x: (clientX - bounds.left - transform.x) / transform.k - bounds.width / 2,
    y: (clientY - bounds.top - transform.y) / transform.k - bounds.height / 2,
  }
}
