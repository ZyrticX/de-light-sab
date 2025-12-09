import React, { useState, useEffect, useMemo } from 'react';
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

// Create numbered marker icon - clean circular design
const createNumberedIcon = (number, isFirst, isLast, isSelected = false) => {
  const bgColor = isFirst ? '#10b981' : isLast ? '#ef4444' : '#3b82f6';
  const size = isSelected ? 44 : 36;
  const fontSize = isSelected ? 16 : 14;
  const borderWidth = isSelected ? 4 : 3;
  
  return L.divIcon({
    className: 'custom-marker',
    html: `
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
        ${isSelected ? 'animation: pulse 1s infinite;' : ''}
      ">${number}</div>
      ${isSelected ? `<style>
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }
      </style>` : ''}
    `,
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
    popupAnchor: [0, -size/2]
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

  // Track stops changes from parent (e.g., drag & drop reorder)
  useEffect(() => {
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
      const response = await base44.functions.invoke('getRoutePolyline', {
        stops: validStops.map(s => ({
          latitude: s.latitude,
          longitude: s.longitude
        }))
      });

      if (response.data?.success && response.data?.polyline) {
        setRoutePolyline(response.data.polyline);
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
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
        <p className="text-blue-800 font-medium">
          📍 לחץ על נקודה ראשונה, ואז על נקודה שנייה כדי להחליף ביניהן
        </p>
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
      <div className="flex gap-4 justify-center text-sm flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-green-500"></div>
          <span>תחנה ראשונה</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-blue-500"></div>
          <span>תחנות ביניים</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-red-500"></div>
          <span>תחנה אחרונה</span>
        </div>
      </div>
    </div>
  );
}