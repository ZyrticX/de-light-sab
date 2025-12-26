import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
// @ts-expect-error Button types from excluded ui folder
import { Button } from '@/components/ui/button';
import { Save, RotateCcw, Loader2, RefreshCw, GripVertical, ArrowLeftRight } from 'lucide-react';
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

// Helper: Extract coordinates from various formats
const getCoordinates = (item) => {
  if (!item) return { lat: null, lng: null };
  
  const lat = 
    item.latitude ?? 
    item.lat ?? 
    item.coordinates?.lat ?? 
    item.coordinates?.latitude ??
    item.location?.lat ??
    item.location?.latitude ??
    item.geo?.lat ??
    null;
    
  const lng = 
    item.longitude ?? 
    item.lng ?? 
    item.lon ??
    item.coordinates?.lng ?? 
    item.coordinates?.longitude ??
    item.location?.lng ??
    item.location?.longitude ??
    item.geo?.lng ??
    null;
    
  return { lat, lng };
};

// Create numbered marker icon with labels for start/end
const createNumberedIcon = (number, options = {}) => {
  const { isFirst = false, isLast = false, isSelected = false, isDragging = false, isSwapTarget = false } = options;
  
  let bgColor = '#3b82f6'; // Default blue
  if (isFirst) bgColor = '#10b981'; // Green for first
  if (isLast) bgColor = '#ef4444'; // Red for last
  if (isSwapTarget) bgColor = '#f59e0b'; // Amber for swap target
  if (isSelected) bgColor = '#8b5cf6'; // Purple for selected
  if (isDragging) bgColor = '#6366f1'; // Indigo for dragging
  
  const baseSize = 40;
  const size = (isSelected || isDragging) ? baseSize + 10 : baseSize;
  const fontSize = (isSelected || isDragging) ? 18 : 14;
  const borderWidth = (isSelected || isDragging) ? 4 : 3;
  
  // Label for start/end points
  const label = isFirst ? '🏠 התחלה' : isLast ? '🏁 סיום' : '';
  const labelBg = isFirst ? '#059669' : '#dc2626';
  
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="
        position: relative; 
        display: flex; 
        flex-direction: column; 
        align-items: center;
        transition: all 0.2s ease;
        ${isDragging ? 'opacity: 0.9; transform: scale(1.15);' : ''}
      ">
        ${label ? `
          <div style="
            background: linear-gradient(135deg, ${labelBg}, ${isFirst ? '#047857' : '#b91c1c'});
            color: white;
            padding: 3px 10px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: bold;
            margin-bottom: 5px;
            white-space: nowrap;
            box-shadow: 0 2px 8px rgba(0,0,0,0.3);
            ${isSelected ? 'animation: labelPulse 1.5s infinite;' : ''}
          ">${label}</div>
        ` : ''}
        ${isSwapTarget ? `
          <div style="
            background: linear-gradient(135deg, #f59e0b, #d97706);
            color: white;
            padding: 3px 10px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: bold;
            margin-bottom: 5px;
            white-space: nowrap;
            box-shadow: 0 2px 8px rgba(245,158,11,0.4);
            animation: swapPulse 0.8s infinite;
          ">🔄 להחלפה</div>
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
          box-shadow: ${isSelected || isSwapTarget
            ? '0 0 0 5px rgba(251, 191, 36, 0.6), 0 4px 15px rgba(0,0,0,0.4)' 
            : isDragging 
              ? '0 8px 25px rgba(0,0,0,0.5)'
              : '0 3px 12px rgba(0,0,0,0.35)'};
          cursor: ${isDragging ? 'grabbing' : 'pointer'};
          ${isSelected || isSwapTarget ? 'animation: selectPulse 1s infinite;' : ''}
        ">${number}</div>
        ${isDragging ? `
          <div style="
            position: absolute;
            bottom: -8px;
            width: 30px;
            height: 8px;
            background: rgba(0,0,0,0.2);
            border-radius: 50%;
            filter: blur(3px);
          "></div>
        ` : ''}
      </div>
      <style>
        @keyframes selectPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.08); }
        }
        @keyframes swapPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.05); }
        }
        @keyframes labelPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
      </style>
    `,
    iconSize: [size, size + ((label || isSwapTarget) ? 30 : 0)],
    iconAnchor: [size/2, size + ((label || isSwapTarget) ? 30 : 0)],
    popupAnchor: [0, -(size + ((label || isSwapTarget) ? 30 : 0))]
  });
};

