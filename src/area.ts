const HEX_COLOR = /^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/;
const DEFAULT_COLOR = "#0080ff";
const MIN_DIAMETER_KM = 0.01;
const MAX_DIAMETER_KM = 20000;
const CIRCLE_STEPS = 64;
const EARTH_RADIUS_KM = 6371.0088;
const MAX_GEOJSON_CHARS = 100_000;
const MAX_POSITIONS = 5000;
const MAX_FEATURES = 100;

export interface AreaFeature {
	type: "Feature";
	geometry: AreaGeometry;
	properties: Record<string, never>;
}

export interface AreaCollection {
	type: "FeatureCollection";
	features: AreaFeature[];
}

export type AreaData = AreaFeature | AreaCollection;

interface PolygonGeometry {
	type: "Polygon";
	coordinates: number[][][];
}

interface MultiPolygonGeometry {
	type: "MultiPolygon";
	coordinates: number[][][][];
}

type AreaGeometry = PolygonGeometry | MultiPolygonGeometry;

export interface AreaInput {
	kind?: unknown;
	color?: unknown;
	longitude: number;
	latitude: number;
	circleLongitude?: unknown;
	circleLatitude?: unknown;
	diameterKm?: unknown;
	geojson?: unknown;
}

export interface ResolvedArea {
	color: string;
	data: AreaData | null;
	message: string | null;
}

/** `#RGB` or `#RRGGBB`. Anything else uses the default blue from the polygon example. */
export function readAreaColor(value: unknown, fallback = DEFAULT_COLOR): string {
	if (typeof value !== "string" || !HEX_COLOR.test(value.trim())) return fallback;
	const hex = value.trim().slice(1);
	const full = hex.length === 3 ? hex.split("").map((channel) => channel + channel).join("") : hex;
	return `#${full.toLowerCase()}`;
}

export function readAreaKind(value: unknown): "circle" | "geojson" {
	return value === "geojson" ? "geojson" : "circle";
}

/**
 * A circle becomes a polygon so it keeps a real-world diameter while the map
 * zooms. GeoJSON is accepted only as polygon areas. Other geometries are left out.
 */
export function readArea(input: AreaInput): ResolvedArea {
	const color = readAreaColor(input.color);
	if (readAreaKind(input.kind) === "geojson") {
		const data = readGeoJson(input.geojson);
		return {
			color,
			data,
			message: data ? null : "Paste GeoJSON for a polygon. Use a Polygon, MultiPolygon, Feature, or FeatureCollection.",
		};
	}

	const center = readCircleCenter(input);
	if ("message" in center) return { color, data: null, message: center.message };
	const diameter = readDiameter(input.diameterKm);
	if (diameter === null) {
		return {
			color,
			data: null,
			message: "This circle needs a diameter in kilometres (0.01 to 20000).",
		};
	}
	return { color, data: circleFeature(center.longitude, center.latitude, diameter), message: null };
}

export function circleFeature(longitude: number, latitude: number, diameterKm: number): AreaFeature {
	const radius = diameterKm / 2;
	const ring: number[][] = [];
	for (let step = 0; step < CIRCLE_STEPS; step += 1) {
		const bearing = (step / CIRCLE_STEPS) * 360;
		ring.push(destination(longitude, latitude, radius, bearing));
	}
	const first = ring[0];
	if (first) ring.push([first[0] ?? longitude, first[1] ?? latitude]);
	return {
		type: "Feature",
		properties: {},
		geometry: { type: "Polygon", coordinates: [ring] },
	};
}

function readCircleCenter(input: AreaInput): { longitude: number; latitude: number } | { message: string } {
	const hasLongitude = input.circleLongitude !== undefined && input.circleLongitude !== null && input.circleLongitude !== "";
	const hasLatitude = input.circleLatitude !== undefined && input.circleLatitude !== null && input.circleLatitude !== "";
	if (!hasLongitude && !hasLatitude) {
		return { longitude: input.longitude, latitude: input.latitude };
	}
	const longitude = readCoordinate(input.circleLongitude, -180, 180);
	const latitude = readCoordinate(input.circleLatitude, -90, 90);
	if (longitude === null || latitude === null) {
		return { message: "The circle centre needs a longitude from -180 to 180 and a latitude from -90 to 90." };
	}
	return { longitude, latitude };
}

function readDiameter(value: unknown): number | null {
	const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
	if (!Number.isFinite(parsed) || parsed < MIN_DIAMETER_KM || parsed > MAX_DIAMETER_KM) return null;
	return parsed;
}

function readCoordinate(value: unknown, min: number, max: number): number | null {
	const parsed = typeof value === "number" ? value : typeof value === "string" && value.trim() !== "" ? Number(value) : Number.NaN;
	if (!Number.isFinite(parsed) || parsed < min || parsed > max) return null;
	return parsed;
}

