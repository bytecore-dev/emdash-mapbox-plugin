/** Public Mapbox tokens start with `pk.` and are safe to send to the browser. */
const PUBLIC_TOKEN = /^pk\.[A-Za-z0-9._~+/=-]{8,2048}$/;

/** HTML id base: a letter, then letters, digits, hyphens, or underscores. */
const ID_BASE = /^[A-Za-z][A-Za-z0-9_-]*$/;

/**
 * True when `value` is a Mapbox public access token.
 * Secret tokens (`sk.`) are rejected so the public map route never returns them.
 */
export function isPublicMapboxToken(value: unknown): value is string {
	return typeof value === "string" && PUBLIC_TOKEN.test(value);
}

/**
 * Element id for one map.
 *
 * The base is the editor's container id, or `map` when that is empty or not a
 * valid id. The block key is always appended so two maps on one page never
 * share an id.
 */
export function mapContainerId(blockKey: string, requested?: string | null): string {
	const trimmed = requested?.trim() ?? "";
	const base = ID_BASE.test(trimmed) ? trimmed : "map";
	const key = blockKey.trim().replace(/[^A-Za-z0-9_-]/g, "");
	return `${base}-${key.length > 0 ? key : "block"}`;
}

/**
 * Element id for a map.
 *
 * A block always appends its key, so two maps on one page stay distinct.
 * A standalone map uses the requested id, or `map` when that is empty.
 */
export function mapElementId(blockKey?: string | null, requested?: string | null): string {
	const key = blockKey?.trim() ?? "";
	if (key.length > 0) return mapContainerId(key, requested);
	const trimmed = requested?.trim() ?? "";
	return ID_BASE.test(trimmed) ? trimmed : "map";
}

export interface MapView {
	longitude: number;
	latitude: number;
	zoom: number;
}

/** Centre and zoom from a block value or standalone props. */
export function readMapView(longitude: unknown, latitude: unknown, zoom: unknown): MapView | null {
	if (typeof longitude !== "number" || typeof latitude !== "number" || typeof zoom !== "number") return null;
	if (!Number.isFinite(longitude) || !Number.isFinite(latitude) || !Number.isFinite(zoom)) return null;
	return { longitude, latitude, zoom };
}
