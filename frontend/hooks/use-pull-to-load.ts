"use client"

import { useCallback, useEffect, useRef, useState } from "react"

// Distance (in "pull" units) needed to trigger a load.
export const PULL_THRESHOLD = 140
// Mouse wheel: each deltaY pixel adds this much pull.
const WHEEL_RESISTANCE = 0.25
// Touch: each pixel the finger travels upwards adds this much pull, so the
// finger has to travel ~175px past the end of the page.
const TOUCH_RESISTANCE = 0.8
const MAX_PULL = PULL_THRESHOLD * 1.5
const PULL_IDLE_TIMEOUT = 1100
// Tolerance for the mobile browser toolbars that resize the viewport.
const BOTTOM_TOLERANCE = 4

interface Options {
  enabled: boolean
  onLoad: () => void
}

function isAtPageBottom() {
  const root = document.documentElement
  const scrollTop = window.scrollY || root.scrollTop
  const viewportBottom = scrollTop + window.innerHeight
  const limit = root.scrollHeight - BOTTOM_TOLERANCE
  return viewportBottom >= limit
}

function clampPull(value: number) {
  const positive = Math.max(value, 0)
  return Math.min(positive, MAX_PULL)
}

/**
 * "Pull past the end" gesture that loads more rows.
 * - Desktop: keep scrolling the wheel down at the bottom of the page; it
 *   loads as soon as the threshold is reached.
 * - Touch: at the bottom of the page keep dragging the finger upwards
 *   (the page resists); releasing past the threshold loads more rows.
 */
export function usePullToLoad({ enabled, onLoad }: Options) {
  const [pullDistance, setPullDistance] = useState(0)
  const [touching, setTouching] = useState(false)
  const pullRef = useRef(0)
  const touchStartYRef = useRef<number | null>(null)
  const idleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearIdleTimeout = useCallback(() => {
    if (idleTimeoutRef.current) clearTimeout(idleTimeoutRef.current)
    idleTimeoutRef.current = null
  }, [])

  const setPull = useCallback((value: number) => {
    pullRef.current = value
    setPullDistance(value)
  }, [])

  const resetPull = useCallback(() => {
    clearIdleTimeout()
    touchStartYRef.current = null
    setPull(0)
  }, [clearIdleTimeout, setPull])

  const load = useCallback(() => {
    resetPull()
    onLoad()
  }, [onLoad, resetPull])

  useEffect(() => {
    if (!enabled) return

    const handleWheel = (event: WheelEvent) => {
      if (event.defaultPrevented || event.ctrlKey) return

      const pullingDown = event.deltaY > 0
      if (!isAtPageBottom() || !pullingDown) {
        resetPull()
        return
      }

      event.preventDefault()

      const added = event.deltaY * WHEEL_RESISTANCE
      const next = clampPull(pullRef.current + added)
      setPull(next)

      if (next >= PULL_THRESHOLD) {
        load()
        return
      }

      clearIdleTimeout()
      idleTimeoutRef.current = setTimeout(resetPull, PULL_IDLE_TIMEOUT)
    }

    const handleTouchStart = (event: TouchEvent) => {
      if (event.touches.length !== 1) return

      setTouching(true)
      const startY = event.touches[0].clientY
      // Only start measuring when the gesture begins at the bottom; if the
      // page is still scrolling, touchmove sets the baseline later.
      touchStartYRef.current = isAtPageBottom() ? startY : null
    }

    const handleTouchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1) return

      const currentY = event.touches[0].clientY

      if (!isAtPageBottom()) {
        touchStartYRef.current = null
        if (pullRef.current > 0) setPull(0)
        return
      }

      // Reached the bottom in the middle of the gesture: start from here.
      if (touchStartYRef.current === null) {
        touchStartYRef.current = currentY
        return
      }

      // Finger moving up (towards the top of the screen) = positive pull.
      const travelled = touchStartYRef.current - currentY
      const next = clampPull(travelled * TOUCH_RESISTANCE)

      if (next <= 0) {
        if (pullRef.current > 0) setPull(0)
        return
      }

      // Stop the native bounce while we show our own resistance.
      if (event.cancelable) event.preventDefault()
      setPull(next)
    }

    const handleTouchEnd = () => {
      setTouching(false)
      const reached = pullRef.current >= PULL_THRESHOLD

      if (reached) {
        load()
        return
      }

      resetPull()
    }

    const touchOptions = { passive: false }
    window.addEventListener("wheel", handleWheel, { passive: false })
    window.addEventListener("touchstart", handleTouchStart, { passive: true })
    window.addEventListener("touchmove", handleTouchMove, touchOptions)
    window.addEventListener("touchend", handleTouchEnd)
    window.addEventListener("touchcancel", resetPull)

    return () => {
      window.removeEventListener("wheel", handleWheel)
      window.removeEventListener("touchstart", handleTouchStart)
      window.removeEventListener("touchmove", handleTouchMove)
      window.removeEventListener("touchend", handleTouchEnd)
      window.removeEventListener("touchcancel", resetPull)
      clearIdleTimeout()
    }
  }, [enabled, load, resetPull, setPull, clearIdleTimeout])

  const rawProgress = pullDistance / PULL_THRESHOLD
  const progress = enabled ? Math.min(rawProgress, 1) : 0
  // Touch loads on release: tell the user they can lift the finger.
  const readyToRelease = touching && progress >= 1

  return { progress, readyToRelease, resetPull }
}