// Component to auto-fit bounds
function FitBounds({ bounds, padding = [60, 60] }) {
  const map = useMap();
  
  useEffect(() => {
    if (bounds && bounds.length > 0) {
      try {
        const leafletBounds = L.latLngBounds(bounds);
        if (leafletBounds.isValid()) {
          map.fitBounds(leafletBounds, { 
            padding: /** @type {[number, number]} */ (padding),
            maxZoom: 15,
            animate: true,
            duration: 0.5
          });
        }
      } catch (e) {
        console.warn('FitBounds error:', e);
      }
    }
  }, [bounds, map, padding]);
  
  return null;
}

// Draggable marker component
function DraggableMarker({ position, icon, children, onDragEnd, index, eventHandlers }) {
  const markerRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handlers = useMemo(() => ({
    ...eventHandlers,
    dragstart: () => setIsDragging(true),
    dragend: (e) => {
      setIsDragging(false);
      const marker = markerRef.current;
      if (marker && onDragEnd) {
        const newPos = marker.getLatLng();
        onDragEnd(index, newPos);
      }
    }
  }), [eventHandlers, onDragEnd, index]);

  return (
    <Marker
      ref={markerRef}
      position={position}
      icon={icon}
      draggable={true}
      eventHandlers={handlers}
    >
      {children}
    </Marker>
  );
}

