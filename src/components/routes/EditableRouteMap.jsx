import React, { useState, useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Save, RotateCcw, ChevronUp, ChevronDown } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

// Fix for default marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Create numbered marker icon
const createNumberedIcon = (number, isFirst, isLast) => {
  const color = isFirst ? '#16a34a' : isLast ? '#dc2626' : '#2563eb';
  return L.divIcon({
    className: 'custom-numbered-marker',
    html: `
      <div style="
        background: ${color};
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: 14px;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        cursor: pointer;
      ">${number}</div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16]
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
  const [editingStopIndex, setEditingStopIndex] = useState(null);
  const [localStops, setLocalStops] = useState(stops);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    setLocalStops(stops);
    setHasChanges(false);
  }, [stops]);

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
    // Update stop numbers
    const updatedStops = newStops.map((s, i) => ({ ...s, stop_number: i + 1 }));
    setLocalStops(updatedStops);
    setHasChanges(true);
  };

  const moveStopDown = (index) => {
    if (index === localStops.length - 1) return;
    const newStops = [...localStops];
    [newStops[index], newStops[index + 1]] = [newStops[index + 1], newStops[index]];
    // Update stop numbers
    const updatedStops = newStops.map((s, i) => ({ ...s, stop_number: i + 1 }));
    setLocalStops(updatedStops);
    setHasChanges(true);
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

  // Create polyline from stops
  const polylinePositions = localStops
    .filter(s => s.latitude && s.longitude)
    .map(s => [s.latitude, s.longitude]);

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

          {/* Route polyline */}
          {polylinePositions.length > 1 && (
            <Polyline
              positions={polylinePositions}
              color="#3b82f6"
              weight={4}
              opacity={0.8}
            />
          )}

          {/* Stop markers */}
          {localStops.map((stop, index) => {
            if (!stop.latitude || !stop.longitude) return null;
            
            return (
              <Marker
                key={`marker-${index}`}
                position={[stop.latitude, stop.longitude]}
                icon={createNumberedIcon(index + 1, index === 0, index === localStops.length - 1)}
              >
                <Popup>
                  <div className="p-2 min-w-[200px]">
                    <h4 className="font-bold text-gray-900">{stop.customer_name}</h4>
                    <p className="text-sm text-gray-600">{stop.branch_name}</p>
                    <p className="text-xs text-gray-500 mt-1">{stop.address}</p>
                    
                    <div className="flex gap-2 mt-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => moveStopUp(index)}
                        disabled={index === 0}
                        className="flex-1"
                      >
                        <ChevronUp className="w-4 h-4" />
                        הזז למעלה
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => moveStopDown(index)}
                        disabled={index === localStops.length - 1}
                        className="flex-1"
                      >
                        <ChevronDown className="w-4 h-4" />
                        הזז למטה
                      </Button>
                    </div>
                    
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

      <p className="text-center text-sm text-gray-500">
        לחץ על סמן במפה כדי לשנות את סדר התחנות
      </p>
    </div>
  );
}