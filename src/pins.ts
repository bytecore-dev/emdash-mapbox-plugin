/** A map accepts at most this many pins. Further entries are ignored. */
export const MAX_PINS = 100;

const SAFE_STORAGE_KEY = /^[A-Za-z0-9._-]+$/;
const INTERNAL_MEDIA_PREFIX = "/_emdash/api/media/file/";

export interface MapPinImage {
	src: string;
	alt: string;
	width?: number;
	height?: number;
}

export interface MapPin {
	longitude: number;
	latitude: number;
	/** Short name for the marker. Popup text is used when this is empty. */
	label?: string;
	/** Draw the label on the marker. It stays visible and has no close control. */
	permanent?: boolean;
	text?: string;
	image?: MapPinImage;
	/** http(s) URL or same-site path. A click on the popup body follows it. */
	link?: string;
}

/** Props for a site component that renders one pin's popup. */
export interface PinPopupProps {
	text?: string;
	image?: MapPinImage;
	label: string;
	link?: string;
}

/** An Astro component rendered once per pin that has popup text, an image, or a link. */
export interface PinPopupComponent {
	(props: PinPopupProps): unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function inRange(value: unknown, min: number, max: number): value is number {
	return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

/** Accept an http(s) URL or a same-site path. Reject scripts and parent traversal. */
function safeUrl(value: string): string | null {
	const src = value.trim();
	if (src.startsWith("/") && !src.startsWith("//") && !src.includes("\\") && !src.split("/").includes("..")) {
		return src;
	}
	try {
		const url = new URL(src);
		if (url.protocol === "https:" || url.protocol === "http:") return url.href;
	} catch {
		return null;
	}
	return null;
}

/** An image for a custom marker. http(s) or a same-site path. */
export function readMarkerSrc(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	return safeUrl(value) ?? undefined;
}

function storageKeyUrl(key: string): string | null {
	const segments = key.split("/");
	if (
		segments.some(
			(segment) => segment === "." || segment === ".." || !SAFE_STORAGE_KEY.test(segment),
		)
	) {
		return null;
	}
	return `${INTERNAL_MEDIA_PREFIX}${segments.map(encodeURIComponent).join("/")}`;
}

function readImage(value: unknown): MapPinImage | undefined {
	if (!isRecord(value)) return undefined;
	const alt = typeof value.alt === "string" ? value.alt : "";
	const width = typeof value.width === "number" && Number.isFinite(value.width) ? value.width : undefined;
	const height = typeof value.height === "number" && Number.isFinite(value.height) ? value.height : undefined;
	const direct = typeof value.src === "string" ? safeUrl(value.src) : null;
	const meta = isRecord(value.meta) ? value.meta : undefined;
	const stored = typeof meta?.storageKey === "string" ? storageKeyUrl(meta.storageKey) : null;
	const src = direct ?? stored;
	if (!src) return undefined;
	return { src, alt, ...(width === undefined ? {} : { width }), ...(height === undefined ? {} : { height }) };
}

function readLink(value: unknown): string | undefined {
	if (typeof value !== "string") return undefined;
	return safeUrl(value) ?? undefined;
}

/**
 * Read pin entries from a block repeater.
 * Each kept pin has a longitude and latitude. Image, text, and link are optional.
 */
export function readPins(value: unknown): MapPin[] {
	if (!Array.isArray(value)) return [];
	const pins: MapPin[] = [];
	for (const entry of value) {
		if (pins.length >= MAX_PINS) break;
		if (!isRecord(entry)) continue;
		if (!inRange(entry.longitude, -180, 180) || !inRange(entry.latitude, -90, 90)) continue;
		const label = typeof entry.label === "string" ? entry.label.trim() : "";
		const text = typeof entry.text === "string" ? entry.text.trim() : "";
		const image = readImage(entry.image);
		const link = readLink(entry.link);
		pins.push({
			longitude: entry.longitude,
			latitude: entry.latitude,
			...(label ? { label } : {}),
			...(text ? { text } : {}),
			...(image ? { image } : {}),
			...(link ? { link } : {}),
		});
	}
	return pins;
}

/** Short accessible name for a pin button. */
export function pinLabel(pin: MapPin): string {
	const label = pin.label?.replace(/\s+/g, " ").trim();
	if (label) return clipLabel(label);
	const text = pin.text?.replace(/\s+/g, " ").trim();
	if (text) return clipLabel(text);
	const alt = pin.image?.alt.trim();
	if (alt) return clipLabel(alt);
	return "Map pin";
}

export interface HerePinInput {
	longitude: number;
	latitude: number;
	label?: unknown;
	text?: unknown;
	image?: unknown;
	link?: unknown;
}

/**
 * One pin placed on the map centre. The label stays on the marker.
 * An empty label becomes "We are here".
 * Popup text, link, and image are ignored.
 */
export function readHerePin(input: HerePinInput): MapPin {
	const label = typeof input.label === "string" && input.label.trim() !== "" ? input.label.trim() : "We are here";
	return {
		longitude: input.longitude,
		latitude: input.latitude,
		label,
		permanent: true,
	};
}

function clipLabel(value: string): string {
	return value.length > 80 ? `${value.slice(0, 79)}…` : value;
}
