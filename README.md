# mapbox

A sandboxed [EmDash](https://emdashcms.com) plugin that shows a [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/example/simple-map/) map on a page.

The plugin owns the access token, the public config route, and the map component. The site owns the page-block schema and renders the component. Sandboxed plugins cannot register a page block themselves, so every site repeats the site steps below. The file paths match the [starter template](https://github.com/emdash-cms/emdash/tree/main/templates/starter).

## Use on a site

Build the plugin once so `dist/` exists, then install it from the site:

```sh
# in the mapbox plugin directory
pnpm install
pnpm run build

# in the site directory
pnpm add file:../mapbox
```

The package name is `mapbox`. A published install uses the same name once this package is no longer private.

### 1. Register the plugin

In `astro.config.mjs`, import the package and pass it to EmDash. On Node, the plugin runs in-process through `plugins`:

```js
import emdash from "emdash/astro";
import mapbox from "mapbox";

export default defineConfig({
  integrations: [
    emdash({
      plugins: [mapbox],
      // database, storage, and the rest of the site config stay as they are
    }),
  ],
});
```

On a host that has a sandbox runner, pass the same descriptor as `sandboxed: [mapbox]` and leave `plugins` for in-process plugins.

The site needs `EMDASH_ENCRYPTION_KEY` in its environment. The access token is stored as an encrypted plugin secret. Generate a key with `pnpm exec emdash secrets generate` and put the printed value in `.env`. Do not commit that file.

### 2. Add the block type

In `seed/seed.json`, add a `mapbox_map` block type and allow it on the page blocks field. Editors set the center and zoom here. The token stays in plugin settings.

```json
{
  "slug": "mapbox_map",
  "label": "Map",
  "description": "A Mapbox map. Remember to set the access token in plugin settings.",
  "icon": "map-pin",
  "category": "Mapbox",
  "currentVersion": 1,
  "versions": [
    {
      "version": 1,
      "fields": [
        {
          "slug": "longitude",
          "label": "Center longitude",
          "type": "number",
          "required": true,
          "defaultValue": 0.0,
          "validation": { "min": -180, "max": 180 }
        },
        {
          "slug": "latitude",
          "label": "Center latitude",
          "type": "number",
          "required": true,
          "defaultValue": 51.4779,
          "validation": { "min": -90, "max": 90 }
        },
        {
          "slug": "zoom",
          "label": "Zoom level (0 to 22)",
          "type": "number",
          "required": true,
          "defaultValue": 9,
          "validation": { "min": 0, "max": 22 }
        },
        {
          "slug": "fly_to",
          "label": "Fly to a pin on click",
          "type": "boolean",
          "defaultValue": true
        },
        {
          "slug": "fly_to_zoom",
          "label": "Fly to zoom level (from 0 to 8)",
          "type": "integer",
          "defaultValue": 2,
          "validation": { "min": 0, "max": 8 }
        },
        {
          "slug": "pins",
          "label": "Pins (up to 100)",
          "type": "repeater",
          "validation": {
            "maxItems": 100,
            "subFields": [
              {
                "slug": "longitude",
                "label": "Longitude (east-west, -180 to 180)",
                "type": "number",
                "required": true
              },
              {
                "slug": "latitude",
                "label": "Latitude (north-south, -90 to 90)",
                "type": "number",
                "required": true
              },
              { "slug": "text", "label": "Popup text", "type": "text" },
              { "slug": "image", "label": "Popup image", "type": "image" },
              { "slug": "link", "label": "Popup link", "type": "url" }
            ]
          }
        },
        {
          "slug": "container_id",
          "label": "Container ID (optional). Defaults to map. The block id is appended so two maps on one page stay unique.",
          "type": "string",
          "validation": { "pattern": "^(?:$|[A-Za-z][A-Za-z0-9_-]*)$" }
        },
        {
          "slug": "anchor_id",
          "label": "Section ID (lowercase, for links like /#map)",
          "type": "string",
          "validation": { "pattern": "^(?:$|[a-z][a-z0-9_-]*)$" }
        }
      ]
    }
  ]
}
```

Allow `"mapbox_map"` on the blocks field that should offer the map. The starter template's pages collection stores body copy in a Portable Text field named `content`, so add a blocks field for the map. This one is named `layout`:

```json
{
  "slug": "layout",
  "label": "Layout",
  "type": "blocks",
  "validation": {
    "allowedTypes": ["mapbox_map"],
    "maxItems": 20
  }
}
```

On a blocks field that already exists, add `"mapbox_map"` to its `allowedTypes` and keep the types that field already allows.

A new, empty database applies `seed/seed.json` on first start. A database that already has content does not pick up a new block type on its own. From the site directory, apply the schema and leave existing pages alone:

```sh
pnpm exec emdash seed seed/seed.json --no-content --on-conflict update
```

`--on-conflict update` also writes site settings that are stored in the seed. Restart the dev server afterward. EmDash regenerates `emdash-env.d.ts`. Leave that file generated. The block union is named from the collection and the field, so a pages field named `layout` produces `PageLayoutBlock`.

### 3. Render the block

Import `Mapbox` from `mapbox/block`. The starter template renders a page in `src/pages/[slug].astro`. Register the component for `mapbox_map` and pass the blocks field to `<Blocks>` there, next to the existing `<PortableText>`:

```astro
---
import { Blocks, defineBlockComponents, PortableText } from "emdash/ui";
import type { PageLayoutBlock } from "../../emdash-env";
import Mapbox from "mapbox/block";

const components = defineBlockComponents<PageLayoutBlock>({
	mapbox_map: Mapbox,
});
---

<article>
	<h1>{page.data.title}</h1>
	<PortableText value={page.data.content} />
	<Blocks value={page.data.layout} components={components} />
</article>
```

`defineBlockComponents` needs one component for every `_type` that field allows. Add `mapbox_map: Mapbox` to the map you already pass to `<Blocks>` when the page already has other block types. Use the generated union for that field in place of `PageLayoutBlock`. To style the pin popup, register the site component from [Style the popup](#style-the-popup) instead of `mapbox/block`.

Each map accepts up to 100 pins. A pin needs a longitude and latitude. Popup text, a popup image, and a popup link are optional. A pin with any of those opens a popup on click, on hover with a fine pointer, and with Enter or Space. `fly_to` defaults to on. A click on a pin then flies the camera to that pin and zooms in by `fly_to_zoom` levels (2 unless the editor sets another whole number from 0 to 8). Enter or Space does the same flight. A click on the map that misses every pin, or the popup close button, closes an open popup and flies back to the block's center and original zoom. Escape dismisses the popup and leaves the camera where it is. Turn `fly_to` off and clicks only open and close the popup. The popup shows those elements from the page. Editor text is not inserted as HTML. When the pin has a link, one link wraps the popup body, and a click on that body follows it. The link must be an `http(s)` URL or a same-site path. A pin with none of the three stays a marker, and a click still flies to it while `fly_to` is on.

### Style the popup

The popup body can be an Astro component. The plugin renders it once for each pin that has text, an image, or a link, and passes:

| Prop    | What it is                                                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `text`  | The pin's popup text, when the editor entered some.                                                                                                          |
| `image` | `{ src, alt, width?, height? }` when the pin has an image. `src` is an `http(s)` URL or a same-site path.                                                    |
| `link`  | The popup link, when the editor entered a safe one. Wrap the body in one `<a href={link}>` so a click on the content follows it. The default body does this. |
| `label` | A short name for the pin: the text, otherwise the image alt, otherwise "Map pin".                                                                            |

`MapPinImage` comes from `mapbox/pins`. Put the component's layout and `<style>` in the site, for example `src/components/PinPopup.astro`. The rules in that `<style>` stay attached to these elements after Mapbox moves them into the popup. Leave the component server-rendered, with no `client:` directive. The arrow, close button, and padding are Mapbox's frame. That frame has the class `mapbox-map-popup`, so site CSS can target `.mapbox-map-popup` when the frame itself should change. Omit `popup` and the plugin renders an image and a paragraph, wrapped in the link when the pin has one.

```astro
---
import type { MapPinImage } from "mapbox/pins";

interface Props {
	text?: string;
	image?: MapPinImage;
	label: string;
	link?: string;
}

const { text, image, label, link } = Astro.props;
const caption = text || (!image && link ? label : "");
const figure = (
	<figure class="pin-popup">
		{image && <img src={image.src} alt={image.alt} width={image.width} height={image.height} />}
		{caption && <figcaption>{caption}</figcaption>}
	</figure>
);
---

{link ? <a href={link}>{figure}</a> : figure}

<style>
	.pin-popup {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		max-inline-size: 16rem;
	}

	.pin-popup img {
		display: block;
		inline-size: 100%;
		block-size: auto;
		max-block-size: 10rem;
		object-fit: cover;
		border-radius: 0.5rem;
	}

	.pin-popup figcaption {
		margin: 0;
		color: var(--color-text);
		font: 500 0.95rem/1.4 var(--font-heading, sans-serif);
		white-space: pre-wrap;
	}
</style>
```

`<Blocks>` renders the component you register, and it does not take a `popup` prop of its own. Register a thin site component that passes `PinPopup` through to `mapbox/block`:

```astro
---
import type { BlockComponentProps } from "emdash/ui";
import Mapbox from "mapbox/block";
import type { PageLayoutBlock } from "../../emdash-env";
import PinPopup from "./PinPopup.astro";

type Props = BlockComponentProps<Extract<PageLayoutBlock, { _type: "mapbox_map" }>>;
---

<Mapbox {...Astro.props} popup={PinPopup} />
```

```astro
import MapboxBlock from "../components/Mapbox.astro";

const components = defineBlockComponents<PageLayoutBlock>({
	mapbox_map: MapboxBlock,
});
```

A map that is not a page block takes the same props. `flyTo` defaults to on and `flyToZoom` defaults to `2` (a whole number from 0 to 8): `<Mapbox popup={PinPopup} longitude={-71.06776} latitude={42.35816} zoom={9} flyToZoom={4} />`. Pass `flyTo={false}` to leave the camera still.

```astro
<Mapbox
	longitude={-71.06776}
	latitude={42.35816}
	zoom={9}
	pins={[
		{
			longitude: -71.06,
			latitude: 42.36,
			text: "Office",
			image: { src: "https://example.com/office.jpg", alt: "Front door" },
		},
	]}
/>
```

`<Blocks>` passes `value`, `blockKey`, and `index` into the component. The canvas id is `{container id or "map"}-{block key}`. A block whose key is `contact-map` and whose container id is empty renders as `map-contact-map`. `anchor_id` is the section id used by links such as `/about#map`.

The same component can sit on a page by itself. `containerId` is optional and defaults to `map`. Give each map its own id when a page has more than one.

```astro
---
import Mapbox from "mapbox/block";
---

<Mapbox longitude={-71.06776} latitude={42.35816} zoom={9} containerId="office" />
```

### 4. Save a token and add the block

In the admin, open the Mapbox plugin settings and save **Mapbox access token**. Use a public token from [account.mapbox.com](https://account.mapbox.com/). It starts with `pk.`. Mapbox GL reads the token in the browser, so restrict it by URL. Secret tokens (`sk.`) are stored and are not returned by `GET /_emdash/api/plugins/mapbox/mapConfig`.

Until a `pk.` token is saved, the block shows: "Add a public Mapbox access token (pk.) in the Mapbox plugin settings."

Add a **Map** block on a page. Longitude is east-west, latitude is north-south, and Mapbox receives them as `[longitude, latitude]`. The block defaults are longitude `0`, latitude `51.4779`, and zoom `9`. The same block type, layout field, and example page are in `seed/seed.json` in this package.

To seed a page instead of using the editor, put this object in that page's blocks field:

```json
{
  "_type": "mapbox_map",
  "_version": 1,
  "_key": "office-map",
  "longitude": -71.06776,
  "latitude": 42.35816,
  "zoom": 9,
  "fly_to": true,
  "fly_to_zoom": 2,
  "anchor_id": "map",
  "pins": [
    {
      "longitude": -71.06,
      "latitude": 42.36,
      "text": "Office",
      "link": "https://example.com/office"
    }
  ]
}
```

### What the visitor sees

The block fills its parent (`inline-size` and `block-size` are `100%`). In normal page flow the parent has no set height, so the block keeps a 16:9 box and the map canvas fills that box. Give the parent a block size when the map should take a different height.

The site bundle includes the `mapbox-gl` package at v3.36.0. Map tiles and the Standard style still load from Mapbox. The map keeps attribution. It does not pan, zoom, or rotate, so the page can scroll across it. While `fly_to` is on, a click on a pin flies the camera to that pin and zooms in by the block's `fly_to_zoom` levels. A click on the map that misses every pin, or the popup close button, flies back to the block's center and original zoom. `prefers-reduced-motion: reduce` skips that flight and sets `fadeDuration` to `0`.

## Develop

```sh
pnpm install
pnpm run validate
pnpm run typecheck
pnpm run test
pnpm run build
```

`pnpm run dev` in this directory rebuilds the plugin on save. Reinstall or refresh the site link after a build when the site resolves `file:../mapbox`.

`pnpm run test` builds the plugin and runs its tests through Worker Loader using EmDash's production sandbox wrapper and host bridge.

## Publish

```sh
pnpm run login -- alice.example.com
pnpm run publish          # builds and uploads artifacts to your PDS
```

To publish from GitHub Actions, run `pnpm run release:setup`. The command creates one shared workflow at the Git repository root.

## Version bumps

Bump `version` in `package.json` when you ship a release. `emdash-plugin.jsonc` omits `version` on purpose. The build reads it from `package.json`. Bump major for breaking changes, minor for new routes or hooks, and patch for fixes.

Bump the version whenever `capabilities`, `allowedHosts`, or `storage` change in the manifest. Installed users have consented to the previous trust contract.
