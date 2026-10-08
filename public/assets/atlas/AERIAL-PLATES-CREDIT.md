# Initial-break aerial plates

North-up square plates for the Atlas and world-map CRT view of the ten initial breaks
(`src/atlas-initial-aerial.ts`). Each is a single real image, cropped and resampled to
1254 x 1254 with a light contrast/colour lift; nothing is painted in. Retrieved 2026-10-06.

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
(S2B_6KTF_20250531), `beran-island-ailinglaplap-s2-v1.jpg` (S2A_59NKJ_20211230, added 2026-10-08)

Contains modified Copernicus Sentinel data 2023-2026. Sentinel-2 L2A true colour (TCI, 10 m),
read from the Sentinel-2 COGs on AWS Open Data (Element 84 Earth Search). Free use, including
commercial, under the Copernicus data policy (Regulation (EU) No 1159/2013), with this attribution.

## Water masks

The wave overlay's water masks are OpenStreetMap coastlines rasterised onto each plate:
© OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).
Beran Island's also counts OpenStreetMap's mapped reef (pulled in 230 m from its edges) as land, so the
overlay stays off the reef flat behind the surf line.

Google Earth and other proprietary imagery were not used for these plates.
