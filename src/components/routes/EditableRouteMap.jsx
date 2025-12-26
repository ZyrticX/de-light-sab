import { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Button } from '@/components/ui/button';
import { Save, RotateCcw, Loader2, RefreshCw } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';
import 'leaflet/dist/leaflet.css';

// Decode Google polyline
const decodePolyline = (encoded) => {
  if (!encoded) return [];
  const points = [];
  let index = 0, lat = 0, lng = 0;
  while (index < encoded.length) {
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
    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
};

// Create numbered marker icon with labels for start/end
const createNumberedIcon = (number, isFirst, isLast, isSelected = false) => {
  const bgColor = isFirst ? '#10b981' : isLast ? '#ef4444' : '#3b82f6';
  const size = isSelected ? 48 : 40;
  const fontSize = isSelected ? 16 : 14;
  const borderWidth = isSelected ? 4 : 3;
  
  // Label for start/end points
  const label = isFirst ? 'התחלה' : isLast ? 'סיום' : '';
  const labelBg = isFirst ? '#059669' : '#dc2626';
  
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
        ${label ? `
          <div style="
            background: ${labelBg};
            color: white;
            padding: 2px 8px;
            border-radius: 10px;
            font-size: 11px;
            font-weight: bold;
            margin-bottom: 4px;
            white-space: nowrap;
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
          ">${label}</div>
        ` : ''}
        <div style="
          background: ${bgColor};
          color: white;
          width: ${size}px;
          height: ${size}px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: bold;
          font-size: ${fontSize}px;
          border: ${borderWidth}px solid white;
          box-shadow: 0 3px 10px rgba(0,0,0,0.4);
          cursor: pointer;
          ${isSelected ? 'animation: pulse 1s infinite; box-shadow: 0 0 0 4px rgba(251, 191, 36, 0.5);' : ''}
        ">${number}</div>
      </div>
      ${isSelected ? `<style>
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.15); }
        }
      </style>` : ''}
    `,
    iconSize: [size, size + (label ? 24 : 0)],
    iconAnchor: [size/2, size + (label ? 24 : 0)],
    popupAnchor: [0, -(size + (label ? 24 : 0))]
  });
};

function MapCenter({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.setView(center, zoom);
    }
  }, [center, zoom, map]);
  return null;
}

export default function EditableRouteMap({ stops, onReorder, onSave, routeId, autoRefresh = false }) {
  const [localStops, setLocalStops] = useState(stops || []);
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedStopIndex, setSelectedStopIndex] = useState(null);
  const [routePolyline, setRoutePolyline] = useState(null);
  const [loadingPolyline, setLoadingPolyline] = useState(false);
  const [internalUpdate, setInternalUpdate] = useState(false);

  // Track stops changes from parent (e.g., drag & drop reorder)
  useEffect(() => {
    // Skip if this was an internal update
    if (internalUpdate) {
      setInternalUpdate(false);
      return;
    }
    
    const stopsChanged = JSON.stringify(stops) !== JSON.stringify(localStops);
    if (stopsChanged) {
      setLocalStops(stops || []);
      setSelectedStopIndex(null);
      // Auto-refresh polyline when stops change from parent
      if (stops && stops.length >= 2) {
        fetchRoutePolyline(stops);
      }
    }
  }, [stops]);

  // Initial load
  useEffect(() => {
    if (stops && stops.length >= 2 && !routePolyline) {
      fetchRoutePolyline(stops);
    }
  }, []);

  const fetchRoutePolyline = async (stopsToUse) => {
    const validStops = stopsToUse.filter(s => s.latitude && s.longitude);
    if (validStops.length < 2) {
      setRoutePolyline(null);
      return;
    }

    setLoadingPolyline(true);
    try {
      const stopsData = validStops.map(s => ({
        latitude: s.latitude,
        longitude: s.longitude
      }));

      // Google Directions API allows max 25 waypoints per request
      const MAX_WAYPOINTS = 23;
      let combinedPolyline = '';

      if (stopsData.length <= 25) {
        // Single request
        const response = await base44.functions.invoke('getRoutePolyline', {
          stops: stopsData
        });
        const responseData = response?.data || response;
        combinedPolyline = responseData?.polyline || '';
      } else {
        // Split into chunks for routes with more than 25 stops
        for (let i = 0; i < stopsData.length - 1; i += MAX_WAYPOINTS) {
          const chunkEnd = Math.min(i + MAX_WAYPOINTS + 1, stopsData.length);
          const chunk = stopsData.slice(i, chunkEnd);
          
          if (chunk.length < 2) break;

          const response = await base44.functions.invoke('getRoutePolyline', {
            stops: chunk
          });
          const responseData = response?.data || response;
          
          if (responseData?.polyline) {
            combinedPolyline += responseData.polyline;
          }
        }
      }

      if (combinedPolyline) {
        setRoutePolyline(combinedPolyline);
      } else {
        setRoutePolyline(null);
      }
    } catch (error) {
      console.error('Error fetching polyline:', error);
      setRoutePolyline(null);
    } finally {
      setLoadingPolyline(false);
    }
  };

  // Swap two stops
  const swapStops = (fromIndex, toIndex) => {
    if (fromIndex === toIndex) return;
    
    const newStops = [...localStops];
    [newStops[fromIndex], newStops[toIndex]] = [newStops[toIndex], newStops[fromIndex]];
    const updatedStops = newStops.map((s, i) => ({ ...s, stop_number: i + 1 }));
    
    setInternalUpdate(true);
    setLocalStops(updatedStops);
    setHasChanges(true);
    setSelectedStopIndex(null);
    onReorder(updatedStops);
    
    // Fetch new polyline for updated order
    fetchRoutePolyline(updatedStops);
  };

  // Calculate center from stops
  const center = useMemo(() => {
    const validStops = (localStops || []).filter(s => s.latitude && s.longitude);
    if (validStops.length === 0) {
      return [32.0853, 34.7818]; // Default: Tel Aviv
    }
    const avgLat = validStops.reduce((sum, s) => sum + s.latitude, 0) / validStops.length;
    const avgLng = validStops.reduce((sum, s) => sum + s.longitude, 0) / validStops.length;
    return [avgLat, avgLng];
  }, [localStops]);

  // Decode polyline or fallback to direct lines
  const polylinePositions = useMemo(() => {
    if (routePolyline) {
      return decodePolyline(routePolyline);
    }
    // Fallback to direct lines if no polyline
    return (localStops || [])
      .filter(s => s.latitude && s.longitude)
      .map(s => [s.latitude, s.longitude]);
  }, [localStops, routePolyline]);

  const handleSave = () => {
    if (onSave) {
      onSave(localStops);
    }
    setHasChanges(false);
  };

  const handleReset = () => {
    setLocalStops(stops || []);
    setHasChanges(false);
    setSelectedStopIndex(null);
    onReorder(stops || []);
    // Refetch original polyline
    if (stops && stops.length >= 2) {
      fetchRoutePolyline(stops);
    }
  };

  const handleRefreshPolyline = () => {
    fetchRoutePolyline(localStops);
    toast.success('קו המסלול עודכן');
  };

  const handleMarkerClick = (index) => {
    if (selectedStopIndex !== null && selectedStopIndex !== index) {
      // Swap with selected stop
      swapStops(selectedStopIndex, index);
    } else if (selectedStopIndex === index) {
      // Deselect
      setSelectedStopIndex(null);
    } else {
      // Select this stop
      setSelectedStopIndex(index);
    }
  };

  if (!localStops || localStops.length === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] bg-gray-50 rounded-lg">
        <p className="text-gray-500">אין תחנות להצגה</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Instructions */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-blue-800">
            <span className="text-xl">🔄</span>
            <span className="font-medium">להחלפת נקודות:</span>
          </div>
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full shadow-sm">
            <span className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center text-white text-xs font-bold">1</span>
            <span className="text-gray-600">לחץ על נקודה ראשונה</span>
          </div>
          <span className="text-gray-400">→</span>
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full shadow-sm">
            <span className="w-6 h-6 bg-amber-500 rounded-full flex items-center justify-center text-white text-xs font-bold">2</span>
            <span className="text-gray-600">לחץ על נקודה שנייה</span>
          </div>
          <span className="text-gray-400">→</span>
          <span className="text-green-600 font-medium">✓ הוחלפו!</span>
        </div>
      </div>

      {/* Selected stop indicator */}
      {selectedStopIndex !== null && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 text-center">
          <p className="text-amber-800 font-medium">
            🔄 תחנה {selectedStopIndex + 1} נבחרה ({localStops[selectedStopIndex]?.customer_name}) - לחץ על תחנה אחרת להחלפה
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSelectedStopIndex(null)}
            className="mt-2"
          >
            בטל בחירה
          </Button>
        </div>
      )}

      {/* Action buttons */}
              <div className="flex gap-2 justify-end">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleRefreshPolyline}
                  disabled={loadingPolyline}
                >
                  {loadingPolyline ? (
                    <Loader2 className="w-4 h-4 ml-1 animate-spin" />
                  ) : (
                    <RefreshCw className="w-4 h-4 ml-1" />
                  )}
                  רענן קו מסלול
                </Button>
                {hasChanges && (
                  <>
                    <Button variant="outline" size="sm" onClick={handleReset}>
                      <RotateCcw className="w-4 h-4 ml-1" />
                      בטל שינויים
                    </Button>
                    <Button size="sm" onClick={handleSave} className="bg-green-600 hover:bg-green-700">
                      <Save className="w-4 h-4 ml-1" />
                      שמור סדר חדש
                    </Button>
                  </>
                )}
              </div>

      {/* Map */}
      <div className="h-[450px] rounded-lg overflow-hidden border-2 border-gray-300 shadow-lg">
        <MapContainer
          center={center}
          zoom={10}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; OpenStreetMap'
          />
          <MapCenter center={center} zoom={10} />

          {/* Route line - solid when from Google, dashed when loading/fallback */}
                        {polylinePositions.length > 1 && (
                          <Polyline
                            positions={polylinePositions}
                            pathOptions={{
                              color: hasChanges ? '#f59e0b' : '#3b82f6',
                              weight: routePolyline ? 5 : 3,
                              opacity: 0.8,
                              dashArray: routePolyline ? undefined : '10, 6'
                            }}
                          />
                        )}

                        {loadingPolyline && (
                          <div className="absolute top-2 left-2 z-[1000] bg-white px-3 py-1 rounded-full shadow text-sm flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
                            טוען מסלול...
                          </div>
                        )}

          {/* Stop markers */}
          {localStops.map((stop, index) => {
            if (!stop.latitude || !stop.longitude) return null;
            const isSelected = selectedStopIndex === index;
            const isFirst = index === 0;
            const isLast = index === localStops.length - 1;
            // Use unique key that changes when order changes
            const uniqueKey = `stop-${stop.latitude}-${stop.longitude}-order-${index}-${stop.stop_number || index}`;
            
            return (
              <Marker
                key={uniqueKey}
                position={[stop.latitude, stop.longitude]}
                icon={createNumberedIcon(index + 1, isFirst, isLast, isSelected)}
                eventHandlers={{
                  click: () => handleMarkerClick(index)
                }}
              >
                <Popup>
                  <div className="p-2 min-w-[200px] text-right" dir="rtl">
                    <p className="font-bold text-base">{stop.customer_name}</p>
                    {stop.branch_name && <p className="text-sm text-gray-600">{stop.branch_name}</p>}
                    <p className="text-xs text-gray-500 mt-1">{stop.address}</p>
                    <div className="mt-3 pt-2 border-t">
                      <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 text-sm rounded-full font-medium">
                        תחנה {index + 1} מתוך {localStops.length}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant={isSelected ? "default" : "outline"}
                      onClick={() => handleMarkerClick(index)}
                      className="w-full mt-2"
                    >
                      {isSelected ? '✓ נבחרה - לחץ על תחנה אחרת' : 'בחר להחלפה'}
                    </Button>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {/* Legend */}
      <div className="bg-gray-50 rounded-xl p-4">
        <div className="flex gap-6 justify-center text-sm flex-wrap">
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <div className="bg-green-600 text-white text-[10px] px-2 py-0.5 rounded-full mb-1">התחלה</div>
              <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-white text-xs font-bold shadow">1</div>
            </div>
            <span className="text-gray-600">נקודת התחלה</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold shadow">5</div>
            <span className="text-gray-600">תחנות ביניים</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <div className="bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full mb-1">סיום</div>
              <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center text-white text-xs font-bold shadow">10</div>
            </div>
            <span className="text-gray-600">נקודת סיום</span>
          </div>
          <div className="border-l border-gray-300 pl-6 flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-bold shadow ring-4 ring-amber-400/50">3</div>
            <span className="text-gray-600">נקודה נבחרה</span>
          </div>
        </div>
      </div>
    </div>
  );
}