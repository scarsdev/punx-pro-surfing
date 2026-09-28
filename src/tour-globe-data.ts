export type GlobePoint = readonly [longitude: number, latitude: number];

export type GlobePolygon = {
  readonly name: string;
  readonly points: readonly GlobePoint[];
};

type GeoJsonGeometry =
  | { readonly type: 'Polygon'; readonly coordinates: readonly (readonly (readonly [number, number])[])[] }
  | { readonly type: 'MultiPolygon'; readonly coordinates: readonly (readonly (readonly (readonly [number, number])[])[])[] };

type GeoJsonFeature = {
  readonly type: 'Feature';
  readonly properties?: { readonly NAME?: string; readonly ADMIN?: string };
  readonly geometry: GeoJsonGeometry | null;
};

type GeoJsonCollection = {
  readonly type: 'FeatureCollection';
  readonly features: readonly GeoJsonFeature[];
};

/**
 * Natural Earth 1:110m country outlines are staged under public/assets. The
 * data is loaded from the local build output only, so playback has no remote
 * dependency. Country labels are discarded and only exterior rings are
 * rendered for this broadcast-scale globe.
 */
export async function loadWorldPolygons(): Promise<GlobePolygon[]> {
  const response = await fetch('/assets/tour-globe/world.geojson');
  if (!response.ok) {
    throw new Error(`World outline asset failed with HTTP ${response.status}`);
  }
  const collection = (await response.json()) as GeoJsonCollection;
  const polygons: GlobePolygon[] = [];

  for (const feature of collection.features) {
    if (!feature.geometry) {
      continue;
    }
    const name = feature.properties?.NAME ?? feature.properties?.ADMIN ?? 'country';
    const rings = feature.geometry.type === 'Polygon'
      ? [feature.geometry.coordinates[0]]
      : feature.geometry.coordinates.map((polygon) => polygon[0]);

    rings.forEach((ring, ringIndex) => {
      const points = unwrapAntimeridian(ring);
      if (points.length >= 3) {
        polygons.push({ name: `${name}-${ringIndex}`, points });
      }
    });
  }

  if (polygons.length === 0) {
    throw new Error('World outline asset contained no exterior rings');
  }
  return polygons;
}

function unwrapAntimeridian(ring: readonly (readonly [number, number])[]): GlobePoint[] {
  if (ring.length === 0) {
    return [];
  }
  const points: GlobePoint[] = [];
  let previousLongitude = ring[0][0];
  points.push([previousLongitude, ring[0][1]]);

  for (let index = 1; index < ring.length; index += 1) {
    let longitude = ring[index][0];
    while (longitude - previousLongitude > 180) {
      longitude -= 360;
    }
    while (longitude - previousLongitude < -180) {
      longitude += 360;
    }
    points.push([longitude, ring[index][1]]);
    previousLongitude = longitude;
  }
  return points;
}
