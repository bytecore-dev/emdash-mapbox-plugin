import { describe, expect, it } from "vitest";

import { circleFeature, readArea, readAreaColor } from "../src/area";

describe("area colour", () => {
	it("accepts hex colours and expands short form", () => {
		expect(readAreaColor("#0080ff")).toBe("#0080ff");
		expect(readAreaColor("#ABC")).toBe("#aabbcc");
		expect(readAreaColor("red")).toBe("#0080ff");
		expect(readAreaColor("javascript:alert(1)")).toBe("#0080ff");
	});
});

describe("circle area", () => {
	it("uses the map centre when the circle centre is empty", () => {
		const area = readArea({
			kind: "circle",
			longitude: -71.06,
			latitude: 42.36,
			diameterKm: 2,
		});
		expect(area.message).toBeNull();
		expect(area.data?.type).toBe("Feature");
		const ring = area.data?.type === "Feature" ? area.data.geometry.coordinates[0] : undefined;
		expect(ring?.[0]).toEqual(ring?.[ring.length - 1]);
		expect(ring?.length).toBe(65);
	});

	it("places the north edge about one kilometre away for a two kilometre diameter", () => {
		const feature = circleFeature(0, 0, 2);
		const north = feature.geometry.coordinates[0]?.[0];
		expect(north?.[0]).toBeCloseTo(0, 5);
		expect(north?.[1]).toBeCloseTo(1 / 111.195, 2);
	});

	it("rejects a missing diameter and a one-sided circle centre", () => {
		expect(readArea({ kind: "circle", longitude: 0, latitude: 0 }).message).toMatch(/diameter/);
		expect(
			readArea({ kind: "circle", longitude: 0, latitude: 0, circleLongitude: 10 }).message,
		).toMatch(/centre/);
	});
});

describe("geojson area", () => {
	it("keeps a polygon feature and drops properties", () => {
		const area = readArea({
			kind: "geojson",
			longitude: 0,
			latitude: 0,
			geojson: JSON.stringify({
				type: "Feature",
				properties: { name: "<script>" },
				geometry: {
					type: "Polygon",
					coordinates: [
						[
							[0, 0],
							[1, 0],
							[1, 1],
							[0, 0],
						],
					],
				},
			}),
		});
		expect(area.message).toBeNull();
		expect(area.data).toEqual({
			type: "Feature",
			properties: {},
			geometry: {
				type: "Polygon",
				coordinates: [
					[
						[0, 0],
						[1, 0],
						[1, 1],
						[0, 0],
					],
				],
			},
		});
	});

	it("closes an open ring and ignores points in a collection", () => {
		const area = readArea({
			kind: "geojson",
			longitude: 0,
			latitude: 0,
			geojson: {
				type: "FeatureCollection",
				features: [
					{ type: "Feature", geometry: { type: "Point", coordinates: [0, 0] }, properties: {} },
					{
						type: "Feature",
						geometry: {
							type: "Polygon",
							coordinates: [
								[
									[2, 2],
									[3, 2],
									[3, 3],
								],
							],
						},
						properties: {},
					},
				],
			},
		});
		expect(area.data?.type).toBe("Feature");
		const ring = area.data?.type === "Feature" ? area.data.geometry.coordinates[0] : undefined;
		expect(ring).toEqual([
			[2, 2],
			[3, 2],
			[3, 3],
			[2, 2],
		]);
	});

	it("rejects coordinates outside the valid range", () => {
		const area = readArea({
			kind: "geojson",
			longitude: 0,
			latitude: 0,
			geojson: {
				type: "Polygon",
				coordinates: [
					[
						[0, 0],
						[200, 0],
						[0, 1],
						[0, 0],
					],
				],
			},
		});
		expect(area.data).toBeNull();
		expect(area.message).toMatch(/GeoJSON/);
	});
});
