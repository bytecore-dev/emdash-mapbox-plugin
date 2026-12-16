import { describe, expect, it } from "vitest";

import { isPublicMapboxToken, mapContainerId, mapElementId, readMapView } from "../src/map-container";

describe("map container id", () => {
	it("defaults to map plus the block key", () => {
		expect(mapContainerId("contact-map", "")).toBe("map-contact-map");
		expect(mapContainerId("contact-map", null)).toBe("map-contact-map");
		expect(mapContainerId("contact-map")).toBe("map-contact-map");
	});

	it("uses a valid container id as the prefix and still appends the block key", () => {
		expect(mapContainerId("abc123", "campus")).toBe("campus-abc123");
	});

	it("keeps two blocks with the same requested id distinct", () => {
		const first = mapContainerId("block-one", "map");
		const second = mapContainerId("block-two", "map");
		expect(first).not.toBe(second);
	});

	it("falls back when the requested id is not a usable HTML id", () => {
		expect(mapContainerId("block-one", "1campus")).toBe("map-block-one");
		expect(mapContainerId("block one!", "campus")).toBe("campus-blockone");
	});

	it("uses the requested id alone for a standalone map", () => {
		expect(mapElementId(undefined, "campus")).toBe("campus");
		expect(mapElementId("", null)).toBe("map");
		expect(mapElementId("contact-map", "campus")).toBe("campus-contact-map");
	});
});

describe("map view", () => {
	it("keeps finite numbers and drops anything else", () => {
		expect(readMapView(-71.06, 42.35, 9)).toEqual({ longitude: -71.06, latitude: 42.35, zoom: 9 });
		expect(readMapView("0", 51.5, 9)).toBeNull();
		expect(readMapView(0, Number.NaN, 9)).toBeNull();
	});
});

describe("public access token", () => {
	it("accepts a public token and rejects secret or empty values", () => {
		expect(isPublicMapboxToken("pk.eyJhbGciOiJIUzI1NiJ9")).toBe(true);
		expect(isPublicMapboxToken("sk.eyJhbGciOiJIUzI1NiJ9")).toBe(false);
		expect(isPublicMapboxToken("pk.short")).toBe(false);
		expect(isPublicMapboxToken("")).toBe(false);
		expect(isPublicMapboxToken(null)).toBe(false);
	});
});
