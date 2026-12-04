import { describe, expect, it } from "vitest";

import { MAX_PINS, pinLabel, readPins } from "../src/pins";

describe("readPins", () => {
	it("keeps a pin with coordinates and optional text or image", () => {
		expect(
			readPins([
				{ longitude: -71.06, latitude: 42.35, text: "  Boston  " },
				{
					longitude: -71.1,
					latitude: 42.3,
					image: { src: "https://cdn.example/pin.jpg", alt: "Harbor", width: 800, height: 600 },
				},
				{ longitude: -71.2, latitude: 42.2 },
			]),
		).toEqual([
			{ longitude: -71.06, latitude: 42.35, text: "Boston" },
			{
				longitude: -71.1,
				latitude: 42.3,
				image: { src: "https://cdn.example/pin.jpg", alt: "Harbor", width: 800, height: 600 },
			},
			{ longitude: -71.2, latitude: 42.2 },
		]);
	});

	it("resolves a library image from its storage key", () => {
		const [pin] = readPins([
			{
				longitude: 0,
				latitude: 0,
				image: { id: "01IMG", alt: "Door", meta: { storageKey: "01IMG.jpg" } },
			},
		]);
		expect(pin?.image).toEqual({
			src: "/_emdash/api/media/file/01IMG.jpg",
			alt: "Door",
		});
	});

	it("drops pins with bad coordinates, unsafe images, and entries past the limit", () => {
		const pins = Array.from({ length: MAX_PINS + 5 }, (_, index) => ({
			longitude: index,
			latitude: 0,
		}));
		expect(readPins(pins)).toHaveLength(MAX_PINS);
		expect(
			readPins([
				{ longitude: 181, latitude: 0 },
				{ longitude: 0, latitude: -91 },
				{ longitude: "1", latitude: 2 },
				{ longitude: 1, latitude: 2, image: { src: "javascript:alert(1)" } },
				{ longitude: 3, latitude: 4, image: { meta: { storageKey: "../secret" } } },
				{ longitude: 5, latitude: 6, link: "javascript:alert(1)" },
				{ longitude: 7, latitude: 8, link: "https://example.com/office" },
				{ longitude: 9, latitude: 10, text: "Desk", link: "/contact" },
				null,
			]),
		).toEqual([
			{ longitude: 1, latitude: 2 },
			{ longitude: 3, latitude: 4 },
			{ longitude: 5, latitude: 6 },
			{ longitude: 7, latitude: 8, link: "https://example.com/office" },
			{ longitude: 9, latitude: 10, text: "Desk", link: "/contact" },
		]);
		expect(readPins(undefined)).toEqual([]);
	});
});

describe("pinLabel", () => {
	it("prefers the popup text, then the image alt, then a generic name", () => {
		expect(pinLabel({ longitude: 0, latitude: 0, text: "Hello\nthere" })).toBe("Hello there");
		expect(pinLabel({ longitude: 0, latitude: 0, image: { src: "/a.jpg", alt: "Door" } })).toBe("Door");
		expect(pinLabel({ longitude: 0, latitude: 0 })).toBe("Map pin");
	});
});
