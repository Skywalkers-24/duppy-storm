import { geoMercator, geoPath, type GeoProjection } from 'd3-geo'
import { memo, useMemo } from 'react'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import world from 'world-atlas/countries-50m.json'
import { categoryFor } from '../../core/dread'
import { sample, type Replay } from '../../core/storm'

const W = 800
const H = 400

const topo = world as unknown as Topology
const land = feature(topo, topo.objects.countries as never)

/** One spiral arm of the hurricane symbol; two arms rotated 180 degrees make the classic shape. */
function armPath(radius: number): string {
  const steps = 22
  let d = ''
  for (let i = 0; i <= steps; i++) {
    const f = i / steps
    const th = f * 2.3 * Math.PI
    const r = radius * (0.12 + 0.88 * f)
    d += `${i ? 'L' : 'M'}${(r * Math.cos(th)).toFixed(1)},${(r * Math.sin(th)).toFixed(1)}`
  }
  return d
}

function windowPoints(replay: Replay) {
  return replay.shifted.filter((p) => {
    const t = Date.parse(p.t)
    return t >= replay.startMs && t <= replay.endMs
  })
}

/** Land and track are static per replay; only the storm marker moves. */
const Base = memo(function Base({ replay, projection }: { replay: Replay; projection: GeoProjection }) {
  const { landPath, track } = useMemo(() => {
    const line = windowPoints(replay)
      .map((p) => projection([p.lon, p.lat]))
      .filter((v): v is [number, number] => !!v)
      .map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join('')
    return { landPath: geoPath(projection)(land as never) ?? '', track: line }
  }, [replay, projection])
  const u = projection([replay.user.lon, replay.user.lat]) ?? [0, 0]
  return (
    <>
      <rect width={W} height={H} className="sea" />
      <path d={landPath} className="land" />
      <path d={track} className="track" fill="none" />
      <circle cx={u[0]} cy={u[1]} r={7} className="you" />
      <circle cx={u[0]} cy={u[1]} r={14} className="you-ring" fill="none" />
    </>
  )
})

export function StormMap({ replay, progress, label }: { replay: Replay; progress: number; label: string }) {
  const projection = useMemo(() => {
    const coords = [
      ...windowPoints(replay).map((p) => [p.lon, p.lat] as [number, number]),
      [replay.user.lon, replay.user.lat] as [number, number],
    ]
    return geoMercator().fitExtent(
      [
        [40, 40],
        [W - 40, H - 40],
      ],
      { type: 'MultiPoint', coordinates: coords },
    )
  }, [replay])
  const s = sample(replay, progress)
  const [x, y] = projection([s.lon, s.lat]) ?? [0, 0]
  const size = 14 + categoryFor(s.kt) * 4
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="map" role="img" aria-label={label}>
      <Base replay={replay} projection={projection} />
      <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
        <g className="storm-spin">
          <circle r={size * 1.6} className="storm-halo" />
          <path d={armPath(size * 1.5)} className="storm-arm" fill="none" />
          <path d={armPath(size * 1.5)} className="storm-arm" fill="none" transform="rotate(180)" />
          <circle r={4} className="storm-eye" />
        </g>
      </g>
    </svg>
  )
}
