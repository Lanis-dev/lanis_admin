import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet'
import type { SchoolDetail } from './api'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function SchoolLocationMap({ school }: { school: SchoolDetail['school'] }) {
  const { latitude, longitude } = school
  const hasLocation = typeof latitude === 'number' && Number.isFinite(latitude)
    && typeof longitude === 'number' && Number.isFinite(longitude)
    && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
  const approximate = school.coordinate_source === 'town-centroid'

  return <Card>
    <CardHeader className="flex-row items-center justify-between space-y-0">
      <CardTitle className="text-base">Standort</CardTitle>
      {approximate && <span className="text-xs text-surface-500">Ortsmittelpunkt</span>}
    </CardHeader>
    <CardContent>
      {hasLocation ? <div className="relative isolate overflow-hidden rounded-xl border" role="region" aria-label={`OpenStreetMap: ${school.name}`}>
        <MapContainer key={`${school.school_id}:${latitude}:${longitude}`} center={[latitude, longitude]} zoom={approximate ? 13 : 16} scrollWheelZoom={false} className="h-72 w-full sm:h-80">
          <TileLayer attribution={'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'} referrerPolicy="strict-origin-when-cross-origin" url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <CircleMarker center={[latitude, longitude]} radius={9} pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#0891b2', fillOpacity: 0.9 }}>
            <Popup>{approximate ? school.location : school.name}</Popup>
          </CircleMarker>
        </MapContainer>
      </div> : <p className="text-sm text-surface-500">Kein Standort hinterlegt</p>}
    </CardContent>
  </Card>
}