function readGeoJson(value: unknown): AreaData | null {
	let parsed = value;
	if (typeof value === "string") {
		const trimmed = value.trim();
		if (trimmed === "" || trimmed.length > MAX_GEOJSON_CHARS) return null;
		try {
			parsed = JSON.parse(trimmed) as unknown;
		} catch {
			return null;
		}
	}
	const features = collectFeatures(parsed, { count: 0 });
	if (!features || features.length === 0) return null;
	if (features.length === 1) return features[0] ?? null;
	return { type: "FeatureCollection", features };
}

function collectFeatures(value: unknown, budget: { count: number }, depth = 0): AreaFeature[] | null {
	if (depth > 6 || !isRecord(value) || budget.count > MAX_POSITIONS) return null;
	const type = value.type;
	if (type === "FeatureCollection") {
		if (!Array.isArray(value.features)) return null;
		const features: AreaFeature[] = [];
		for (const feature of value.features.slice(0, MAX_FEATURES)) {
			const nested = collectFeatures(feature, budget, depth + 1);
			if (!nested) return null;
			features.push(...nested);
		}
		return features;
	}
	if (type === "Feature") return collectFeatures(value.geometry, budget, depth + 1);
	if (type === "GeometryCollection") {
		if (!Array.isArray(value.geometries)) return null;
		const features: AreaFeature[] = [];
		for (const geometry of value.geometries) {
			const nested = collectFeatures(geometry, budget, depth + 1);
			if (!nested) return null;
			features.push(...nested);
		}
		return features;
	}
	if (type === "Polygon" || type === "MultiPolygon") {
		const geometry = readGeometry(value, budget);
		return geometry ? [feature(geometry)] : null;
	}
	return [];
}

function readGeometry(value: Record<string, unknown>, budget: { count: number }): AreaGeometry | null {
	if (value.type === "Polygon") {
		const coordinates = readPolygon(value.coordinates, budget);
		return coordinates ? { type: "Polygon", coordinates } : null;
	}
	if (value.type === "MultiPolygon") {
		if (!Array.isArray(value.coordinates)) return null;
		const coordinates: number[][][][] = [];
		for (const polygon of value.coordinates) {
			const read = readPolygon(polygon, budget);
			if (!read) return null;
			coordinates.push(read);
		}
		return coordinates.length > 0 ? { type: "MultiPolygon", coordinates } : null;
	}
	return null;
}

function readPolygon(value: unknown, budget: { count: number }): number[][][] | null {
	if (!Array.isArray(value) || value.length === 0) return null;
	const rings: number[][][] = [];
	for (const ring of value) {
		const read = readRing(ring, budget);
		if (!read) return null;
		rings.push(read);
	}
	return rings;
}

function readRing(value: unknown, budget: { count: number }): number[][] | null {
	if (!Array.isArray(value) || value.length < 3) return null;
	const ring: number[][] = [];
	for (const position of value) {
		const read = readPosition(position);
		if (!read) return null;
		budget.count += 1;
		if (budget.count > MAX_POSITIONS) return null;
		ring.push(read);
	}
	const first = ring[0];
	const last = ring[ring.length - 1];
	if (!first || !last) return null;
	if (first[0] !== last[0] || first[1] !== last[1]) ring.push([first[0], first[1]]);
	return ring.length >= 4 ? ring : null;
}

function readPosition(value: unknown): number[] | null {
	if (!Array.isArray(value) || value.length < 2) return null;
	const longitude = value[0];
	const latitude = value[1];
	if (typeof longitude !== "number" || typeof latitude !== "number") return null;
	if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) return null;
	if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) return null;
	return [longitude, latitude];
}

function feature(geometry: AreaGeometry): AreaFeature {
	return { type: "Feature", properties: {}, geometry };
}

function destination(longitude: number, latitude: number, distanceKm: number, bearingDeg: number): number[] {
	const angular = distanceKm / EARTH_RADIUS_KM;
	const bearing = (bearingDeg * Math.PI) / 180;
	const lat1 = (latitude * Math.PI) / 180;
	const lon1 = (longitude * Math.PI) / 180;
	const lat2 = Math.asin(
		Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing),
	);
	const lon2 =
		lon1 +
		Math.atan2(
			Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1),
			Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
		);
	return [wrapLongitude((lon2 * 180) / Math.PI), (lat2 * 180) / Math.PI];
}

function wrapLongitude(longitude: number): number {
	const wrapped = (((longitude + 180) % 360) + 360) % 360 - 180;
	return Object.is(wrapped, -180) ? 180 : wrapped;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
