# Initial-break aerial plates

North-up square plates (1254 x 1254) for the Atlas and world-map CRT view of the initial breaks
(`src/atlas-initial-aerial.ts`).

Each `*-clean-v2.jpg` is the real image below, retrieved 2026-10-06, re-rendered on 2026-10-10 with an
image-generation model (Codex image generation), the same way as the first-round plates. The real image
was the strict base: the frame, coastline, reefs, roads and buildings were kept in place; the model
sharpened them and added detail, and removed the baked-in breaking waves and foam so the game's
animated waves are the only surf. So these are AI-edited derivatives of the imagery credited below,
not photographs.

`pipeline-ehukai-clean-v2.jpg`, `sunset-beach-clean-v2.jpg`, `waimea-bay-clean-v2.jpg`,
`lower-trestles-clean-v2.jpg`, `duranbah-point-danger-clean-v2.jpg`,
`skeleton-bay-pelican-point-clean-v2.jpg`, `g-land-plengkung-clean-v2.jpg`, `nias-lagundri-clean-v2.jpg`,
`macaronis-pagai-clean-v2.jpg`, `temae-moorea-clean-v2.jpg`, `beran-island-ailinglaplap-clean-v2.jpg`,
`angourie-point-clean-v2.jpg` (added 2026-10-22, its greens graded a little deeper after the re-render)

The source images (`*-usgs-v1.jpg`, `*-s2-v1.jpg`) were single real images, cropped and resampled to
1254 x 1254 with a light contrast/colour lift. They are no longer shipped; their sources follow.

## USGS orthoimagery (public domain)

`pipeline-ehukai-usgs-v1.jpg`, `sunset-beach-usgs-v1.jpg`, `waimea-bay-usgs-v1.jpg`,
`lower-trestles-usgs-v1.jpg`

U.S. Geological Survey, The National Map: Orthoimagery (USGSImageryOnly basemap,
https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer).
A U.S. Government work, in the public domain.

## Copernicus Sentinel-2 (free and open)

`duranbah-point-danger-s2-v1.jpg` (S2A_56JNP_20230530), `skeleton-bay-pelican-point-s2-v1.jpg`
(S2B_33KVQ_20260816), `g-land-plengkung-s2-v1.jpg` (S2B_49LHL_20230619), `nias-lagundri-s2-v1.jpg`
(S2C_47NLA_20250624), `macaronis-pagai-s2-v1.jpg` (S2B_47MPS_20250527), `temae-moorea-s2-v1.jpg`
(S2B_6KTF_20250531), `beran-island-ailinglaplap-s2-v1.jpg` (S2A_59NKJ_20211230, added 2026-10-08),
`angourie-point-s2-v1.jpg` (S2A_56JNN_20260416, added 2026-10-22)

Contains modified Copernicus Sentinel data 2023-2026. Sentinel-2 L2A true colour (TCI, 10 m),
read from the Sentinel-2 COGs on AWS Open Data (Element 84 Earth Search). Free use, including
commercial, under the Copernicus data policy (Regulation (EU) No 1159/2013), with this attribution.

## Water masks

The wave overlay's water masks are OpenStreetMap coastlines rasterised onto each plate:
© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).
Beran Island's also counts OpenStreetMap's mapped reef (pulled in 230 m from its edges) as land, so the
overlay stays off the reef flat behind the surf line.

Google Earth and other proprietary imagery were not used for these plates.
