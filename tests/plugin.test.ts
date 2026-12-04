import { afterEach, describe, expect, it } from "vitest";

import { createPluginRuntimeTestHost, type PluginRuntimeTestHost } from "@emdash-cms/plugin-test";

const PUBLIC_TOKEN = "pk.eyJhbGciOiJIUzI1NiJ9.test-public-token";
const SECRET_TOKEN = "sk.eyJhbGciOiJIUzI1NiJ9.test-secret-token";

process.env.EMDASH_ENCRYPTION_KEY = "emdash_enc_v1_B4A1DcZsy2vQMEHt7Pw9WvlT02VNavudtmsgGUGoJK4";

let host: PluginRuntimeTestHost | undefined;

afterEach(async () => {
	await host?.dispose();
	host = undefined;
});

describe("mapConfig", () => {
	it("returns no token until a public access token is saved", async () => {
		host = await createPluginRuntimeTestHost();
		await expect(host.transport.invokeRoute("mapConfig")).resolves.toEqual({ accessToken: null });
	});

	it("returns a saved public token and stores it encrypted", async () => {
		host = await createPluginRuntimeTestHost();
		const saved = await host.actions.plugin.updateSettings({
			mapboxAccessToken: PUBLIC_TOKEN,
		});
		expect(saved.success, JSON.stringify(saved)).toBe(true);

		const stored = await host.inspect.settings.raw("mapboxAccessToken");
		expect(JSON.stringify(stored)).not.toContain(PUBLIC_TOKEN);
		await expect(host.transport.invokeRoute("mapConfig")).resolves.toEqual({
			accessToken: PUBLIC_TOKEN,
		});
	});

	it("does not return a secret token", async () => {
		host = await createPluginRuntimeTestHost();
		const saved = await host.actions.plugin.updateSettings({
			mapboxAccessToken: SECRET_TOKEN,
		});
		expect(saved.success, JSON.stringify(saved)).toBe(true);
		await expect(host.transport.invokeRoute("mapConfig")).resolves.toEqual({ accessToken: null });
	});
});
