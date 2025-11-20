import React from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix leaflet default marker icon
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

// Custom icons
const startIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

const stopIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

export default function RouteMapView({ route, loadingPoint }) {
  if (!route?.stops || route.stops.length === 0) {
    return (
      <div className="w-full h-64 bg-gray-100 rounded-lg flex items-center justify-center text-gray-500">
        אין נתוני מסלול להצגה
      </div>
    );
  }

  // Center map on Israel
  const center = [31.5, 34.9];
  
  // Create route line coordinates (would need actual coordinates)
  const routeCoordinates = route.stops
    .filter(stop => stop.coordinates)
    .map(stop => [stop.coordinates.lat, stop.coordinates.lng]);

  // Add loading point if available
  if (loadingPoint?.coordinates) {
    routeCoordinates.unshift([loadingPoint.coordinates.lat, loadingPoint.coordinates.lng]);
  }

  return (
    <div className="w-full h-64 rounded-lg overflow-hidden border border-gray-200">
      <MapContainer 
        center={center} 
        zoom={8} 
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {/* Loading Point */}
        {loadingPoint?.coordinates && (
          <Marker 
            position={[loadingPoint.coordinates.lat, loadingPoint.coordinates.lng]}
            icon={startIcon}
          >
            <Popup>
              <div className="text-sm">
                <p className="font-bold text-green-700">נקודת התחלה</p>
                <p>{loadingPoint.name || route.loading_point}</p>
              </div>
            </Popup>
          </Marker>
        )}

        {/* Route Stops */}
        {route.stops.map((stop, index) => (
          stop.coordinates && (
            <Marker 
              key={index}
              position={[stop.coordinates.lat, stop.coordinates.lng]}
              icon={stopIcon}
            >
              <Popup>
                <div className="text-sm">
                  <p className="font-bold">תחנה #{stop.stop_number}</p>
                  <p>{stop.customer_name}</p>
                  <p>{stop.branch_name}</p>
                  <p className="text-gray-500 text-xs mt-1">{stop.address}</p>
                  <p className="text-blue-600 text-xs">הגעה משוערת: {stop.estimated_arrival}</p>
                </div>
              </Popup>
            </Marker>
          )
        ))}

        {/* Route Line */}
        {routeCoordinates.length > 1 && (
          <Polyline 
            positions={routeCoordinates} 
            color="blue" 
            weight={3}
            opacity={0.7}
          />
        )}
      </MapContainer>
    </div>
  );
}