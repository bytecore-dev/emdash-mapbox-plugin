const MAPBOX_VERSION = "v3.36.0";
const MAPBOX_CSS = `https://api.mapbox.com/mapbox-gl-js/${MAPBOX_VERSION}/mapbox-gl.css`;
const MAPBOX_JS = `https://api.mapbox.com/mapbox-gl-js/${MAPBOX_VERSION}/mapbox-gl.js`;
const CONFIG_URL = "/_emdash/api/plugins/mapbox/mapConfig";

interface MapboxMapInstance {
	resize(): void;
	remove(): void;
}

interface MapboxGl {
	Map: new (options: {
		accessToken: string;
		container: HTMLElement;
		center: [number, number];
		zoom: number;
		fadeDuration?: number;
		cooperativeGestures?: boolean;
	}) => MapboxMapInstance;
}

interface MapConfigResponse {
	success?: boolean;
	data?: { accessToken?: unknown };
}

function mapboxGlobal(): MapboxGl | undefined {
	return (globalThis as { mapboxgl?: MapboxGl }).mapboxgl;
}

let mapboxLoad: Promise<MapboxGl> | undefined;

function loadMapbox(): Promise<MapboxGl> {
	const existing = mapboxGlobal();
	if (existing) return Promise.resolve(existing);
	if (mapboxLoad) return mapboxLoad;

	mapboxLoad = new Promise((resolve, reject) => {
		if (!document.querySelector("link[data-mapbox-gl-css]")) {
			const link = document.createElement("link");
			link.rel = "stylesheet";
			link.href = MAPBOX_CSS;
			link.dataset.mapboxGlCss = "";
			document.head.append(link);
		}

		const script = document.createElement("script");
		script.src = MAPBOX_JS;
		script.async = true;
		script.onload = () => {
			const loaded = mapboxGlobal();
			if (loaded) resolve(loaded);
			else reject(new Error("Mapbox GL JS loaded without mapboxgl"));
		};
		script.onerror = () => reject(new Error("Mapbox GL JS failed to load"));
		document.head.append(script);
	});

	return mapboxLoad;
}

function readNumber(value: string | undefined, fallback: number): number {
	if (value === undefined || value.trim() === "") return fallback;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function showMessage(root: HTMLElement, message: string): void {
	const status = root.querySelector<HTMLElement>(".mapbox-map__message");
	if (!status) return;
	status.textContent = message;
	status.hidden = false;
}

async function readAccessToken(): Promise<string | null> {
	const response = await fetch(CONFIG_URL, { headers: { accept: "application/json" } });
	if (!response.ok) return null;
	const body = (await response.json()) as MapConfigResponse;
	const token = body.data?.accessToken;
	return typeof token === "string" && token.startsWith("pk.") ? token : null;
}

/**
 * Find every map block on the page and start Mapbox GL JS inside it.
 * The map canvas fills the block. A sized parent wins; otherwise the block
 * keeps a 16:9 box from its own width.
 */
export async function mountMapboxMaps(): Promise<void> {
	const roots = [...document.querySelectorAll<HTMLElement>("[data-mapbox-map]")];
	if (roots.length === 0) return;

	let token: string | null;
	try {
		token = await readAccessToken();
	} catch {
		token = null;
	}

	if (!token) {
		for (const root of roots) {
			showMessage(
				root,
				"Add a public Mapbox access token (pk.) in the Mapbox plugin settings.",
			);
		}
		return;
	}

	let mapbox: MapboxGl;
	try {
		mapbox = await loadMapbox();
	} catch {
		for (const root of roots) {
			showMessage(root, "The map could not be loaded.");
		}
		return;
	}

	const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	for (const root of roots) {
		const canvas = root.querySelector<HTMLElement>(".mapbox-map__canvas");
		if (!canvas) continue;

		const longitude = readNumber(root.dataset.longitude, Number.NaN);
		const latitude = readNumber(root.dataset.latitude, Number.NaN);
		const zoom = readNumber(root.dataset.zoom, 9);
		if (
			!Number.isFinite(longitude) ||
			longitude < -180 ||
			longitude > 180 ||
			!Number.isFinite(latitude) ||
			latitude < -90 ||
			latitude > 90 ||
			!Number.isFinite(zoom) ||
			zoom < 0 ||
			zoom > 22
		) {
			showMessage(root, "This map needs a longitude, latitude, and zoom level.");
			continue;
		}

		const map = new mapbox.Map({
			accessToken: token,
			container: canvas,
			center: [longitude, latitude],
			zoom,
			fadeDuration: reducedMotion ? 0 : undefined,
			cooperativeGestures: true,
		});

		const status = root.querySelector<HTMLElement>(".mapbox-map__message");
		if (status) status.hidden = true;

		const fit = () => map.resize();
		requestAnimationFrame(fit);
		if (typeof ResizeObserver !== "undefined") {
			const observer = new ResizeObserver(fit);
			observer.observe(root);
		}
	}
}
