import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
// @ts-ignore - Button types from excluded ui folder
import { Button } from '@/components/ui/button';
import { GripVertical, RotateCcw, ArrowLeftRight } from 'lucide-react';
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
  
  // Try different formats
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

// Origin marker icon with home emoji
const createOriginIcon = (isSelected = false) => {
  const baseSize = 44;
  const size = isSelected ? baseSize + 8 : baseSize;
  
  return L.divIcon({
    className: 'custom-marker origin-marker',
    html: `
      <div style="position: relative; display: flex; flex-direction: column; align-items: center; transition: transform 0.2s ease;">
        <div style="
          background: linear-gradient(135deg, #059669, #047857);
          color: white;
          padding: 4px 12px;
          border-radius: 14px;
          font-size: 12px;
          font-weight: bold;
          margin-bottom: 6px;
          white-space: nowrap;
          box-shadow: 0 3px 10px rgba(5,150,105,0.4);
          ${isSelected ? 'animation: labelPulse 1.5s infinite;' : ''}
        ">🏠 נקודת התחלה</div>
        <div style="
          background: linear-gradient(135deg, #10b981, #059669);
          color: white;
          width: ${size}px;
          height: ${size}px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 24px;
          border: 4px solid white;
          box-shadow: ${isSelected 
            ? '0 0 0 6px rgba(251, 191, 36, 0.7), 0 6px 20px rgba(0,0,0,0.4)' 
            : '0 4px 15px rgba(0,0,0,0.35)'};
          ${isSelected ? 'animation: markerPulse 1s infinite;' : ''}
          cursor: pointer;
        ">0</div>
      </div>
      <style>
        @keyframes markerPulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }
        @keyframes labelPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
      </style>
    `,
    iconSize: [size, size + 40],
    iconAnchor: [size / 2, size + 40],
    popupAnchor: [0, -(size + 40)]
  });
};

