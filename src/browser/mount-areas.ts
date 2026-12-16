import { Map as MapboxMap, setWorkerUrl } from "mapbox-gl/esm";
import mapboxWorkerUrl from "mapbox-gl/dist/esm/worker.js?worker&url";
import "mapbox-gl/mapbox-gl.css";

import { readAreaColor } from "../area";

// The package's main file is a UMD bundle with no default export. The ESM build
// names Map, and its worker is a separate module.
setWorkerUrl(mapboxWorkerUrl);

const CONFIG_URL = "/_emdash/api/plugins/mapbox/mapConfig";

interface MapConfigResponse {
	success?: boolean;
	data?: { accessToken?: unknown };
}

function readNumber(value: string | undefined, fallback: number): number {
	if (value === undefined || value.trim() === "") return fallback;
	const parsed = Number(value);
	return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function showMessage(root: HTMLElement, message: string): void {
	const status = root.querySelector<HTMLElement>(".mapbox-area__message");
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

function readAreaData(root: HTMLElement): unknown {
	const script = root.querySelector("script[type='application/geo+json']");
	if (!script?.textContent) return null;
	try {
		return JSON.parse(script.textContent) as unknown;
	} catch {
		return null;
	}
}

/**
 * Find every area block on the page and draw its polygon on a static map.
 * The map does not pan or zoom. The page can still scroll.
 */
export async function mountMapboxAreas(): Promise<void> {
	const roots = [...document.querySelectorAll<HTMLElement>("[data-mapbox-area]")];
	if (roots.length === 0) return;

	let token: string | null;
	try {
		token = await readAccessToken();
	} catch {
		token = null;
	}

	if (!token) {
		for (const root of roots) {
			showMessage(root, "Add a public Mapbox access token (pk.) in the Mapbox plugin settings.");
		}
		return;
	}

	const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

	for (const root of roots) {
		const canvas = root.querySelector<HTMLElement>(".mapbox-area__canvas");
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

		const area = readAreaData(root);
		const color = readAreaColor(root.dataset.color);
		let map: MapboxMap;
		try {
			map = new MapboxMap({
				accessToken: token,
				container: canvas,
				center: [longitude, latitude],
				zoom,
				fadeDuration: reducedMotion ? 0 : undefined,
				interactive: false,
			});
		} catch {
			showMessage(root, "The map could not be loaded.");
			continue;
		}

		const status = root.querySelector<HTMLElement>(".mapbox-area__message");
		if (status && area) status.hidden = true;
		if (area) {
			const source = { type: "geojson", data: area } as Parameters<MapboxMap["addSource"]>[1];
			map.on("load", () => {
				map.addSource("area", source);
				map.addLayer({
					id: "area-fill",
					type: "fill",
					source: "area",
					paint: { "fill-color": color, "fill-opacity": 0.5 },
				});
				map.addLayer({
					id: "area-line",
					type: "line",
					source: "area",
					paint: { "line-color": color, "line-width": 2 },
				});
			});
		}

		const fit = () => map.resize();
		requestAnimationFrame(fit);
		if (typeof ResizeObserver !== "undefined") {
			const observer = new ResizeObserver(fit);
			observer.observe(root);
		}
	}
}
