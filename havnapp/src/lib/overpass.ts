import type { HarborFeatureProps, HarborType } from '../types/harbor'

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'

function determineType(tags: Record<string, string>): HarborType {
  const seamark = tags['seamark:type']
  const leisure = tags['leisure']
  if (seamark === 'marina' || leisure === 'marina') return 'marina'
  if (seamark === 'anchorage') return 'anchorage'
  if (seamark === 'harbour') return 'small'
  return 'unknown'
}

interface OverpassNode {
  type: 'node'
  id: number
  lat: number
  lon: number
  tags: Record<string, string>
}

interface OverpassResponse {
  elements: OverpassNode[]
}

export type HarborFeatureCollection = GeoJSON.FeatureCollection<GeoJSON.Point, HarborFeatureProps>

export async function fetchHarborsForBbox(
  south: number,
  west: number,
  north: number,
  east: number,
  signal?: AbortSignal
): Promise<HarborFeatureCollection> {
  const bboxStr = `${south.toFixed(4)},${west.toFixed(4)},${north.toFixed(4)},${east.toFixed(4)}`

  const query = `
[out:json][timeout:20];
(
  node["seamark:type"="harbour"](${bboxStr});
  node["seamark:type"="marina"](${bboxStr});
  node["seamark:type"="anchorage"](${bboxStr});
  node["leisure"="marina"](${bboxStr});
);
out body;
`.trim()

  const response = await fetch(OVERPASS_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `data=${encodeURIComponent(query)}`,
    signal,
  })

  if (!response.ok) {
    throw new Error(`Overpass API error: ${response.status}`)
  }

  const json: OverpassResponse = await response.json()

  const features: GeoJSON.Feature<GeoJSON.Point, HarborFeatureProps>[] =
    json.elements.map((node) => {
      const tags = node.tags ?? {}
      const depthRaw = tags['seamark:harbour:depth'] ?? tags['depth']
      const depth = depthRaw ? parseFloat(depthRaw) : null

      const facilities: string[] = []
      if (tags['fuel'] === 'yes' || tags['seamark:fuel:diesel'] === 'yes') facilities.push('fuel')
      if (tags['water'] === 'yes') facilities.push('water')
      if (tags['electricity'] === 'yes') facilities.push('electricity')
      if (tags['shower'] === 'yes') facilities.push('shower')
      if (tags['sanitation_dump_station'] === 'yes') facilities.push('dump_station')

      return {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [node.lon, node.lat] },
        properties: {
          id: `osm-${node.id}`,
          name: tags['name'] ?? tags['seamark:name'] ?? 'Ukjent havn',
          depth,
          price: null,
          facilities,
          notes: tags['description'] ?? tags['note'] ?? null,
          type: determineType(tags),
          source: 'overpass',
        },
      }
    })

  return { type: 'FeatureCollection', features }
}
