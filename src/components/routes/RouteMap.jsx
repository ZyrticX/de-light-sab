import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MapPin, Loader2 } from 'lucide-react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// פונקציה לפענוח polyline של גוגל
function decodePolyline(encoded) {
  const poly = [];
  let index = 0, len = encoded.length;
  let lat = 0, lng = 0;

  while (index < len) {
    let b, shift = 0, result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lng += dlng;

    poly.push([lat / 1e5, lng / 1e5]);
  }
  return poly;
}

// פונקציה לזיהוי קטעים כפולים במסלול - גרסה משופרת ומדויקת
function findOverlappingSegments(coords, threshold = 0.0005) {
  if (!coords || coords.length < 2) {
    return { uniqueSegments: [], overlappingSegments: [] };
  }

  const allSegments = [];
  
  // שלב 1: יוצרים את כל הקטעים
  for (let i = 0; i < coords.length - 1; i++) {
    allSegments.push({
      index: i,
      start: coords[i],
      end: coords[i + 1],
      midLat: (coords[i][0] + coords[i + 1][0]) / 2,
      midLng: (coords[i][1] + coords[i + 1][1]) / 2,
      isOverlapping: false
    });
  }
  
  // שלב 2: בודקים כל קטע מול כל הקטעים האחרים (לא סמוכים)
  for (let i = 0; i < allSegments.length; i++) {
    for (let j = i + 5; j < allSegments.length; j++) { // דילוג על קטעים סמוכים
      const seg1 = allSegments[i];
      const seg2 = allSegments[j];
      
      // בודקים מרחק בין נקודות האמצע של שני הקטעים
      const dist = Math.sqrt(
        Math.pow(seg1.midLat - seg2.midLat, 2) + 
        Math.pow(seg1.midLng - seg2.midLng, 2)
      );
      
      if (dist < threshold) {
        // שני הקטעים חופפים - מסמנים את שניהם
        seg1.isOverlapping = true;
        seg2.isOverlapping = true;
      }
      
      // בדיקה נוספת: מרחק בין נקודות התחלה/סיום
      const distStart = Math.sqrt(
        Math.pow(seg1.start[0] - seg2.start[0], 2) + 
        Math.pow(seg1.start[1] - seg2.start[1], 2)
      );
      const distEnd = Math.sqrt(
        Math.pow(seg1.end[0] - seg2.end[0], 2) + 
        Math.pow(seg1.end[1] - seg2.end[1], 2)
      );
      const distCross1 = Math.sqrt(
        Math.pow(seg1.start[0] - seg2.end[0], 2) + 
        Math.pow(seg1.start[1] - seg2.end[1], 2)
      );
      const distCross2 = Math.sqrt(
        Math.pow(seg1.end[0] - seg2.start[0], 2) + 
        Math.pow(seg1.end[1] - seg2.start[1], 2)
      );
      
      if ((distStart < threshold && distEnd < threshold) || 
          (distCross1 < threshold && distCross2 < threshold)) {
        seg1.isOverlapping = true;
        seg2.isOverlapping = true;
      }
    }
  }
  
  // שלב 3: מפרידים לשתי רשימות
  const uniqueSegments = [];
  const overlappingSegments = [];
  
  for (const seg of allSegments) {
    if (seg.isOverlapping) {
      overlappingSegments.push([seg.start, seg.end]);
    } else {
      uniqueSegments.push([seg.start, seg.end]);
    }
  }
  
  return { uniqueSegments, overlappingSegments };
}

// רכיב עזר להזזת המפה למרכז
function MapCenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, zoom);
    }
  }, [center, zoom, map]);
  return null;
}