export default function EditableRouteMap({ 
  stops, 
  onReorder, 
  onSave, 
  routeId, 
  autoRefresh = false,
  vehicleMode = 'truck'
}) {
  const [localStops, setLocalStops] = useState(stops || []);
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedStopIndex, setSelectedStopIndex] = useState(null);
  const [swapMode, setSwapMode] = useState(false);
  const [draggedStopIndex, setDraggedStopIndex] = useState(null);
  const [routePolyline, setRoutePolyline] = useState(null);
  const [loadingPolyline, setLoadingPolyline] = useState(false);

  // Normalize stops with multi-format coordinate support
  const normalizedStops = useMemo(() => {
    return (localStops || []).map((stop, index) => {
      const { lat, lng } = getCoordinates(stop);
      return {
        ...stop,
        latitude: lat,
        longitude: lng,
        _index: index
      };
    }).filter(s => s.latitude && s.longitude);
  }, [localStops]);

  // Track stops changes from parent
  useEffect(() => {
    const stopsChanged = JSON.stringify(stops) !== JSON.stringify(localStops);
    if (stopsChanged) {
      setLocalStops(stops || []);
      setSelectedStopIndex(null);
      setSwapMode(false);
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
    const validStops = stopsToUse.filter(s => {
      const { lat, lng } = getCoordinates(s);
      return lat && lng;
    });
    
    if (validStops.length < 2) {
      setRoutePolyline(null);
      return;
    }

    setLoadingPolyline(true);
    try {
      const stopsData = validStops.map(s => {
        const { lat, lng } = getCoordinates(s);
        return { latitude: lat, longitude: lng };
      });

      // Google Directions API allows max 25 waypoints per request
      const MAX_WAYPOINTS = 23;
      let combinedPolyline = '';

      if (stopsData.length <= 25) {
        const response = await base44.functions.invoke('getRoutePolyline', {
          stops: stopsData,
          vehicle_mode: vehicleMode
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
            stops: chunk,
            vehicle_mode: vehicleMode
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

  // Calculate bounds
  const bounds = useMemo(() => {
    return normalizedStops.map(s => [s.latitude, s.longitude]);
  }, [normalizedStops]);

  // Handle click-to-swap - uses original indices to avoid filter mismatch
  const handleStopClick = useCallback((clickedIndex, originalIndex) => {
    const actualIndex = originalIndex ?? clickedIndex;
    
    if (selectedStopIndex !== null && selectedStopIndex !== actualIndex) {
      // Perform swap using original indices
      const newStops = [...localStops];
      [newStops[selectedStopIndex], newStops[actualIndex]] = [newStops[actualIndex], newStops[selectedStopIndex]];
      
      // Ensure coordinates are preserved as numbers
      const updatedStops = newStops.map((s, i) => ({ 
        ...s, 
        stop_number: i + 1,
        latitude: typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude) || null,
        longitude: typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude) || null
      }));
      
      console.log('📍 Swap complete. Stops with coords:', updatedStops.filter(s => s.latitude && s.longitude).length);
      
      setLocalStops(updatedStops);
      setHasChanges(true);
      setSelectedStopIndex(null);
      setSwapMode(false);
      onReorder(updatedStops);
      
      // Fetch new polyline for updated order
      fetchRoutePolyline(updatedStops);
    } else if (selectedStopIndex === actualIndex) {
      setSelectedStopIndex(null);
      setSwapMode(false);
    } else {
      setSelectedStopIndex(actualIndex);
      setSwapMode(true);
    }
  }, [selectedStopIndex, localStops, onReorder]);

  // Handle drag-and-drop reorder - uses original indices
  const handleDragEnd = useCallback((draggedOriginalIndex, newLatLng) => {
    // Find the closest stop to the new position using original indices
    let closestOriginalIndex = draggedOriginalIndex;
    let minDistance = Infinity;
    
    normalizedStops.forEach((stop) => {
      const originalIdx = stop._index ?? normalizedStops.indexOf(stop);
      if (originalIdx === draggedOriginalIndex) return;
      
      const distance = Math.sqrt(
        Math.pow(stop.latitude - newLatLng.lat, 2) + 
        Math.pow(stop.longitude - newLatLng.lng, 2)
      );
      
      if (distance < minDistance) {
        minDistance = distance;
        closestOriginalIndex = originalIdx;
      }
    });
    
    // Only reorder if dragged close to another stop
    if (closestOriginalIndex !== draggedOriginalIndex && minDistance < 0.01) {
      const newStops = [...localStops];
      const [removed] = newStops.splice(draggedOriginalIndex, 1);
      newStops.splice(closestOriginalIndex, 0, removed);
      
      // Ensure coordinates are preserved as numbers
      const updatedStops = newStops.map((s, i) => ({ 
        ...s, 
        stop_number: i + 1,
        latitude: typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude) || null,
        longitude: typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude) || null
      }));
      
      console.log('📍 Drag complete. Stops with coords:', updatedStops.filter(s => s.latitude && s.longitude).length);
      
      setLocalStops(updatedStops);
      setHasChanges(true);
      onReorder(updatedStops);
      fetchRoutePolyline(updatedStops);
    }
    
    setDraggedStopIndex(null);
  }, [normalizedStops, localStops, onReorder]);

  // Decode polyline or fallback to direct lines
  const polylinePositions = useMemo(() => {
    if (routePolyline) {
      return decodePolyline(routePolyline);
    }
    return normalizedStops.map(s => [s.latitude, s.longitude]);
  }, [normalizedStops, routePolyline]);

  const handleSave = () => {
    if (onSave) {
      onSave(localStops);
    }
    setHasChanges(false);
    toast.success('השינויים נשמרו בהצלחה');
  };

  const handleReset = () => {
    setLocalStops(stops || []);
    setHasChanges(false);
    setSelectedStopIndex(null);
    setSwapMode(false);
    onReorder(stops || []);
    if (stops && stops.length >= 2) {
      fetchRoutePolyline(stops);
    }
    toast.info('הסדר אופס');
  };

  const handleRefreshPolyline = () => {
    fetchRoutePolyline(localStops);
    toast.success('קו המסלול עודכן');
  };

  const defaultCenter = [32.0853, 34.7818];

  if (!normalizedStops || normalizedStops.length === 0) {
    return (
      <div className="flex items-center justify-center h-[400px] bg-gray-50 rounded-lg">
        <p className="text-gray-500">אין תחנות להצגה</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Instructions */}
      <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 border border-blue-200 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-blue-600" />
            <span className="font-medium text-blue-800">Click-to-Swap:</span>
            <span className="text-gray-600">לחץ על 2 תחנות להחלפה</span>
          </div>
          <div className="w-px h-5 bg-gray-300 hidden md:block" />
          <div className="flex items-center gap-2">
            <GripVertical className="w-5 h-5 text-purple-600" />
            <span className="font-medium text-purple-800">Drag & Drop:</span>
            <span className="text-gray-600">גרור תחנה למיקום חדש</span>
          </div>
        </div>
      </div>

      {/* Selected stop indicator */}
      {swapMode && selectedStopIndex !== null && localStops[selectedStopIndex] && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-xl p-4 shadow-sm animate-pulse">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center text-white font-bold shadow-lg">
                {selectedStopIndex + 1}
              </div>
              <div>
                <p className="font-bold text-amber-800">
                  תחנה {selectedStopIndex + 1} נבחרה
                </p>
                <p className="text-sm text-amber-600">
                  {localStops[selectedStopIndex]?.customer_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-amber-700 font-medium animate-bounce">👆 לחץ על תחנה אחרת להחלפה</span>
              {/* @ts-expect-error Button types from excluded ui folder */}
              <Button
                size="sm"
                variant="outline"
                onClick={() => { setSelectedStopIndex(null); setSwapMode(false); }}
                className="border-amber-300 hover:bg-amber-100"
              >
                ביטול
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="flex gap-2 justify-end">
        {/* @ts-expect-error Button types from excluded ui folder */}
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
            {/* @ts-expect-error Button types from excluded ui folder */}
            <Button variant="outline" size="sm" onClick={handleReset}>
              <RotateCcw className="w-4 h-4 ml-1" />
              בטל שינויים
            </Button>
            {/* @ts-expect-error Button types from excluded ui folder */}
            <Button size="sm" onClick={handleSave} className="bg-green-600 hover:bg-green-700">
              <Save className="w-4 h-4 ml-1" />
              שמור סדר חדש
            </Button>
          </>
        )}
      </div>

      {/* Map */}
      <div className="relative h-[450px] rounded-xl overflow-hidden border-2 border-gray-200 shadow-xl">
        <MapContainer
          center={/** @type {[number, number]} */ (bounds.length > 0 ? bounds[0] : defaultCenter)}
          zoom={10}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; OpenStreetMap'
          />
          
          {bounds.length > 0 && <FitBounds bounds={bounds} />}

          {/* Route line - dashed when editing, solid when from Google */}
          {polylinePositions.length > 1 && (
            <Polyline
              positions={/** @type {[number, number][]} */ (polylinePositions)}
              pathOptions={{
                color: hasChanges ? '#f59e0b' : '#3b82f6',
                weight: routePolyline ? 6 : 3,
                opacity: 0.85,
                dashArray: routePolyline ? (hasChanges ? '12, 8' : undefined) : '10, 6',
                lineCap: 'round',
                lineJoin: 'round'
              }}
            />
          )}

          {loadingPolyline && (
            <div className="absolute top-3 right-3 z-[1000] bg-white/90 backdrop-blur px-4 py-2 rounded-full shadow-lg text-sm flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              טוען מסלול...
            </div>
          )}

          {/* Stop markers with drag support */}
          {normalizedStops.map((stop, index) => {
            const originalIndex = stop._index ?? index;
            const isSelected = selectedStopIndex === originalIndex;
            const isFirst = index === 0;
            const isLast = index === normalizedStops.length - 1;
            const isSwapTarget = swapMode && selectedStopIndex !== null && selectedStopIndex !== originalIndex;
            const isDragging = draggedStopIndex === originalIndex;
            
            const uniqueKey = `stop-${stop.latitude}-${stop.longitude}-order-${index}-${stop.stop_number || index}`;
            
            return (
              <DraggableMarker
                key={uniqueKey}
                position={/** @type {[number, number]} */ ([stop.latitude, stop.longitude])}
                index={originalIndex}
                onDragEnd={handleDragEnd}
                icon={createNumberedIcon(index + 1, { isFirst, isLast, isSelected, isDragging, isSwapTarget })}
                eventHandlers={{
                  click: () => handleStopClick(index, originalIndex),
                  dragstart: () => setDraggedStopIndex(originalIndex)
                }}
              >
                <Popup>
                  <div className="p-3 min-w-[240px] text-right" dir="rtl">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-bold text-base text-gray-800">{stop.customer_name}</p>
                        {stop.branch_name && <p className="text-sm text-blue-600 font-medium">{stop.branch_name}</p>}
                      </div>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm shadow ${
                        isFirst ? 'bg-green-500' : isLast ? 'bg-red-500' : 'bg-blue-500'
                      }`}>
                        {index + 1}
                      </div>
                    </div>
                    
                    <p className="text-xs text-gray-500 bg-gray-50 p-2 rounded mb-3">
                      📍 {stop.address || 'כתובת לא זמינה'}
                    </p>
                    
                    <div className="flex items-center justify-between border-t pt-2">
                      <span className="text-blue-600 font-medium text-sm">
                        תחנה {index + 1} מתוך {normalizedStops.length}
                      </span>
                      {stop.boxes_planned > 0 && (
                        <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs font-medium">
                          📦 {stop.boxes_planned}
                        </span>
                      )}
                    </div>
                    
                    <div className="mt-3 pt-2 border-t">
                      {/* @ts-expect-error Button types from excluded ui folder */}
                      <Button
                        size="sm"
                        variant={isSelected ? "default" : "outline"}
                        onClick={() => handleStopClick(index, originalIndex)}
                        className="w-full"
                      >
                        {isSelected ? '✓ נבחרה - לחץ על תחנה אחרת' : '🔄 בחר להחלפה'}
                      </Button>
                    </div>
                  </div>
                </Popup>
              </DraggableMarker>
            );
          })}
        </MapContainer>
      </div>

      {/* Enhanced Legend */}
      <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap gap-5 justify-center items-center text-sm">
          {/* First stop */}
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <div className="bg-green-600 text-white text-[10px] px-2 py-0.5 rounded-full mb-1 shadow">🏠 התחלה</div>
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white text-sm font-bold shadow-md border-2 border-white">1</div>
            </div>
            <span className="text-gray-600 font-medium">נקודת התחלה</span>
          </div>
          
          <div className="w-px h-8 bg-gray-300 hidden sm:block" />
          
          {/* Regular stop */}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-sm font-bold shadow-md border-2 border-white">5</div>
            <span className="text-gray-600 font-medium">תחנות ביניים</span>
          </div>
          
          <div className="w-px h-8 bg-gray-300 hidden sm:block" />
          
          {/* Last stop */}
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <div className="bg-red-600 text-white text-[10px] px-2 py-0.5 rounded-full mb-1 shadow">🏁 סיום</div>
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-red-400 to-red-600 flex items-center justify-center text-white text-sm font-bold shadow-md border-2 border-white">N</div>
            </div>
            <span className="text-gray-600 font-medium">נקודת סיום</span>
          </div>
          
          <div className="w-px h-8 bg-gray-300 hidden sm:block" />
          
          {/* Selected */}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-white text-sm font-bold shadow-md border-2 border-white ring-2 ring-amber-300 ring-offset-1">3</div>
            <span className="text-gray-600 font-medium">נבחרה להחלפה</span>
          </div>
          
          <div className="w-px h-8 bg-gray-300 hidden sm:block" />
          
          {/* Route line */}
          <div className="flex items-center gap-2">
            {routePolyline ? (
              <div className={`w-8 h-1.5 rounded-full shadow ${hasChanges ? 'bg-gradient-to-r from-amber-400 to-amber-600' : 'bg-gradient-to-r from-blue-400 to-blue-600'}`}></div>
            ) : (
              <div className="w-8 h-0 border-t-2 border-dashed border-gray-400"></div>
            )}
            <span className="text-gray-600 font-medium">
              {routePolyline ? (hasChanges ? 'מסלול שונה' : 'מסלול נסיעה') : 'קו אווירי'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
