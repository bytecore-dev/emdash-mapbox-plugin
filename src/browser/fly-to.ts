export const FLY_ZOOM_MIN = 0;
export const FLY_ZOOM_MAX = 8;
export const FLY_ZOOM_DEFAULT = 2;
export const MAX_MAP_ZOOM = 22;

/** Missing means on, so a map saved before this field still flies. */
export function readFlyEnabled(value: unknown, fallback = true): boolean {
	if (value === true || value === 1 || value === "true") return true;
	if (value === false || value === 0 || value === "false") return false;
	return fallback;
}

/** Whole levels from 0 through 8. Anything else uses the default. */
export function readFlyZoom(value: unknown, fallback = FLY_ZOOM_DEFAULT): number {
	const parsed =
		typeof value === "number"
			? value
			: typeof value === "string" && value.trim() !== ""
				? Number(value)
				: Number.NaN;
	if (!Number.isInteger(parsed) || parsed < FLY_ZOOM_MIN || parsed > FLY_ZOOM_MAX) return fallback;
	return parsed;
}

export function pinZoom(zoom: number, levels: number): number {
	return Math.min(MAX_MAP_ZOOM, Math.max(0, zoom + levels));
}
