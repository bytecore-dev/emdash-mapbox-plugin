# mapbox

A sandboxed [EmDash](https://emdashcms.com) plugin that shows a [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/example/simple-map/) map on a page.

The source repository is [bytecore-dev/emdash-mapbox-plugin](https://github.com/bytecore-dev/emdash-mapbox-plugin).

The plugin owns the access token, the public config route, and the map component. The site owns the page-block schema and renders the component. Sandboxed plugins cannot register a page block themselves, so every site repeats the site steps below. The file paths match the [starter template](https://github.com/emdash-cms/emdash/tree/main/templates/starter).

## Use on a site

Install the package from npm. The npm name is `@bytecore-dev/emdash-mapbox`.

```sh
# in the site directory
npm install @bytecore-dev/emdash-mapbox
```

pnpm and yarn use the same name: `pnpm add @bytecore-dev/emdash-mapbox`.

The EmDash plugin slug stays `mapbox`. Plugin settings and `GET /_emdash/api/plugins/mapbox/mapConfig` keep that slug. Imports use the npm name, for example `@bytecore-dev/emdash-mapbox/map`.

### 1. Register the plugin

In `astro.config.mjs`, import the package and pass it to EmDash. On Node, the plugin runs in-process through `plugins`:

```js
import emdash from "emdash/astro";
import mapbox from "@bytecore-dev/emdash-mapbox";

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

### 2. Add the block types

The plugin ships five blocks. Each one is a single component file, and each one does one job. The block definitions live in `seed/seed.json` in this package. That file is an example seed, not a full site. Copy it onto the site under its own name and apply it from the site directory:

```sh
cp node_modules/@bytecore-dev/emdash-mapbox/seed/seed.json seed/mapbox.json
pnpm exec emdash seed seed/mapbox.json --database ./data.db --no-content --on-conflict update
```

Leave the site's own `seed/seed.json` in place. `package.json` `"emdash.seed"` should keep pointing at the site seed.

`--no-content` skips the sample office page in the plugin seed. The seed command includes sample pages when that flag is absent. `--on-conflict update` writes the five block types when the stored version is compatible. It also writes the `pages` fields declared in that file: `title`, `content`, and a `layout` blocks field. Fields the file does not mention stay as they are. The `layout` field in the plugin seed allows only these five slugs. When the site's `layout` field already allows other block types, add these five slugs to that list in the site seed and apply the site seed. Applying `seed/mapbox.json` would replace that list with the five map slugs.

A site that already saved the earlier combined map block has to keep that saved version. Add a new version for the plain map, and move pages that already have pins onto `mapbox_pins`. The circle and polygon blocks replace the earlier combined area block.

| Block                | Slug             | Import                                | What the editor sets                            |
| -------------------- | ---------------- | ------------------------------------- | ----------------------------------------------- |
| Map                  | `mapbox_map`     | `@bytecore-dev/emdash-mapbox/map`     | Centre and zoom                                 |
| We are here          | `mapbox_here`    | `@bytecore-dev/emdash-mapbox/here`    | Centre, zoom, one pin, and where a directions button sits |
| Pins                 | `mapbox_pins`    | `@bytecore-dev/emdash-mapbox/pin-map` | Centre, zoom, up to 100 pins, and fly-to        |
| Service area         | `mapbox_circle`  | `@bytecore-dev/emdash-mapbox/circle`  | Centre, zoom, a hex colour, and a diameter      |
| Service area outline | `mapbox_polygon` | `@bytecore-dev/emdash-mapbox/polygon` | Centre, zoom, a hex colour, and polygon GeoJSON |

Every block also has an optional container id and a section id. The canvas id is `{container id or the block default}-{block key}`, so two maps on one page stay distinct. The defaults are `map`, `here`, `map`, `circle`, and `polygon`. `anchor_id` is the section id used by links such as `/contact#pins`.

Allow all five slugs on the blocks field that should offer them. The starter template stores body copy in a Portable Text field named `content`, so add a blocks field for the maps. This one is named `layout`:

```json
{
  "slug": "layout",
  "label": "Layout",
  "type": "blocks",
  "validation": {
    "allowedTypes": [
      "mapbox_map",
      "mapbox_here",
      "mapbox_pins",
      "mapbox_circle",
      "mapbox_polygon"
    ],
    "maxItems": 20
  }
}
```

On a blocks field that already exists, add those slugs to its `allowedTypes` and keep the types that field already allows.

Centre longitude defaults to `0`, latitude to `51.4779`, and zoom to `9`. Longitude is east-west and latitude is north-south. Mapbox receives them as `[longitude, latitude]`.

A new, empty database applies the site seed on first start. It does not read `seed/mapbox.json` unless that file is the seed the site is configured to load. A database that already has content does not pick up a new block type from a later deploy. Run the copy and `emdash seed` commands above, then restart the dev server. EmDash regenerates `emdash-env.d.ts`. Leave that file generated. The block union is named from the collection and the field, so a pages field named `layout` produces `PageLayoutBlock`.

### 3. Render the blocks

Register one component for each slug. The starter template renders a page in `src/pages/[slug].astro`. Pass the blocks field to `<Blocks>` there, next to the existing `<PortableText>`:

```astro
---
import { Blocks, defineBlockComponents, PortableText } from "emdash/ui";
import type { PageLayoutBlock } from "../../emdash-env";
import Map from "@bytecore-dev/emdash-mapbox/map";
import Here from "@bytecore-dev/emdash-mapbox/here";
import PinMap from "@bytecore-dev/emdash-mapbox/pin-map";
import Circle from "@bytecore-dev/emdash-mapbox/circle";
import Polygon from "@bytecore-dev/emdash-mapbox/polygon";

const components = defineBlockComponents<PageLayoutBlock>({
	mapbox_map: Map,
	mapbox_here: Here,
	mapbox_pins: PinMap,
	mapbox_circle: Circle,
	mapbox_polygon: Polygon,
});
---

<article>
	<h1>{page.data.title}</h1>
	<PortableText value={page.data.content} />
	<Blocks value={page.data.layout} components={components} />
</article>
```

`defineBlockComponents` needs one component for every `_type` that field allows. Add these entries to the map you already pass to `<Blocks>` when the page already has other block types. Use the generated union for that field in place of `PageLayoutBlock`.

**Map** (`@bytecore-dev/emdash-mapbox/map`) shows the centre and zoom. It has no pins and the camera stays still.

**We are here** (`@bytecore-dev/emdash-mapbox/here`) draws one pin on that centre. The pin is the label, with an arrow under it pointing down at the location. The label and the arrow share one stroke. It has no close button. The words default to `We are here`. Change the label to change those words. The camera stays still. Popup text and a link belong on the Pins block.

**Show directions button** is a menu on the block. It stays hidden until the editor picks a side or a corner: Top, Right, Bottom, Left, Top left, Top right, Bottom left, or Bottom right. The button reads Get Directions and opens driving directions to the pin. Google Maps is first, then Apple Maps, Waze, Bing Maps, and OpenStreetMap. Each one is a link that opens in a new tab, so the list works with script off. The button uses the browser's popover command where that exists, and the page script does the same where it does not. Copy `seed/seed.json` to the site as `seed/mapbox.json` and run the seed command in [Add the block types](#2-add-the-block-types) when the editor should offer the menu.

**Pins** (`@bytecore-dev/emdash-mapbox/pin-map`) accepts up to 100 pins. A pin needs a longitude and latitude. A pin label, popup text, a popup image, and a popup link are optional. The marker name is the pin label, otherwise the popup text, otherwise the image alt, otherwise "Map pin". `fly_to` defaults to on. A click on a pin then flies the camera to that pin and zooms in by `fly_to_zoom` levels (2 unless the editor sets another whole number from 0 to 8). Enter or Space does the same flight. A click on the map that misses every pin, or the popup close button, closes an open popup and flies back to the block's centre and original zoom. Escape dismisses the popup and leaves the camera where it is. Turn `fly_to` off and clicks only open and close the popup. Editor text is not inserted as HTML. When the pin has a link, one link wraps the popup body, and a click on that body follows it. The link must be an `http(s)` URL or a same-site path. A pin with no popup content stays a marker, and a click still flies to it while `fly_to` is on.

**Service area** (`@bytecore-dev/emdash-mapbox/circle`) fills a circle. The colour is `#RGB` or `#RRGGBB`, and the default is `#0080ff`. The same colour fills the area at half opacity and draws a 2px outline. The diameter is in kilometres, from `0.01` to `20000`, and defaults to `2`. Leave the circle centre empty to use the map centre, or set both a longitude and a latitude. The circle is drawn as a polygon, so the diameter stays the same size on the ground as the zoom changes.

**Service area outline** (`@bytecore-dev/emdash-mapbox/polygon`) uses the same colour on pasted GeoJSON. Paste the `data` object from [Add a polygon to a map using a GeoJSON source](https://docs.mapbox.com/mapbox-gl-js/example/geojson-polygon/). Paste the GeoJSON only, not the HTML page. A `Polygon`, `MultiPolygon`, `Feature`, or `FeatureCollection` is accepted. Points and lines are left out. This is a short version of that example:

```json
{
  "type": "Feature",
  "geometry": {
    "type": "Polygon",
    "coordinates": [
      [
        [-67.13734, 45.13745],
        [-66.96466, 44.8097],
        [-68.03252, 44.3252],
        [-67.13734, 45.13745]
      ]
    ]
  }
}
```

Coordinates are `[longitude, latitude]`. To frame the full Maine polygon from that example, set the block centre to `-68.137343`, `45.137451` and the zoom to `5`.

### Style the popup

The Pins block can render the popup body with an Astro component. The We are here block draws its label on the pin and does not use this component. The plugin renders it once for each pin that has text, an image, or a link, and passes:

| Prop    | What it is                                                                                                                                                   |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `text`  | The pin's popup text, when the editor entered some.                                                                                                          |
| `image` | `{ src, alt, width?, height? }` when the pin has an image. `src` is an `http(s)` URL or a same-site path.                                                    |
| `link`  | The popup link, when the editor entered a safe one. Wrap the body in one `<a href={link}>` so a click on the content follows it. The default body does this. |
| `label` | A short name for the pin: the pin label, otherwise the text, otherwise the image alt, otherwise "Map pin".                                                   |

`MapPinImage` comes from `@bytecore-dev/emdash-mapbox/pins`. Put the component's layout and `<style>` in the site, for example `src/components/PinPopup.astro`. The rules in that `<style>` stay attached to these elements after Mapbox moves them into the popup. Leave the component server-rendered, with no `client:` directive. The arrow, close button, and padding are Mapbox's frame. That frame has the class `mapbox-map-popup`, so site CSS can target `.mapbox-map-popup` when the frame itself should change. Omit `popup` and the plugin renders an image and a paragraph, wrapped in the link when the pin has one.

```astro
---
import type { MapPinImage } from "@bytecore-dev/emdash-mapbox/pins";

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

`<Blocks>` renders the component you register, and it does not take a `popup` prop of its own. Register a thin site file for the Pins block and pass `PinPopup` through. The We are here block does not take that component.

`src/components/HereBlock.astro`:

```astro
---
import type { BlockComponentProps } from "emdash/ui";
import Here from "@bytecore-dev/emdash-mapbox/here";
import type { PageLayoutBlock } from "../../emdash-env";

type Props = BlockComponentProps<Extract<PageLayoutBlock, { _type: "mapbox_here" }>>;
---

<Here {...Astro.props} />
```

`src/components/PinsBlock.astro`:

```astro
---
import type { BlockComponentProps } from "emdash/ui";
import PinMap from "@bytecore-dev/emdash-mapbox/pin-map";
import type { PageLayoutBlock } from "../../emdash-env";
import PinPopup from "./PinPopup.astro";

type Props = BlockComponentProps<Extract<PageLayoutBlock, { _type: "mapbox_pins" }>>;
---

<PinMap {...Astro.props} popup={PinPopup} />
```

```astro
import HereBlock from "../components/HereBlock.astro";
import PinsBlock from "../components/PinsBlock.astro";

const components = defineBlockComponents<PageLayoutBlock>({
	mapbox_here: HereBlock,
	mapbox_pins: PinsBlock,
});
```

A map that is not a page block takes the same props. On the pins map, `flyTo` defaults to on and `flyToZoom` defaults to `2` (a whole number from 0 to 8):

```astro
<PinMap
	longitude={-71.06776}
	latitude={42.35816}
	zoom={12}
	flyToZoom={2}
	pins={[
		{
			longitude: -71.06776,
			latitude: 42.35816,
			label: "Office",
			text: "Front door",
			link: "https://example.com/office",
		},
	]}
/>
```

Pass `flyTo={false}` to leave the camera still. The basic map is `<Map longitude={-71.06776} latitude={42.35816} zoom={11} />`.

### 4. Save a token and add a block

In the admin, open the Mapbox plugin settings and save **Mapbox access token**. Use a public token from [account.mapbox.com](https://account.mapbox.com/). It starts with `pk.`. Mapbox GL reads the token in the browser, so restrict it by URL. Secret tokens (`sk.`) are stored and are not returned by `GET /_emdash/api/plugins/mapbox/mapConfig`.

Until a `pk.` token is saved, the block shows: "Add a public Mapbox access token (pk.) in the Mapbox plugin settings."

Add the block that matches the page: **Map**, **We are here**, **Pins**, **Service area**, or **Service area outline**. `seed/seed.json` in this package includes all five block types and one office page that uses each of them.

### What the visitor sees

The block fills its parent (`inline-size` and `block-size` are `100%`). In normal page flow the parent has no set height, so the block keeps a 16:9 box and the map canvas fills that box. Give the parent a block size when the map should take a different height.

The site bundle includes the `mapbox-gl` package at v3.36.0. Map tiles and the Standard style still load from Mapbox. The map keeps attribution. It does not pan, zoom, or rotate, so the page can scroll across it. On the Pins block, while `fly_to` is on, a click on a pin flies the camera to that pin and zooms in by the block's `fly_to_zoom` levels. A click on the map that misses every pin, or the popup close button, flies back to the block's centre and original zoom. `prefers-reduced-motion: reduce` skips that flight and sets `fadeDuration` to `0`.

## Redeploy

Use this on a site that already runs the plugin, after a new version is on npm.

```sh
# in the site directory
npm install @bytecore-dev/emdash-mapbox@latest
```

pnpm: `pnpm update @bytecore-dev/emdash-mapbox`. Stop the dev server and start it again.

Copy the plugin seed onto the site again and apply it when the block definitions changed. Repeat the commands from [Add the block types](#2-add-the-block-types):

```sh
cp node_modules/@bytecore-dev/emdash-mapbox/seed/seed.json seed/mapbox.json
pnpm exec emdash seed seed/mapbox.json --database ./data.db --no-content --on-conflict update
```

`emdash seed` updates the local SQLite database. `./data.db` is the default. Deploying the site does not apply this seed to a database that has already finished setup. Change a live database from the admin, or follow [Evolving a deployed site's schema](https://docs.emdashcms.com/deployment/schema-evolution/).

The map components stay in this package. Register `@bytecore-dev/emdash-mapbox/map`, `@bytecore-dev/emdash-mapbox/here`, `@bytecore-dev/emdash-mapbox/pin-map`, `@bytecore-dev/emdash-mapbox/circle`, and `@bytecore-dev/emdash-mapbox/polygon` in the page, as in [Render the blocks](#3-render-the-blocks). No block template directory has to be copied for the maps to render.

Copy a component into the site when that block should use site markup. [Style the popup](#style-the-popup) has the files:

| Site file                        | When to add it                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/components/PinPopup.astro`  | The Pins popup should use the site's layout. The We are here label does not use it.                |
| `src/components/PinsBlock.astro` | The Pins block should pass `PinPopup` or sit in site markup. Register this file for `mapbox_pins`. |
| `src/components/HereBlock.astro` | The We are here block should sit in site markup. Register this file for `mapbox_here`.             |

Put the site's classes on those wrappers. Register the site file in `defineBlockComponents` in place of the package import. The Map, Service area, and Service area outline blocks use the same pattern when they need a site wrapper: a one-element component that renders `@bytecore-dev/emdash-mapbox/map`, `@bytecore-dev/emdash-mapbox/circle`, or `@bytecore-dev/emdash-mapbox/polygon`.

Deploy the site the same way as any other site change. The plugin is a dependency of that build. On Node, restart the server process with the new build. Save the Mapbox access token again only on a database that does not already have one.
