import React, { useEffect, useState } from 'react';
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

// פונקציה לזיהוי קטעים כפולים במסלול - משופרת
function findOverlappingSegments(coords, threshold = 0.001) {
  const uniqueSegments = []; // קטעים שנסענו פעם אחת (כחול)
  const overlappingSegments = []; // קטעים שנסענו יותר מפעם אחת (כתום)
  
  // יוצרים grid לזיהוי מהיר של נקודות קרובות
  const gridSize = 0.001; // כ-100 מטר
  const visitedCells = new Map();
  
  // שלב 1: מסמנים את כל התאים שעברנו בהם
  coords.forEach((coord, idx) => {
    const cellKey = `${Math.floor(coord[0] / gridSize)},${Math.floor(coord[1] / gridSize)}`;
    if (!visitedCells.has(cellKey)) {
      visitedCells.set(cellKey, []);
    }
    visitedCells.get(cellKey).push(idx);
  });
  
  // שלב 2: עוברים על כל קטע ובודקים אם עברנו באזור הזה קודם
  for (let i = 0; i < coords.length - 1; i++) {
    const start = coords[i];
    const end = coords[i + 1];
    
    // בודקים אם יש נקודות קרובות שהגיעו אחרי (חזרה על אותו מקום)
    let isOverlapping = false;
    
    // בודקים את נקודת האמצע של הקטע
    const midLat = (start[0] + end[0]) / 2;
    const midLng = (start[1] + end[1]) / 2;
    
    // בודקים תאים סמוכים
    for (let dLat = -1; dLat <= 1; dLat++) {
      for (let dLng = -1; dLng <= 1; dLng++) {
        const checkCellKey = `${Math.floor(midLat / gridSize) + dLat},${Math.floor(midLng / gridSize) + dLng}`;
        const cellIndices = visitedCells.get(checkCellKey) || [];
        
        for (const idx of cellIndices) {
          // רק אם הנקודה מגיעה אחרי במסלול (לפחות 10 נקודות אחרי)
          if (idx > i + 10) {
            const otherPoint = coords[idx];
            const dist = Math.sqrt(
              Math.pow(midLat - otherPoint[0], 2) + 
              Math.pow(midLng - otherPoint[1], 2)
            );
            if (dist < threshold) {
              isOverlapping = true;
              break;
            }
          }
        }
        if (isOverlapping) break;
      }
      if (isOverlapping) break;
    }
    
    if (isOverlapping) {
      overlappingSegments.push([start, end]);
    } else {
      uniqueSegments.push([start, end]);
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
  const { data: mapData, isLoading } = useQuery({
    queryKey: ['routeMapData', route?.id],
    queryFn: async () => {
      if (!route?.id) return null;
      const results = await base44.entities.RouteMapData.filter({ route_id: route.id });
      return results[0] || null;
    },
    enabled: !!route?.id,
  });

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

  if (!mapData || !mapData.stops || mapData.stops.length === 0) {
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
                אין נתוני מפה זמינים למסלול זה
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const center = [mapData.center_lat || 32.0853, mapData.center_lng || 34.7818];
  const zoom = mapData.zoom_level || 11;
  const polylineCoords = mapData.overview_polyline ? decodePolyline(mapData.overview_polyline) : [];
  
  // מזהים קטעים כפולים
  const { uniqueSegments, overlappingSegments } = findOverlappingSegments(polylineCoords);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-blue-600" />
          מפת המסלול - {route.route_name}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* מקרא צבעים */}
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
        <div style={{ height: '500px', width: '100%', borderRadius: '8px', overflow: 'hidden' }}>
          <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            />
            <MapCenter center={center} zoom={zoom} />
            
            {/* קטעים שנסענו פעם אחת - כחול */}
            {uniqueSegments.map((segment, idx) => (
              <Polyline key={`unique-${idx}`} positions={segment} color="#2563eb" weight={4} opacity={0.8} />
            ))}
            
            {/* קטעים כפולים (נסיעה הלוך וחזור) - כתום */}
            {overlappingSegments.map((segment, idx) => (
              <Polyline key={`overlap-${idx}`} positions={segment} color="#f97316" weight={6} opacity={0.9} />
            ))}
            
            {/* דגל התחלה בנקודה הראשונה של המסלול */}
            {polylineCoords.length > 0 && (
              <Marker
                position={polylineCoords[0]}
                icon={createStartFlagIcon()}
              >
                <Popup>
                  <div className="text-sm font-bold text-green-700">🚩 נקודת התחלה</div>
                </Popup>
              </Marker>
            )}
            
            {mapData.stops.map((stop) => (
              <Marker
                key={stop.stop_number}
                position={[stop.latitude, stop.longitude]}
                icon={createNumberIcon(stop.stop_number)}
              >
                <Popup>
                  <div className="text-sm">
                    <p className="font-bold text-base">תחנה {stop.stop_number}</p>
                    <p className="font-medium mt-1">{stop.customer_name}</p>
                    <p className="text-gray-600">{stop.branch_name}</p>
                    <p className="text-xs text-gray-500 mt-1">{stop.address}</p>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </CardContent>
    </Card>
  );
}