// יצירת אייקונים מותאמים אישית
const createNumberIcon = (number) => {
  return L.divIcon({
    html: `<div style="background: #2563eb; color: white; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);">${number}</div>`,
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
};

// אייקון דגל לנקודת התחלה
const createStartFlagIcon = () => {
  return L.divIcon({
    html: `<div style="position: relative;">
      <div style="width: 6px; height: 40px; background: #1e40af; border-radius: 2px;"></div>
      <div style="position: absolute; top: 0; left: 6px; width: 0; height: 0; border-left: 30px solid #10b981; border-top: 12px solid transparent; border-bottom: 12px solid transparent;"></div>
      <div style="position: absolute; top: 3px; left: 10px; color: white; font-size: 10px; font-weight: bold;">התחלה</div>
    </div>`,
    className: '',
    iconSize: [40, 45],
    iconAnchor: [3, 40],
  });
};

export default function RouteMap({ route }) {
  const { data: mapData, isLoading, refetch } = useQuery({
    queryKey: ['routeMapData', route?.id],
    queryFn: async () => {
      if (!route?.id) return null;
      const results = await base44.entities.RouteMapData.filter({ route_id: route.id });
      return results[0] || null;
    },
    enabled: !!route?.id,
    staleTime: 0, // Always refetch to get latest data
  });

  // Refetch map data when route stops change
  useEffect(() => {
    if (route?.stops) {
      refetch();
    }
  }, [route?.stops, refetch]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-blue-600" />
            מפת המסלול
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center min-h-[400px]">
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
          </div>
        </CardContent>
      </Card>
    );
  }

  // Use route.stops as fallback if mapData.stops is not available
  // This ensures the map updates when stops are edited in RouteForm
  const stopsSource = (mapData?.stops?.length > 0) ? mapData.stops : (route?.stops || []);
  
  // 1. Calculate stopsWithCoords: only stops with valid numeric lat/lng
  const stopsWithCoords = stopsSource.filter(s => 
    typeof s.latitude === 'number' && 
    typeof s.longitude === 'number' && 
    !Number.isNaN(s.latitude) && 
    !Number.isNaN(s.longitude)
  );

  // 2. If no valid stops, do not render MapContainer at all
  if (stopsWithCoords.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-blue-600" />
            מפת המסלול
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-lg p-6 min-h-[400px] flex items-center justify-center">
            <div className="text-center space-y-4">
              <MapPin className="w-16 h-16 text-blue-500 mx-auto" />
              <div>
                <p className="font-medium text-lg">{route.route_name}</p>
                <p className="text-sm text-gray-500 mt-1">
                  {route.stops?.length || 0} תחנות • {route.total_distance || 0} ק״מ
                </p>
              </div>
              <p className="text-sm text-gray-600">
                אין נתוני מפה תקינים להצגה כרגע
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 4. Center calculation: prioritize first valid stop if center not provided/invalid
  let centerLat = mapData?.center_lat;
  let centerLng = mapData?.center_lng;

  if (typeof centerLat !== 'number' || Number.isNaN(centerLat)) centerLat = stopsWithCoords[0].latitude;
  if (typeof centerLng !== 'number' || Number.isNaN(centerLng)) centerLng = stopsWithCoords[0].longitude;

  // Ensure center is valid, otherwise fallback to default (Tel Aviv)
  const center = (typeof centerLat === 'number' && typeof centerLng === 'number') 
    ? [centerLat, centerLng] 
    : [32.0853, 34.7818];

  const zoom = mapData?.zoom_level || 11;
  
  // Validate polyline coords as well to prevent crashes
  const rawPolylineCoords = mapData?.overview_polyline ? decodePolyline(mapData.overview_polyline) : [];
  const validPolylineCoords = rawPolylineCoords.filter(p => 
    Array.isArray(p) && p.length === 2 && 
    typeof p[0] === 'number' && !Number.isNaN(p[0]) &&
    typeof p[1] === 'number' && !Number.isNaN(p[1])
  );
  
  // Identify overlapping segments for polyline styling
  const { uniqueSegments, overlappingSegments } = findOverlappingSegments(validPolylineCoords);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-blue-600" />
          מפת המסלול - {route.route_name}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Legend */}
        {overlappingSegments.length > 0 && (
          <div className="flex gap-4 mb-3 p-2 bg-amber-50 border border-amber-200 rounded-lg text-sm">
            <div className="flex items-center gap-2">
              <div className="w-6 h-1 bg-blue-600 rounded"></div>
              <span>נסיעה רגילה</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-1.5 bg-orange-500 rounded"></div>
              <span className="text-orange-700 font-medium">⚠️ נסיעה כפולה (הלוך-חזור)</span>
            </div>
          </div>
        )}
        
        <MapContainer
          center={center}
          zoom={zoom}
          style={{ height: '500px', width: '100%', borderRadius: '8px', overflow: 'hidden' }}
        >
          <MapCenter center={center} zoom={zoom} />
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />

          {/* Start Flag */}
          {stopsWithCoords.length > 0 && (
            <Marker position={[stopsWithCoords[0].latitude, stopsWithCoords[0].longitude]} icon={createStartFlagIcon()}>
              <Popup>
                <strong>נקודת יציאה</strong><br />
                {route.loading_point || route.start_location || 'התחלה'}
              </Popup>
            </Marker>
          )}

          {/* Stop Markers */}
          {stopsWithCoords.map((stop, idx) => {
            // Use unique key that includes stop_number to force re-render on reorder
            const uniqueKey = `marker-${stop.stop_number}-${stop.latitude}-${stop.longitude}-${idx}`;
            return (
              <Marker 
                key={uniqueKey} 
                position={[stop.latitude, stop.longitude]}
                icon={createNumberIcon(stop.stop_number)}
              >
                <Popup>
                  <strong>תחנה {stop.stop_number}</strong><br />
                  {stop.customer_name} - {stop.branch_name}<br />
                  {stop.address}
                  {stop.boxes_planned && <><br />📦 {stop.boxes_planned} קרטונים</>}
                </Popup>
              </Marker>
            );
          })}

          {/* Route Lines */}
          {uniqueSegments.length > 0 && uniqueSegments.map((segment, i) => (
            <Polyline 
              key={`unique-${i}`}
              positions={segment}
              color="#2563eb"
              weight={4}
              opacity={0.7}
            />
          ))}

          {overlappingSegments.length > 0 && overlappingSegments.map((segment, i) => (
            <Polyline 
              key={`overlap-${i}`}
              positions={segment}
              color="#f97316"
              weight={5}
              opacity={0.85}
            />
          ))}
        </MapContainer>
      </CardContent>
    </Card>
  );
}