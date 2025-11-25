import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Button } from '@/components/ui/button';
import { Save, RotateCcw, ChevronUp, ChevronDown, ArrowRight } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Create numbered marker icon
const createNumberedIcon = (number, isFirst, isLast, isSelected = false) => {
  const color = isSelected ? '#f59e0b' : isFirst ? '#16a34a' : isLast ? '#dc2626' : '#2563eb';
  const size = isSelected ? 40 : 32;
  const border = isSelected ? '4px solid #fbbf24' : '3px solid white';
  const animation = isSelected ? 'animation: pulse 1s infinite;' : '';
  
  return L.divIcon({
    className: 'custom-numbered-marker',
    html: `
      <style>
        @keyframes pulse {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.1); }
        }
      </style>
      <div style="
        background: ${color};
        color: white;
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: ${isSelected ? 16 : 14}px;
        border: ${border};
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        cursor: pointer;
        ${animation}
      ">${number}</div>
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

export default function EditableRouteMap({ stops, onReorder, onSave }) {
  const [localStops, setLocalStops] = useState(stops);
  const [hasChanges, setHasChanges] = useState(false);
  const [selectedStopIndex, setSelectedStopIndex] = useState(null);

  useEffect(() => {
    setLocalStops(stops);
    setHasChanges(false);
  }, [stops]);

  // Swap two stops - syncs with parent immediately
  const swapStops = useCallback((fromIndex, toIndex) => {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || 
        fromIndex >= localStops.length || toIndex >= localStops.length) return;
    
    const newStops = [...localStops];
    [newStops[fromIndex], newStops[toIndex]] = [newStops[toIndex], newStops[fromIndex]];
    const updatedStops = newStops.map((s, i) => ({ ...s, stop_number: i + 1 }));
    setLocalStops(updatedStops);
    setHasChanges(true);
    setSelectedStopIndex(null);
    // Sync with parent immediately
    onReorder(updatedStops);
  }, [localStops, onReorder]);

  // Calculate center from stops
  const center = useMemo(() => {
    if (!localStops || localStops.length === 0) {
      return [32.0853, 34.7818]; // Default: Tel Aviv
    }
    
    const validStops = localStops.filter(s => s.latitude && s.longitude);
    if (validStops.length === 0) {
      return [32.0853, 34.7818];
    }
    
    const avgLat = validStops.reduce((sum, s) => sum + s.latitude, 0) / validStops.length;
    const avgLng = validStops.reduce((sum, s) => sum + s.longitude, 0) / validStops.length;
    return [avgLat, avgLng];
  }, [localStops]);

  const moveStopUp = (index) => {
    if (index === 0) return;
    const newStops = [...localStops];
    [newStops[index - 1], newStops[index]] = [newStops[index], newStops[index - 1]];
    const updatedStops = newStops.map((s, i) => ({ ...s, stop_number: i + 1 }));
    setLocalStops(updatedStops);
    setHasChanges(true);
    onReorder(updatedStops);
  };

  const moveStopDown = (index) => {
    if (index === localStops.length - 1) return;
    const newStops = [...localStops];
    [newStops[index], newStops[index + 1]] = [newStops[index + 1], newStops[index]];
    const updatedStops = newStops.map((s, i) => ({ ...s, stop_number: i + 1 }));
    setLocalStops(updatedStops);
    setHasChanges(true);
    onReorder(updatedStops);
  };

  const handleSave = () => {
    onReorder(localStops);
    if (onSave) {
      onSave(localStops);
    }
    setHasChanges(false);
  };

  const handleReset = () => {
    setLocalStops(stops);
    setHasChanges(false);
  };

  // Create polyline from stops - useMemo to ensure reactivity
  const polylinePositions = useMemo(() => {
    return localStops
      .filter(s => s.latitude && s.longitude)
      .map(s => [s.latitude, s.longitude]);
  }, [localStops]);
  
  // Key to force polyline re-render on changes
  const polylineKey = useMemo(() => {
    return localStops.map(s => s.id || s.customer_name).join('-');
  }, [localStops]);

  return (
    <div className="space-y-3">
      {/* Action buttons */}
      {hasChanges && (
        <div className="flex gap-2 justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
          >
            <RotateCcw className="w-4 h-4 ml-1" />
            בטל שינויים
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            className="bg-green-600 hover:bg-green-700"
          >
            <Save className="w-4 h-4 ml-1" />
            שמור סדר חדש
          </Button>
        </div>
      )}

      {/* Map */}
      <div className="h-[400px] rounded-lg overflow-hidden border border-gray-200 shadow-sm">
        <MapContainer
          center={center}
          zoom={10}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <MapCenter center={center} zoom={10} />

          {/* Route polyline - updates in real-time */}
          {polylinePositions.length > 1 && (
            <Polyline
              key={polylineKey}
              positions={polylinePositions}
              pathOptions={{
                color: '#3b82f6',
                weight: 5,
                opacity: 0.9,
                dashArray: hasChanges ? '10, 10' : null
              }}
            />
          )}

          {/* Stop markers */}
          {localStops.map((stop, index) => {
            if (!stop.latitude || !stop.longitude) return null;
            const isSelected = selectedStopIndex === index;
            
            return (
              <Marker
                key={`marker-${index}`}
                position={[stop.latitude, stop.longitude]}
                icon={createNumberedIcon(index + 1, index === 0, index === localStops.length - 1, isSelected)}
                eventHandlers={{
                  click: () => {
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
                  }
                }}
              >
                <Popup>
                  <div className="p-2 min-w-[220px]">
                    <h4 className="font-bold text-gray-900">{stop.customer_name}</h4>
                    <p className="text-sm text-gray-600">{stop.branch_name}</p>
                    <p className="text-xs text-gray-500 mt-1">{stop.address}</p>
                    
                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => { e.stopPropagation(); moveStopUp(index); }}
                        disabled={index === 0}
                        className="flex-1"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => { e.stopPropagation(); moveStopDown(index); }}
                        disabled={index === localStops.length - 1}
                        className="flex-1"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </Button>
                    </div>

                    <Button
                      size="sm"
                      variant={isSelected ? "default" : "outline"}
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setSelectedStopIndex(isSelected ? null : index); 
                      }}
                      className="w-full mt-2"
                    >
                      {isSelected ? 'בחר תחנה להחלפה' : 'בחר להחלפה'}
                    </Button>
                    
                    <div className="mt-2 text-center">
                      <span className="inline-block px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full">
                        תחנה {index + 1} מתוך {localStops.length}
                      </span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
          
          {/* Draw arrows on the route line - updates in real-time */}
          {polylinePositions.length > 1 && polylinePositions.slice(0, -1).map((pos, idx) => {
            const nextPos = polylinePositions[idx + 1];
            const midLat = (pos[0] + nextPos[0]) / 2;
            const midLng = (pos[1] + nextPos[1]) / 2;
            
            // Calculate angle for arrow
            const angle = Math.atan2(nextPos[0] - pos[0], nextPos[1] - pos[1]) * 180 / Math.PI;
            
            return (
              <Marker
                key={`arrow-${polylineKey}-${idx}`}
                position={[midLat, midLng]}
                icon={L.divIcon({
                  className: 'route-arrow',
                  html: `<div style="
                    transform: rotate(${-angle + 90}deg);
                    color: #3b82f6;
                    font-size: 20px;
                    font-weight: bold;
                    text-shadow: 0 0 3px white;
                  ">➤</div>`,
                  iconSize: [24, 24],
                  iconAnchor: [12, 12]
                })}
                interactive={false}
              />
            );
          })}
        </MapContainer>
      </div>

      {/* Legend */}
      <div className="flex gap-4 justify-center text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-green-600"></div>
          <span>נקודת התחלה</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-blue-600"></div>
          <span>תחנות ביניים</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-red-600"></div>
          <span>תחנה אחרונה</span>
        </div>
      </div>

      {selectedStopIndex !== null && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg p-3 text-center">
          <p className="text-amber-800 font-medium">
            🔄 תחנה {selectedStopIndex + 1} נבחרה - לחץ על תחנה אחרת להחלפת מיקום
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

      <p className="text-center text-sm text-gray-500">
        לחץ על תחנה ואז על תחנה אחרת כדי להחליף ביניהן • השינויים מתעדכנים בזמן אמת
      </p>
    </div>
  );
}