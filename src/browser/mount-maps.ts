import { Map as MapboxMap, Marker, Popup, setWorkerUrl } from "mapbox-gl/esm";
import mapboxWorkerUrl from "mapbox-gl/dist/esm/worker.js?worker&url";
import "mapbox-gl/mapbox-gl.css";

import { pinZoom, readFlyEnabled, readFlyZoom } from "./fly-to";

// The package's main file is a UMD bundle with no default export. The ESM build
// names Map, Marker, and Popup, and its worker is a separate module.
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

const HOVER_CLOSE_MS = 200;

function canHover(): boolean {
	return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

function pointerInside(node: EventTarget | null, container: HTMLElement | undefined): boolean {
	return container !== undefined && node instanceof Node && container.contains(node);
}

function flyTo(map: MapboxMap, longitude: number, latitude: number, zoom: number): void {
	map.flyTo({ center: [longitude, latitude], zoom });
}

interface PinFlight {
	zoom: number;
	returnHome: () => void;
}

/**
 * Marker clicks must not reach the map. Mapbox opens a marker popup from the
 * map's click event, and the same event closes an open popup on `preclick`.
 * Stopping the marker click and opening here leaves the popup open. Enter and
 * Space still use Mapbox's own keypress handler. The close button is Mapbox's;
 * when flight is on, that button also returns the camera home. Escape does not.
 */
function bindPinPopup(
	map: MapboxMap,
	marker: Marker,
	element: HTMLElement,
	popup: Popup,
	openPopups: Popup[],
	longitude: number,
	latitude: number,
	flight: PinFlight | null,
): void {
	let pinned = false;
	let closeTimer = 0;
	let closeButtonBound = false;

	const cancelClose = () => window.clearTimeout(closeTimer);
	const scheduleClose = () => {
		if (pinned) return;
		cancelClose();
		closeTimer = window.setTimeout(() => {
			if (!pinned && popup.isOpen()) popup.remove();
		}, HOVER_CLOSE_MS);
	};

	const onEscape = (event: KeyboardEvent) => {
		if (event.key !== "Escape" || !popup.isOpen()) return;
		event.preventDefault();
		pinned = false;
		popup.remove();
	};

	popup.on("open", () => {
		for (const other of openPopups) {
			if (other !== popup) other.remove();
		}
		element.setAttribute("aria-expanded", "true");
		document.addEventListener("keydown", onEscape);
		const popupEl = popup.getElement();
		if (flight && popupEl && !closeButtonBound) {
			const closeButton = popupEl.querySelector(".mapboxgl-popup-close-button");
			if (closeButton instanceof HTMLButtonElement) {
				closeButtonBound = true;
				closeButton.addEventListener("click", flight.returnHome);
			}
		}
		if (!popupEl || !canHover()) return;
		popupEl.addEventListener("mouseenter", cancelClose);
		popupEl.addEventListener("mouseleave", (event) => {
			if (pointerInside(event.relatedTarget, element)) return;
			scheduleClose();
		});
	});
	popup.on("close", () => {
		cancelClose();
		pinned = false;
		element.setAttribute("aria-expanded", "false");
		document.removeEventListener("keydown", onEscape);
	});

	openPopups.push(popup);
	marker.setPopup(popup);

	element.addEventListener("click", (event) => {
		event.stopPropagation();
		pinned = true;
		cancelClose();
		if (!popup.isOpen()) marker.togglePopup();
		if (flight) flyTo(map, longitude, latitude, flight.zoom);
	});
	element.addEventListener("keydown", (event) => {
		if (!flight || (event.key !== "Enter" && event.key !== " ")) return;
		flyTo(map, longitude, latitude, flight.zoom);
	});

	if (!canHover()) return;
	element.addEventListener("mouseenter", () => {
		cancelClose();
		if (!popup.isOpen()) marker.togglePopup();
	});
	element.addEventListener("mouseleave", (event) => {
		if (!popup.isOpen()) return;
		if (pointerInside(event.relatedTarget, popup.getElement())) return;
		scheduleClose();
	});
}

function addPins(map: MapboxMap, root: HTMLElement, flight: PinFlight | null): void {
	const openPopups: Popup[] = [];
	for (const pin of root.querySelectorAll<HTMLElement>(".mapbox-map__pin")) {
		const longitude = readNumber(pin.dataset.longitude, Number.NaN);
		const latitude = readNumber(pin.dataset.latitude, Number.NaN);
		if (
			!Number.isFinite(longitude) ||
			longitude < -180 ||
			longitude > 180 ||
			!Number.isFinite(latitude) ||
			latitude < -90 ||
			latitude > 90
		) {
			continue;
		}

		const label = pin.dataset.label?.trim() || "Map pin";
		const hereMarker = pin.querySelector<HTMLElement>("[data-mapbox-here-marker]");
		if (pin.dataset.permanent === "true" && hereMarker) {
			// The arrow is centred under the label, so the bottom centre is the place.
			const marker = new Marker({ element: hereMarker, anchor: "bottom" }).setLngLat([
				longitude,
				latitude,
			]);
			hereMarker.removeAttribute("aria-label");
			hereMarker.removeAttribute("role");
			marker.addTo(map);
			continue;
		}

		const marker = new Marker().setLngLat([longitude, latitude]);
		const element = marker.getElement();
		element.setAttribute("aria-label", label);

		const content = pin.querySelector<HTMLElement>("[data-mapbox-pin-content]");
		if (content) {
			const popup = new Popup({
				offset: 25,
				maxWidth: "280px",
				className: "mapbox-map-popup",
				focusAfterOpen: false,
			}).setDOMContent(content);
			bindPinPopup(map, marker, element, popup, openPopups, longitude, latitude, flight);
		} else if (flight) {
			element.setAttribute("role", "button");
			element.tabIndex = 0;
			element.addEventListener("click", (event) => {
				event.stopPropagation();
				flyTo(map, longitude, latitude, flight.zoom);
			});
			element.addEventListener("keydown", (event) => {
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				flyTo(map, longitude, latitude, flight.zoom);
			});
		} else {
			element.setAttribute("role", "img");
		}

		marker.addTo(map);
	}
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

		let map: MapboxMap;
		try {
			map = new MapboxMap({
				accessToken: token,
				container: canvas,
				center: [longitude, latitude],
				zoom,
				fadeDuration: reducedMotion ? 0 : undefined,
				// Pan, zoom, and rotate stay off. Mapbox still emits click.
				interactive: false,
			});
		} catch {
			showMessage(root, "The map could not be loaded.");
			continue;
		}

		const status = root.querySelector<HTMLElement>(".mapbox-map__message");
		if (status) status.hidden = true;
		const flight = readFlyEnabled(root.dataset.flyTo)
			? {
					zoom: pinZoom(zoom, readFlyZoom(root.dataset.flyZoom)),
					returnHome: () => flyTo(map, longitude, latitude, zoom),
				}
			: null;
		addPins(map, root, flight);
		if (flight) {
			const { returnHome } = flight;
			map.on("click", (event) => {
				const target = event.originalEvent.target;
				if (
					!(target instanceof Element) ||
					target.closest(".mapboxgl-marker, .mapboxgl-popup, .mapboxgl-ctrl")
				) {
					return;
				}
				returnHome();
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