// Stop marker icon with number
const createStopIcon = (number, options = {}) => {
  const { isSelected = false, isLast = false, isDragging = false, isSwapTarget = false } = options;
  
  let bgColor = '#3b82f6'; // Default blue
  if (isLast) bgColor = '#ef4444'; // Red for last
  if (isSwapTarget) bgColor = '#f59e0b'; // Amber for swap target
  if (isSelected) bgColor = '#8b5cf6'; // Purple for selected
  if (isDragging) bgColor = '#6366f1'; // Indigo for dragging
  
  const baseSize = 40;
  const size = (isSelected || isDragging) ? baseSize + 10 : baseSize;
  const fontSize = (isSelected || isDragging) ? 18 : 15;
  
  return L.divIcon({
    className: 'custom-marker stop-marker',
    html: `
      <div style="
        position: relative; 
        display: flex; 
        flex-direction: column; 
        align-items: center;
        transition: all 0.2s ease;
        ${isDragging ? 'opacity: 0.9; transform: scale(1.15);' : ''}
      ">
        ${isLast ? `
          <div style="
            background: linear-gradient(135deg, #dc2626, #b91c1c);
            color: white;
            padding: 3px 10px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: bold;
            margin-bottom: 5px;
            white-space: nowrap;
            box-shadow: 0 2px 8px rgba(220,38,38,0.4);
          ">🏁 תחנה אחרונה</div>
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
          border: ${(isSelected || isDragging) ? 4 : 3}px solid white;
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
      </style>
    `,
    iconSize: [size, size + (isLast || isSwapTarget ? 30 : 0)],
    iconAnchor: [size / 2, size + (isLast || isSwapTarget ? 30 : 0)],
    popupAnchor: [0, -(size + (isLast || isSwapTarget ? 30 : 0))]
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
function DraggableMarker({ position, icon, children, onDragEnd, index, eventHandlers, isDraggable = false }) {
  const markerRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);

  const handlers = useMemo(() => {
    if (!isDraggable) return eventHandlers || {};
    return {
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
    };
  }, [eventHandlers, onDragEnd, index, isDraggable]);

  return (
    <Marker
      ref={markerRef}
      position={position}
      icon={icon}
      draggable={isDraggable}
      eventHandlers={handlers}
    >
      {children}
    </Marker>
  );
}

export default function RouteResultMap({ 
  origin, 
  stops, 
  polyline, 
  onStopsReorder,
  isEditMode = false,
  showInstructions = true 
}) {
  const [selectedStopIndex, setSelectedStopIndex] = useState(null);
  const [swapMode, setSwapMode] = useState(false);
  const [draggedStopIndex, setDraggedStopIndex] = useState(null);
  const [localStops, setLocalStops] = useState(stops || []);

  // Sync local stops with props
  useEffect(() => {
    setLocalStops(stops || []);
    setSelectedStopIndex(null);
    setSwapMode(false);
  }, [stops]);

  // Get origin coordinates with multi-format support
  const originCoords = useMemo(() => {
    const { lat, lng } = getCoordinates(origin);
    return lat && lng ? { lat, lng } : null;
  }, [origin]);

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

  // Calculate bounds to fit all points
  const bounds = useMemo(() => {
    const points = [];
    if (originCoords) {
      points.push([originCoords.lat, originCoords.lng]);
    }
    normalizedStops.forEach(stop => {
      points.push([stop.latitude, stop.longitude]);
    });
    return points;
  }, [originCoords, normalizedStops]);

  // Decode polyline or use direct lines as fallback
  const routePath = useMemo(() => {
    if (polyline) {
      return decodePolyline(polyline);
    }
    // Fallback: straight lines between points
    const points = [];
    if (originCoords) {
      points.push([originCoords.lat, originCoords.lng]);
    }
    normalizedStops.forEach(stop => {
      points.push([stop.latitude, stop.longitude]);
    });
    return points;
  }, [originCoords, normalizedStops, polyline]);

  // Handle click-to-swap - uses original indices to avoid filter mismatch
  const handleStopClick = useCallback((clickedIndex, originalIndex) => {
    if (!isEditMode) return;

    // Use original index for actual swapping
    const actualIndex = originalIndex ?? clickedIndex;

    if (selectedStopIndex !== null && selectedStopIndex !== actualIndex) {
      // Perform swap using original indices
      const newStops = [...localStops];
      [newStops[selectedStopIndex], newStops[actualIndex]] = [newStops[actualIndex], newStops[selectedStopIndex]];
      
      // Update stop numbers and ensure coordinates are preserved
      const updatedStops = newStops.map((s, i) => ({ 
        ...s, 
        stop_number: i + 1,
        // Ensure latitude/longitude are numbers
        latitude: typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude) || null,
        longitude: typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude) || null
      }));
      
      console.log('📍 Swap complete. Stops with coords:', updatedStops.filter(s => s.latitude && s.longitude).length);
      
      setLocalStops(updatedStops);
      setSelectedStopIndex(null);
      setSwapMode(false);
      
      if (onStopsReorder) {
        onStopsReorder(updatedStops);
      }
    } else if (selectedStopIndex === actualIndex) {
      // Deselect
      setSelectedStopIndex(null);
      setSwapMode(false);
    } else {
      // Select for swap
      setSelectedStopIndex(actualIndex);
      setSwapMode(true);
    }
  }, [selectedStopIndex, localStops, isEditMode, onStopsReorder]);

  // Handle drag-and-drop reorder - uses original indices
  const handleDragEnd = useCallback((draggedOriginalIndex, newLatLng) => {
    if (!isEditMode || !onStopsReorder) return;
    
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
    if (closestOriginalIndex !== draggedOriginalIndex && minDistance < 0.01) { // ~1km threshold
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
      onStopsReorder(updatedStops);
    }
    
    setDraggedStopIndex(null);
  }, [normalizedStops, localStops, isEditMode, onStopsReorder]);

  // Cancel selection
  const handleCancelSelection = () => {
    setSelectedStopIndex(null);
    setSwapMode(false);
  };

  // Reset to original order
  const handleReset = () => {
    setLocalStops(stops || []);
    setSelectedStopIndex(null);
    setSwapMode(false);
    if (onStopsReorder) {
      onStopsReorder(stops || []);
    }
  };

  const defaultCenter = [32.0853, 34.7818]; // Tel Aviv

  return (
    <div className="space-y-3">
      {/* Edit Mode Instructions */}
      {isEditMode && showInstructions && (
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
      )}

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
                  {localStops[selectedStopIndex]?.customer_name || localStops[selectedStopIndex]?.branch_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-amber-700 font-medium animate-bounce">👆 לחץ על תחנה אחרת להחלפה</span>
              {/* @ts-expect-error Button types from excluded ui folder */}
              <Button 
                size="sm" 
                variant="outline" 
                onClick={handleCancelSelection}
                className="border-amber-300 hover:bg-amber-100"
              >
                ביטול
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Map Container */}
      <div className="relative h-[450px] rounded-xl overflow-hidden border-2 border-gray-200 shadow-xl">
        <MapContainer
          center={/** @type {[number, number]} */ (bounds.length > 0 ? bounds[0] : defaultCenter)}
          zoom={10}
          style={{ height: '100%', width: '100%' }}
          className="z-0"
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          
          {/* Auto-fit bounds */}
          {bounds.length > 0 && <FitBounds bounds={bounds} />}

          {/* Route polyline */}
          {routePath.length > 1 && (
            <Polyline
              positions={/** @type {[number, number][]} */ (routePath)}
              pathOptions={{
                color: polyline ? '#3b82f6' : '#9ca3af',
                weight: polyline ? 6 : 3,
                opacity: 0.85,
                // Dashed line when no polyline (edit mode indication)
                dashArray: !polyline || isEditMode ? '12, 8' : undefined,
                lineCap: 'round',
                lineJoin: 'round'
              }}
            />
          )}

          {/* Origin marker */}
          {originCoords && (
            <Marker
              position={[originCoords.lat, originCoords.lng]}
              icon={createOriginIcon(false)}
            >
              <Popup>
                <div className="text-right p-3 min-w-[220px]" dir="rtl">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-2xl">🏠</span>
                    <span className="font-bold text-green-700 text-lg">נקודת התחלה</span>
                  </div>
                  <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded">
                    {origin?.address || origin?.formatted_address || 'כתובת לא זמינה'}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Stop markers with drag support */}
          {normalizedStops.map((stop, index) => {
            const originalIndex = stop._index ?? index;
            const isLast = index === normalizedStops.length - 1;
            const isSelected = selectedStopIndex === originalIndex;
            const isSwapTarget = swapMode && selectedStopIndex !== null && selectedStopIndex !== originalIndex;
            const isDragging = draggedStopIndex === originalIndex;

            return (
              <DraggableMarker
                key={stop._uid || `stop-${index}-${stop.latitude}-${stop.longitude}`}
                position={[stop.latitude, stop.longitude]}
                index={index}
                onDragEnd={handleDragEnd}
                isDraggable={isEditMode}
                icon={createStopIcon(index + 1, { isSelected, isLast, isDragging, isSwapTarget })}
                eventHandlers={{
                  click: () => handleStopClick(index, stop._index),
                  dragstart: () => setDraggedStopIndex(stop._index ?? index)
                }}
              >
                <Popup>
                  <div className="text-right p-3 min-w-[240px]" dir="rtl">
                    {/* Header */}
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-bold text-base text-gray-800">
                          {stop.customer_name || stop.name}
                        </p>
                        {stop.branch_name && (
                          <p className="text-sm text-blue-600 font-medium">{stop.branch_name}</p>
                        )}
                      </div>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-sm shadow ${isLast ? 'bg-red-500' : 'bg-blue-500'}`}>
                        {index + 1}
                      </div>
                    </div>
                    
                    {/* Address */}
                    <p className="text-xs text-gray-500 bg-gray-50 p-2 rounded mb-3">
                      📍 {stop.address || 'כתובת לא זמינה'}
                    </p>
                    
                    {/* Details */}
                    <div className="flex items-center justify-between border-t pt-2">
                      <span className="text-blue-600 font-medium text-sm">
                        תחנה {index + 1} מתוך {normalizedStops.length}
                      </span>
                      {stop.boxes_planned > 0 && (
                        <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-xs font-medium">
                          📦 {stop.boxes_planned} קרטונים
                        </span>
                      )}
                    </div>
                    
                    {/* Action buttons */}
                    {isEditMode && (
                      <div className="mt-3 pt-2 border-t">
                        {/* @ts-expect-error Button types from excluded ui folder */}
                        <Button
                          size="sm"
                          variant={isSelected ? "default" : "outline"}
                          onClick={() => handleStopClick(index)}
                          className="w-full"
                        >
                          {isSelected ? '✓ נבחרה - לחץ על תחנה אחרת' : '🔄 בחר להחלפה'}
                        </Button>
                      </div>
                    )}
                  </div>
                </Popup>
              </DraggableMarker>
            );
          })}
        </MapContainer>

        {/* Floating reset button */}
        {isEditMode && (
          <div className="absolute top-3 left-3 z-[1000]">
            {/* @ts-expect-error Button types from excluded ui folder */}
            <Button
              size="sm"
              variant="secondary"
              onClick={handleReset}
              className="bg-white/90 backdrop-blur shadow-lg hover:bg-white"
            >
              <RotateCcw className="w-4 h-4 ml-1" />
              איפוס סדר
            </Button>
          </div>
        )}
      </div>

      {/* Enhanced Legend */}
      <div className="bg-gradient-to-r from-gray-50 to-gray-100 rounded-xl p-4 shadow-sm">
        <div className="flex flex-wrap gap-5 justify-center items-center text-sm">
          {/* Origin */}
          <div className="flex items-center gap-2">
            <div className="flex flex-col items-center">
              <div className="bg-green-600 text-white text-[10px] px-2 py-0.5 rounded-full mb-1 shadow">🏠 התחלה</div>
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center text-white text-sm font-bold shadow-md border-2 border-white">0</div>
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
            <span className="text-gray-600 font-medium">תחנה אחרונה</span>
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
            {polyline ? (
              <div className="w-8 h-1.5 bg-gradient-to-r from-blue-400 to-blue-600 rounded-full shadow"></div>
            ) : (
              <div className="w-8 h-0 border-t-2 border-dashed border-gray-400"></div>
            )}
            <span className="text-gray-600 font-medium">
              {polyline ? 'מסלול נסיעה' : 'קו אווירי (ללא מסלול)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
