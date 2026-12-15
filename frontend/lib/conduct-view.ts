// D-037: simple (icons, little text) or detailed view of «Conducir».

export type ConductView = "simple" | "detailed"

export const CONDUCT_VIEW_COOKIE = "vivania-conduct-view"

// One year: the choice stays on this device.
export const CONDUCT_VIEW_MAX_AGE = 60 * 60 * 24 * 365

export const parseConductView = (value: string | undefined): ConductView =>
  value === "simple" ? "simple" : "detailed"
