/** One directions destination. The href is always an https URL. */
export interface DirectionLink {
	label: string;
	href: string;
}

/** Where the directions button sits on the map. Hidden is the absence of a place. */
export type DirectionPlace =
	| "top"
	| "bottom"
	| "left"
	| "right"
	| "top-left"
	| "top-right"
	| "bottom-left"
	| "bottom-right";

/** Editor options, in menu order. Hidden is the default. */
export const DIRECTION_PLACE_OPTIONS = [
	"Hidden",
	"Top",
	"Right",
	"Bottom",
	"Left",
	"Top left",
	"Top right",
	"Bottom left",
	"Bottom right",
] as const;

const DIRECTION_PLACES: Record<string, DirectionPlace> = {
	Top: "top",
	Right: "right",
	Bottom: "bottom",
	Left: "left",
	"Top left": "top-left",
	"Top right": "top-right",
	"Bottom left": "bottom-left",
	"Bottom right": "bottom-right",
};

/**
 * A missing value, Hidden, or anything else keeps the button off the map.
 * The editor default is Hidden, and maps saved before this choice stay hidden.
 */
export function readDirectionsPlace(value: unknown): DirectionPlace | null {
	if (typeof value !== "string") return null;
	return DIRECTION_PLACES[value] ?? null;
}

function coordinate(value: number): string | null {
	if (!Number.isFinite(value)) return null;
	return value.toFixed(6);
}

/**
 * Driving directions to a validated coordinate.
 * Google Maps is first. Apple Maps, Waze, Bing Maps, and OpenStreetMap follow.
 * Each URL is a public https link that takes a latitude and longitude and needs no API key.
 */
export function directionLinks(latitude: number, longitude: number): DirectionLink[] {
	if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return [];
	const lat = coordinate(latitude);
	const lng = coordinate(longitude);
	if (lat === null || lng === null) return [];
	const pair = encodeURIComponent(`${lat},${lng}`);
	return [
		{
			label: "Google Maps",
			href: `https://www.google.com/maps/dir/?api=1&destination=${pair}&travelmode=driving`,
		},
		{
			label: "Apple Maps",
			href: `https://maps.apple.com/?daddr=${pair}&dirflg=d`,
		},
		{
			label: "Waze",
			href: `https://www.waze.com/ul?ll=${pair}&navigate=yes`,
		},
		{
			label: "Bing Maps",
			href: `https://www.bing.com/maps?rtp=~pos.${lat}_${lng}&mode=D`,
		},
		{
			label: "OpenStreetMap",
			href: `https://www.openstreetmap.org/directions?to=${pair}`,
		},
	];
}
