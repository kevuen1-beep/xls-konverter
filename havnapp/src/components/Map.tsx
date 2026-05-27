import { useEffect, useRef, useCallback } from 'react'
import * as maplibregl from 'maplibre-gl'
import type { GeoJSONSource, LngLatBounds, StyleSpecification } from 'maplibre-gl'
import { createRoot } from 'react-dom/client'
import { fetchHarborsForBbox } from '../lib/overpass'
import { fetchSupabaseHarbors } from '../lib/supabase'
import HarborPopup from './HarborPopup'
import type { HarborFeatureProps, SupabaseHarbor } from '../types/harbor'

const HARBOR_SOURCE = 'harbors'
const HARBOR_CIRCLES = 'harbor-circles'
const HARBOR_LABELS = 'harbor-labels'

const TYPE_COLORS: Record<string, string> = {
  marina: '#d4a843',
  anchorage: '#1a64b4',
  small: '#0e7c7b',
  unknown: '#8a9ab0',
}

function buildNauticalStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      osm: {
        type: 'raster',
        tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxzoom: 19,
      },
      openseamap: {
        type: 'raster',
        tiles: ['https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© <a href="https://www.openseamap.org">OpenSeaMap</a>',
        maxzoom: 18,
      },
    },
    layers: [
      {
        id: 'osm-tiles',
        type: 'raster',
        source: 'osm',
        paint: { 'raster-opacity': 0.85 },
      },
      {
        id: 'openseamap-tiles',
        type: 'raster',
        source: 'openseamap',
        paint: { 'raster-opacity': 0.9 },
      },
    ],
  }
}

function buildSatelliteStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      satellite: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution: '© Esri',
        maxzoom: 19,
      },
      openseamap: {
        type: 'raster',
        tiles: ['https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png'],
        tileSize: 256,
        attribution: '© <a href="https://www.openseamap.org">OpenSeaMap</a>',
        maxzoom: 18,
      },
    },
    layers: [
      {
        id: 'satellite-tiles',
        type: 'raster',
        source: 'satellite',
        paint: { 'raster-opacity': 1 },
      },
      {
        id: 'openseamap-tiles',
        type: 'raster',
        source: 'openseamap',
        paint: { 'raster-opacity': 0.85 },
      },
    ],
  }
}

interface MapProps {
  mapStyle: 'nautical' | 'satellite'
  showHarbors: boolean
}

