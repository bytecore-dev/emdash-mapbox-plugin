import { describe, expect, it } from "vitest";

import { DIRECTION_PLACE_OPTIONS, directionLinks, readDirectionsPlace } from "../src/directions";

describe("readDirectionsPlace", () => {
	it("keeps the button hidden until a side or corner is chosen", () => {
		expect(readDirectionsPlace(undefined)).toBeNull();
		expect(readDirectionsPlace(null)).toBeNull();
		expect(readDirectionsPlace("Hidden")).toBeNull();
		expect(readDirectionsPlace(true)).toBeNull();
		expect(readDirectionsPlace(false)).toBeNull();
		expect(readDirectionsPlace("middle")).toBeNull();
	});

	it("maps each side and corner", () => {
		expect(readDirectionsPlace("Top")).toBe("top");
		expect(readDirectionsPlace("Right")).toBe("right");
		expect(readDirectionsPlace("Bottom")).toBe("bottom");
		expect(readDirectionsPlace("Left")).toBe("left");
		expect(readDirectionsPlace("Top left")).toBe("top-left");
		expect(readDirectionsPlace("Top right")).toBe("top-right");
		expect(readDirectionsPlace("Bottom left")).toBe("bottom-left");
		expect(readDirectionsPlace("Bottom right")).toBe("bottom-right");
		expect(DIRECTION_PLACE_OPTIONS[0]).toBe("Hidden");
	});
});

describe("directionLinks", () => {
	it("lists Google, then Apple Maps, Waze, Bing Maps, and OpenStreetMap", () => {
		const lat = (51.4779).toFixed(6);
		const lng = (0).toFixed(6);
		const pair = encodeURIComponent(`${lat},${lng}`);
		expect(directionLinks(51.4779, 0)).toEqual([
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
		]);
	});

	it("keeps a negative longitude in the destination", () => {
		const [google, , , bing] = directionLinks(42.35816, -71.06776);
		const lat = (42.35816).toFixed(6);
		const lng = (-71.06776).toFixed(6);
		expect(google?.href).toContain(encodeURIComponent(`${lat},${lng}`));
		expect(bing?.href).toContain(`~pos.${lat}_${lng}`);
		expect(directionLinks(42.35816, -71.06776).every((link) => link.href.startsWith("https://"))).toBe(true);
	});

	it("returns no links for a coordinate outside the map", () => {
		expect(directionLinks(91, 0)).toEqual([]);
		expect(directionLinks(0, 181)).toEqual([]);
		expect(directionLinks(Number.NaN, 0)).toEqual([]);
	});
});
