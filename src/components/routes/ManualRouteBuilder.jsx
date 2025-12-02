import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { 
  MapPin, Truck, Route as RouteIcon, Check, X, RotateCcw, 
  Loader2, Navigation, Package, Clock, Trash2
} from 'lucide-react';
import { toast } from 'sonner';
import 'leaflet/dist/leaflet.css';

// Custom marker icon with number
const createNumberedIcon = (number, isSelected, isInRoute) => {
  const bgColor = isInRoute ? '#10b981' : isSelected ? '#3b82f6' : '#6b7280';
  const size = isInRoute ? 32 : 28;
  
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
        font-size: ${isInRoute ? '14px' : '12px'};
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        cursor: pointer;
      ">
        ${isInRoute ? number : ''}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
  });
};

// Loading point icon
const createLoadingPointIcon = () => {
  return L.divIcon({
    className: 'loading-point-marker',
    html: `
      <div style="
        background: linear-gradient(135deg, #f59e0b, #d97706);
        color: white;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: 18px;
        border: 4px solid white;
        box-shadow: 0 4px 12px rgba(0,0,0,0.4);
      ">
        🚚
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
};

// Map bounds component
function FitBounds({ points }) {
  const map = useMap();
  
  useEffect(() => {
    if (points.length > 0) {
      const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng]));
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [points, map]);
  
  return null;
}

export default function ManualRouteBuilder({ onClose }) {
  const [selectedDriver, setSelectedDriver] = useState('');
  const [routeName, setRouteName] = useState('');
  const [routeDate, setRouteDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedLoadingPoint, setSelectedLoadingPoint] = useState('');
  const [routeStops, setRouteStops] = useState([]); // Ordered list of selected stops
  const [isBuilding, setIsBuilding] = useState(false);
  const [polyline, setPolyline] = useState(null);

  const queryClient = useQueryClient();

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['orders', routeDate],
    queryFn: () => base44.entities.Order.filter({ delivery_date: routeDate }),
  });

  const { data: loadingPoints = [] } = useQuery({
    queryKey: ['loadingPoints'],
    queryFn: () => base44.entities.LoadingPoint.list(),
  });

  // Build available stops from orders
  const availableStops = useMemo(() => {
    const stops = [];
    
    orders.forEach(order => {
      const customer = customers.find(c => c.id === order.customer_id);
      if (!customer) return;
      
      // Find the branch
      const branchIndex = order.branch_id?.split('_')[1];
      const branch = customer.branches?.[branchIndex];
      
      if (branch) {
        // We need coordinates - use a default Israel center and offset based on city
        // In production, you'd geocode addresses or store coordinates
        const cityCoords = getCityCoordinates(branch.city);
        
        stops.push({
          id: order.id,
          order_id: order.id,
          customer_id: order.customer_id,
          customer_name: order.customer_name,
          branch_name: order.branch_name,
          address: `${branch.address}, ${branch.city}`,
          city: branch.city,
          boxes: order.boxes_ordered || 0,
          lat: cityCoords.lat + (Math.random() - 0.5) * 0.02,
          lng: cityCoords.lng + (Math.random() - 0.5) * 0.02,
        });
      }
    });
    
    return stops;
  }, [orders, customers]);

  // Get loading point coordinates
  const loadingPointCoords = useMemo(() => {
    const lp = loadingPoints.find(l => l.id === selectedLoadingPoint);
    if (lp) {
      const coords = getCityCoordinates(lp.location || lp.name);
      return { lat: coords.lat, lng: coords.lng, name: lp.name };
    }
    return null;
  }, [selectedLoadingPoint, loadingPoints]);

  // All map points
  const allMapPoints = useMemo(() => {
    const points = availableStops.map(s => ({ lat: s.lat, lng: s.lng }));
    if (loadingPointCoords) {
      points.push({ lat: loadingPointCoords.lat, lng: loadingPointCoords.lng });
    }
    return points;
  }, [availableStops, loadingPointCoords]);

  // Handle stop click
  const handleStopClick = (stop) => {
    const isInRoute = routeStops.some(s => s.id === stop.id);
    
    if (isInRoute) {
      // Remove from route
      setRouteStops(prev => prev.filter(s => s.id !== stop.id));
      setPolyline(null);
    } else {
      // Add to route
      setRouteStops(prev => [...prev, stop]);
      setPolyline(null);
    }
  };

  // Remove stop from route
  const removeStopFromRoute = (index) => {
    setRouteStops(prev => prev.filter((_, i) => i !== index));
    setPolyline(null);
  };

  // Reset route
  const resetRoute = () => {
    setRouteStops([]);
    setPolyline(null);
  };

  // Calculate route polyline
  const calculatePolyline = async () => {
    if (routeStops.length < 1) {
      toast.error('יש לבחור לפחות תחנה אחת');
      return;
    }
    
    if (!loadingPointCoords) {
      toast.error('יש לבחור נקודת העמסה');
      return;
    }

    setIsBuilding(true);
    
    try {
      const stopsForApi = [
        { latitude: loadingPointCoords.lat, longitude: loadingPointCoords.lng },
        ...routeStops.map(s => ({ latitude: s.lat, longitude: s.lng }))
      ];

      const response = await base44.functions.invoke('getRoutePolyline', {
        stops: stopsForApi
      });

      if (response.data.success) {
        setPolyline(decodePolyline(response.data.polyline));
        toast.success('המסלול חושב בהצלחה!');
      } else {
        toast.error('שגיאה בחישוב המסלול');
      }
    } catch (error) {
      console.error(error);
      toast.error('שגיאה בחישוב המסלול');
    } finally {
      setIsBuilding(false);
    }
  };

  // Save route mutation
  const saveRouteMutation = useMutation({
    mutationFn: async () => {
      const driver = drivers.find(d => d.id === selectedDriver);
      const lp = loadingPoints.find(l => l.id === selectedLoadingPoint);
      
      const routeData = {
        route_name: routeName || `מסלול ${routeDate}`,
        route_date: routeDate,
        driver_id: selectedDriver,
        driver_name: driver?.name || '',
        loading_point: lp?.name || '',
        status: 'מתוכנן',
        boxes_loaded: routeStops.reduce((sum, s) => sum + (s.boxes || 0), 0),
        stops: routeStops.map((stop, index) => ({
          stop_number: index + 1,
          order_id: stop.order_id,
          customer_id: stop.customer_id,
          customer_name: stop.customer_name,
          branch_name: stop.branch_name,
          address: stop.address,
          boxes_planned: stop.boxes,
          status: 'ממתין'
        }))
      };

      return base44.entities.Route.create(routeData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success('המסלול נשמר בהצלחה!');
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה בשמירת המסלול: ' + error.message);
    }
  });

  const totalBoxes = routeStops.reduce((sum, s) => sum + (s.boxes || 0), 0);

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="p-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Navigation className="w-5 h-5 text-blue-600" />
            בניית מסלול ידנית - לחץ על הנקודות במפה לפי הסדר הרצוי
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
          <div className="w-80 border-l bg-gray-50 p-4 overflow-y-auto flex flex-col gap-4">
            {/* Route Settings */}
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">שם המסלול</Label>
                <Input
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="שם המסלול..."
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">תאריך</Label>
                <Input
                  type="date"
                  value={routeDate}
                  onChange={(e) => setRouteDate(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">נהג</Label>
                <Select value={selectedDriver} onValueChange={setSelectedDriver}>
                  <SelectTrigger>
                    <SelectValue placeholder="בחר נהג" />
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.map(d => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">נקודת העמסה</Label>
                <Select value={selectedLoadingPoint} onValueChange={setSelectedLoadingPoint}>
                  <SelectTrigger>
                    <SelectValue placeholder="בחר נקודת העמסה" />
                  </SelectTrigger>
                  <SelectContent>
                    {loadingPoints.map(lp => (
                      <SelectItem key={lp.id} value={lp.id}>{lp.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Selected Stops */}
            <div className="flex-1 overflow-y-auto">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold text-sm flex items-center gap-1">
                  <RouteIcon className="w-4 h-4" />
                  תחנות במסלול ({routeStops.length})
                </h4>
                {routeStops.length > 0 && (
                  <Button size="sm" variant="ghost" onClick={resetRoute}>
                    <RotateCcw className="w-3 h-3 ml-1" />
                    איפוס
                  </Button>
                )}
              </div>

              {routeStops.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">
                  לחץ על נקודות במפה כדי להוסיף תחנות
                </p>
              ) : (
                <div className="space-y-2">
                  {routeStops.map((stop, index) => (
                    <Card key={stop.id} className="bg-white">
                      <CardContent className="p-2 flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-green-500 text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                          {index + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{stop.customer_name}</p>
                          <p className="text-xs text-gray-500 truncate">{stop.branch_name}</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-blue-600 flex-shrink-0">
                          <Package className="w-3 h-3" />
                          {stop.boxes}
                        </div>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                          onClick={() => removeStopFromRoute(index)}
                        >
                          <X className="w-3 h-3 text-red-500" />
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Summary & Actions */}
            <div className="space-y-3 pt-3 border-t">
              <div className="flex justify-between text-sm">
                <span>סה״כ קרטונים:</span>
                <span className="font-bold text-blue-600">{totalBoxes}</span>
              </div>

              <Button
                onClick={calculatePolyline}
                disabled={routeStops.length < 1 || !selectedLoadingPoint || isBuilding}
                className="w-full bg-blue-600 hover:bg-blue-700"
              >
                {isBuilding ? (
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                ) : (
                  <RouteIcon className="w-4 h-4 ml-2" />
                )}
                חשב מסלול
              </Button>

              <Button
                onClick={() => saveRouteMutation.mutate()}
                disabled={routeStops.length < 1 || !selectedDriver || saveRouteMutation.isPending}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                {saveRouteMutation.isPending ? (
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 ml-2" />
                )}
                שמור מסלול
              </Button>
            </div>
          </div>

          {/* Map */}
          <div className="flex-1 relative">
            {availableStops.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                <div className="text-center">
                  <MapPin className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">אין הזמנות לתאריך {routeDate}</p>
                  <p className="text-sm text-gray-400">שנה את התאריך או הוסף הזמנות</p>
                </div>
              </div>
            ) : (
              <MapContainer
                center={[31.5, 34.8]}
                zoom={8}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; OpenStreetMap contributors'
                />
                
                <FitBounds points={allMapPoints} />

                {/* Loading Point Marker */}
                {loadingPointCoords && (
                  <Marker
                    position={[loadingPointCoords.lat, loadingPointCoords.lng]}
                    icon={createLoadingPointIcon()}
                  >
                    <Popup>
                      <div className="text-center">
                        <strong>נקודת העמסה</strong>
                        <p>{loadingPointCoords.name}</p>
                      </div>
                    </Popup>
                  </Marker>
                )}

                {/* Stop Markers */}
                {availableStops.map((stop) => {
                  const routeIndex = routeStops.findIndex(s => s.id === stop.id);
                  const isInRoute = routeIndex !== -1;
                  
                  return (
                    <Marker
                      key={stop.id}
                      position={[stop.lat, stop.lng]}
                      icon={createNumberedIcon(routeIndex + 1, false, isInRoute)}
                      eventHandlers={{
                        click: () => handleStopClick(stop)
                      }}
                    >
                      <Popup>
                        <div className="text-sm">
                          <strong>{stop.customer_name}</strong>
                          <p>{stop.branch_name}</p>
                          <p className="text-gray-500">{stop.address}</p>
                          <p className="text-blue-600 font-medium">{stop.boxes} קרטונים</p>
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}

                {/* Route Polyline */}
                {polyline && (
                  <Polyline
                    positions={polyline}
                    color="#3b82f6"
                    weight={4}
                    opacity={0.8}
                  />
                )}

                {/* Simple line connecting selected stops */}
                {!polyline && routeStops.length > 0 && loadingPointCoords && (
                  <Polyline
                    positions={[
                      [loadingPointCoords.lat, loadingPointCoords.lng],
                      ...routeStops.map(s => [s.lat, s.lng])
                    ]}
                    color="#9ca3af"
                    weight={2}
                    dashArray="5, 10"
                    opacity={0.6}
                  />
                )}
              </MapContainer>
            )}

            {/* Instructions Overlay */}
            <div className="absolute top-4 right-4 bg-white/90 backdrop-blur rounded-lg p-3 shadow-lg max-w-xs">
              <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                <Navigation className="w-4 h-4 text-blue-600" />
                הוראות
              </h4>
              <ul className="text-xs text-gray-600 space-y-1">
                <li>• בחר נקודת העמסה (משמאל)</li>
                <li>• לחץ על נקודות במפה לפי סדר המסלול</li>
                <li>• לחץ שוב על נקודה להסרה</li>
                <li>• לחץ "חשב מסלול" לראות את הקו</li>
                <li>• לחץ "שמור מסלול" לסיום</li>
              </ul>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Helper: Decode Google polyline
function decodePolyline(encoded) {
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
}

// Helper: Get approximate coordinates for Israeli cities
function getCityCoordinates(city) {
  const cities = {
    'תל אביב': { lat: 32.0853, lng: 34.7818 },
    'ירושלים': { lat: 31.7683, lng: 35.2137 },
    'חיפה': { lat: 32.7940, lng: 34.9896 },
    'באר שבע': { lat: 31.2530, lng: 34.7915 },
    'אשדוד': { lat: 31.8044, lng: 34.6553 },
    'נתניה': { lat: 32.3215, lng: 34.8532 },
    'ראשון לציון': { lat: 31.9730, lng: 34.7925 },
    'פתח תקווה': { lat: 32.0841, lng: 34.8878 },
    'רמת גן': { lat: 32.0680, lng: 34.8248 },
    'הרצליה': { lat: 32.1663, lng: 34.8463 },
    'רחובות': { lat: 31.8928, lng: 34.8113 },
    'אשקלון': { lat: 31.6688, lng: 34.5743 },
    'כפר סבא': { lat: 32.1780, lng: 34.9066 },
    'רעננה': { lat: 32.1836, lng: 34.8706 },
    'מודיעין': { lat: 31.8939, lng: 35.0103 },
    'הוד השרון': { lat: 32.1500, lng: 34.8833 },
    'בת ים': { lat: 32.0231, lng: 34.7518 },
    'גבעתיים': { lat: 32.0717, lng: 34.8124 },
    'קריית גת': { lat: 31.6100, lng: 34.7642 },
    'נתיבות': { lat: 31.4167, lng: 34.5833 },
    'שדרות': { lat: 31.5250, lng: 34.5964 },
    'עפולה': { lat: 32.6100, lng: 35.2900 },
    'נצרת': { lat: 32.7021, lng: 35.2978 },
    'טבריה': { lat: 32.7922, lng: 35.5312 },
    'עכו': { lat: 32.9278, lng: 35.0817 },
    'קריית שמונה': { lat: 33.2075, lng: 35.5697 },
    'אילת': { lat: 29.5577, lng: 34.9519 },
    'דימונה': { lat: 31.0667, lng: 35.0333 },
    'ערד': { lat: 31.2614, lng: 35.2149 },
    'לוד': { lat: 31.9514, lng: 34.8881 },
    'רמלה': { lat: 31.9275, lng: 34.8625 },
    'יבנה': { lat: 31.8667, lng: 34.7333 },
    'נס ציונה': { lat: 31.9333, lng: 34.8000 },
    'גדרה': { lat: 31.8167, lng: 34.7667 },
    'קריית מלאכי': { lat: 31.7333, lng: 34.7500 },
  };

  const normalizedCity = city?.trim() || '';
  
  for (const [name, coords] of Object.entries(cities)) {
    if (normalizedCity.includes(name) || name.includes(normalizedCity)) {
      return coords;
    }
  }
  
  // Default: center of Israel
  return { lat: 31.5 + (Math.random() - 0.5) * 0.5, lng: 34.8 + (Math.random() - 0.5) * 0.5 };
}