export default function Map({ mapStyle, showHarbors }: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const supabaseHarborsRef = useRef<SupabaseHarbor[]>([])
  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const currentStyleRef = useRef<'nautical' | 'satellite'>('nautical')

  function mergeHarbors(
    overpassFeatures: GeoJSON.Feature<GeoJSON.Point, HarborFeatureProps>[],
    supabaseHarbors: SupabaseHarbor[]
  ): GeoJSON.FeatureCollection<GeoJSON.Point, HarborFeatureProps> {
    const merged = [...overpassFeatures]
    const usedIds = new Set<string>()

    for (let i = 0; i < merged.length; i++) {
      const feat = merged[i]
      const [lon, lat] = feat.geometry.coordinates
      const match = supabaseHarbors.find((sb) => {
        const dlat = sb.lat - lat
        const dlng = sb.lng - lon
        return Math.sqrt(dlat * dlat + dlng * dlng) < 0.0005
      })
      if (match) {
        usedIds.add(match.id)
        merged[i] = {
          ...feat,
          properties: {
            ...feat.properties,
            name: match.name,
            depth: match.depth,
            price: match.price,
            facilities: match.facilities ?? [],
            notes: match.notes,
            type: match.type,
            source: 'supabase',
          },
        }
      }
    }

    for (const sb of supabaseHarbors) {
      if (!usedIds.has(sb.id)) {
        merged.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [sb.lng, sb.lat] },
          properties: {
            id: sb.id,
            name: sb.name,
            depth: sb.depth,
            price: sb.price,
            facilities: sb.facilities ?? [],
            notes: sb.notes,
            type: sb.type,
            source: 'supabase',
          },
        })
      }
    }

    return { type: 'FeatureCollection', features: merged }
  }

  const fetchAndUpdate = useCallback(async (bounds: LngLatBounds) => {
    if (abortRef.current) abortRef.current.abort()
    abortRef.current = new AbortController()

    try {
      const fc = await fetchHarborsForBbox(
        bounds.getSouth(),
        bounds.getWest(),
        bounds.getNorth(),
        bounds.getEast(),
        abortRef.current.signal
      )
      const merged = mergeHarbors(fc.features, supabaseHarborsRef.current)
      const map = mapRef.current
      if (!map) return
      const source = map.getSource(HARBOR_SOURCE) as GeoJSONSource | undefined
      source?.setData(merged)
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return
      console.error('Overpass fetch failed:', err)
    }
  }, [])

  const addHarborLayers = useCallback((map: maplibregl.Map) => {
    if (map.getSource(HARBOR_SOURCE)) return

    map.addSource(HARBOR_SOURCE, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    })

    map.addLayer({
      id: HARBOR_CIRCLES,
      type: 'circle',
      source: HARBOR_SOURCE,
      paint: {
        'circle-radius': [
          'interpolate', ['linear'], ['zoom'],
          7, 4,
          12, 8,
          16, 12,
        ],
        'circle-color': [
          'match', ['get', 'type'],
          'marina',    TYPE_COLORS.marina,
          'anchorage', TYPE_COLORS.anchorage,
          'small',     TYPE_COLORS.small,
          TYPE_COLORS.unknown,
        ],
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#0a1628',
        'circle-opacity': 0.9,
      },
    })

    map.addLayer({
      id: HARBOR_LABELS,
      type: 'symbol',
      source: HARBOR_SOURCE,
      minzoom: 11,
      layout: {
        'text-field': ['get', 'name'],
        'text-font': ['Open Sans Regular'],
        'text-size': 11,
        'text-anchor': 'top',
        'text-offset': [0, 0.8],
        'text-optional': true,
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': '#e8eaf0',
        'text-halo-color': '#0a1628',
        'text-halo-width': 1.5,
      },
    })
  }, [])

  // Initialise map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildNauticalStyle(),
      // Center covers both Oslofjord (NO) and Bohuslän/Göteborg (SE)
      center: [11.0, 58.6],
      zoom: 8,
      minZoom: 5,
      maxZoom: 18,
      attributionControl: { compact: true },
    })

    map.addControl(new maplibregl.NavigationControl(), 'bottom-right')
    map.addControl(
      new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true } }),
      'bottom-right'
    )

    map.on('load', () => {
      addHarborLayers(map)
      fetchAndUpdate(map.getBounds())
    })

    map.on('moveend', () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current)
      debounceTimer.current = setTimeout(() => {
        fetchAndUpdate(map.getBounds())
      }, 500)
    })

    map.on('click', HARBOR_CIRCLES, (e) => {
      if (!e.features || e.features.length === 0) return
      const feat = e.features[0]
      const props = feat.properties as HarborFeatureProps
      // facilities is serialised as JSON string by MapLibre — parse it back
      if (typeof props.facilities === 'string') {
        try {
          props.facilities = JSON.parse(props.facilities)
        } catch {
          props.facilities = []
        }
      }
      const geom = feat.geometry as GeoJSON.Point
      const coords: [number, number] = [geom.coordinates[0], geom.coordinates[1]]
      while (Math.abs(e.lngLat.lng - coords[0]) > 180) {
        coords[0] += e.lngLat.lng > coords[0] ? 360 : -360
      }

      const container = document.createElement('div')
      const root = createRoot(container)
      root.render(<HarborPopup properties={props} />)

      new maplibregl.Popup({ closeButton: true, closeOnClick: false, maxWidth: '320px' })
        .setLngLat(coords)
        .setDOMContent(container)
        .addTo(map)
    })

    map.on('mouseenter', HARBOR_CIRCLES, () => {
      map.getCanvas().style.cursor = 'pointer'
    })
    map.on('mouseleave', HARBOR_CIRCLES, () => {
      map.getCanvas().style.cursor = ''
    })

    mapRef.current = map

    fetchSupabaseHarbors().then((harbors) => {
      supabaseHarborsRef.current = harbors
    })

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current)
      if (abortRef.current) abortRef.current.abort()
      map.remove()
      mapRef.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // React to map style changes
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (currentStyleRef.current === mapStyle) return
    currentStyleRef.current = mapStyle

    map.setStyle(mapStyle === 'nautical' ? buildNauticalStyle() : buildSatelliteStyle())
    map.once('style.load', () => {
      addHarborLayers(map)
      fetchAndUpdate(map.getBounds())
    })
  }, [mapStyle, addHarborLayers, fetchAndUpdate])

  // React to harbor visibility toggle
  useEffect(() => {
    const map = mapRef.current
    if (!map || !map.getLayer(HARBOR_CIRCLES)) return
    const vis = showHarbors ? 'visible' : 'none'
    map.setLayoutProperty(HARBOR_CIRCLES, 'visibility', vis)
    map.setLayoutProperty(HARBOR_LABELS, 'visibility', vis)
  }, [showHarbors])

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      style={{ top: '48px' }}
    />
  )
}
