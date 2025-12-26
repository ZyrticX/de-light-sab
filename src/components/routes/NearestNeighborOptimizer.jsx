import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Navigation, Loader2, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import RouteResultMap from './RouteResultMap';

// Haversine formula to calculate distance between two coordinates (in km)
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Nearest Neighbor algorithm - sorts stops by proximity
const nearestNeighborSort = (originLat, originLon, stops) => {
  if (!stops || stops.length === 0) return [];
  if (stops.length === 1) return [{ ...stops[0], stop_number: 1 }];

  const result = [];
  const unvisited = [...stops];
  let currentLat = originLat;
  let currentLon = originLon;

  while (unvisited.length > 0) {
    let nearestIndex = 0;
    let nearestDistance = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const stop = unvisited[i];
      if (!stop.latitude || !stop.longitude) continue;
      
      const distance = haversineDistance(currentLat, currentLon, stop.latitude, stop.longitude);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = i;
      }
    }

    const nearest = unvisited.splice(nearestIndex, 1)[0];
    result.push({
      ...nearest,
      stop_number: result.length + 1,
      _uid: Math.random().toString(36).substr(2, 9)
    });

    currentLat = nearest.latitude;
    currentLon = nearest.longitude;
  }

  return result;
};

export default function NearestNeighborOptimizer({
  driverId,
  originLocation,
  selectedDate,
  selectedBranches,
  branchBoxQuantities,
  branchProducts = {},
  allBranches,
  ordersMap,
  drivers,
  routeType = 'open',
  vehicleMode = 'truck'
}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const queryClient = useQueryClient();

  const handleOptimize = async () => {
    if (!driverId) { toast.error('יש לבחור נהג'); return; }
    if (!originLocation) { toast.error('יש להזין כתובת התחלה'); return; }
    if (!selectedBranches || selectedBranches.length < 1) { toast.error('יש לבחור לפחות סניף אחד'); return; }

    setIsOptimizing(true);
    const routeTypeLabel = routeType === 'closed' ? 'סגור' : 'פתוח';
    const vehicleLabel = vehicleMode === 'truck' ? 'משאית' : 'רכב';
    toast.info(`מחשב מסלול (${routeTypeLabel}, ${vehicleLabel})...`);

    try {
      // Build branch data with stored coordinates
      const branchData = selectedBranches.map(branchId => {
        const branch = allBranches.find(b => b.id === branchId);
        if (!branch) return null;
        const order = ordersMap[branchId];
        // Use branchProducts if available, otherwise fall back to order items
        const items = branchProducts[branchId]?.length > 0 
          ? branchProducts[branchId] 
          : (order?.items || []);
        return {
          branch_id: branchId,
          customer_name: branch.customer_name,
          branch_name: branch.branch_name,
          address: `${branch.address}, ${branch.city}`,
          city: branch.city,
          boxes_planned: branchBoxQuantities[branchId] || order?.boxes_ordered || 0,
          items: items,
          // Include stored coordinates if available
          latitude: branch.latitude || null,
          longitude: branch.longitude || null,
          hasStoredCoords: !!(branch.latitude && branch.longitude)
        };
      }).filter(Boolean);

      // Separate branches with and without coordinates
      const branchesWithCoords = branchData.filter(b => b.hasStoredCoords);
      const branchesNeedingGeocode = branchData.filter(b => !b.hasStoredCoords);

      console.log(`📍 Branches: ${branchesWithCoords.length} with coords, ${branchesNeedingGeocode.length} need geocoding`);

      // Only geocode branches that need it + origin
      const addressesToGeocode = [
        { id: 'origin', address: originLocation },
        ...branchesNeedingGeocode.map(b => ({ id: b.branch_id, address: b.address, city: b.city }))
      ];

      let geoData = { success: true, results: [] };
      
      if (addressesToGeocode.length > 0) {
        console.log(`📍 Geocoding ${addressesToGeocode.length} addresses...`);
        try {
          const geoResponse = await base44.functions.invoke('geocodeBranches', { branches: addressesToGeocode });
          geoData = geoResponse?.data || geoResponse;
          
          // Check for errors in response
          if (geoData?.error) {
            throw new Error(geoData.details || geoData.error);
          }
          
          if (!geoData?.success) {
            throw new Error(geoData?.error || 'שגיאה בקבלת מיקומים');
          }
        } catch (err) {
          console.error('❌ Geocoding error:', err);
          // Check for CORS or network errors
          if (err.message?.includes('Failed to send') || err.message?.includes('CORS') || err.message?.includes('NetworkError')) {
            throw new Error('שגיאת תקשורת עם השרת. נסה לרענן את הדף.');
          }
          throw err;
        }
      }

      // Get origin coordinates
      const originGeo = geoData.results?.find(r => r.id === 'origin');
      if (!originGeo?.latitude || !originGeo?.longitude) {
        throw new Error('לא ניתן למצוא מיקום נקודת ההתחלה');
      }

      // Merge coordinates with branch data - use stored coords or geocoded
      const stopsWithCoords = branchData.map(branch => {
        // If branch has stored coordinates, use them
        if (branch.hasStoredCoords) {
          return { ...branch };
        }
        // Otherwise, use geocoded coordinates
        const geo = geoData.results?.find(r => r.id === branch.branch_id);
        if (!geo?.latitude || !geo?.longitude) return null;
        return { ...branch, latitude: geo.latitude, longitude: geo.longitude };
      }).filter(Boolean);

      if (stopsWithCoords.length === 0) {
        throw new Error('לא נמצאו מיקומים לסניפים');
      }

      console.log(`✅ Geocoded ${stopsWithCoords.length} branches`);

      // Sort by nearest neighbor algorithm
      const sortedStops = nearestNeighborSort(originGeo.latitude, originGeo.longitude, stopsWithCoords);

      // For closed routes, we need to include return to origin in the route calculation
      // Get driving route from Google
      const routeResult = await getGoogleRoute(originGeo, sortedStops, routeType === 'closed');

      // Update stops with actual driving data
      const stopsWithDrivingData = sortedStops.map((stop, idx) => ({
        ...stop,
        distance_km: routeResult.legDistances?.[idx] || 0,
        duration_minutes: routeResult.legDurations?.[idx] || 0
      }));

      setResult({
        origin: { latitude: originGeo.latitude, longitude: originGeo.longitude, address: originLocation },
        stops: stopsWithDrivingData,
        polyline: routeResult.polyline,
        total_distance_km: routeResult.totalDistance,
        total_duration_minutes: routeResult.totalDuration,
        total_boxes: stopsWithDrivingData.reduce((sum, s) => sum + (s.boxes_planned || 0), 0),
        _uid: Math.random().toString(36).substr(2, 9)
      });

      setOpen(true);
      toast.success(`מסלול נוצר! ${stopsWithDrivingData.length} תחנות, ${routeResult.totalDistance} ק"מ`);

    } catch (error) {
      console.error('❌ Optimization error:', error);
      let errorMsg = error.message || 'שגיאה לא ידועה';
      if (errorMsg.includes('Failed to send') || errorMsg.includes('CORS')) {
        errorMsg = 'שגיאת תקשורת עם השרת. נסה לרענן את הדף.';
      }
      toast.error('שגיאה: ' + errorMsg, { duration: 10000 });
    } finally {
      setIsOptimizing(false);
    }
  };

  // Get route from Google Directions API
  // If isClosedRoute is true, adds origin as the final destination (return to start)
  const getGoogleRoute = async (origin, stops, isClosedRoute = false) => {
    const waypoints = [
      { latitude: origin.latitude, longitude: origin.longitude },
      ...stops.map(s => ({ latitude: s.latitude, longitude: s.longitude }))
    ];
    
    // For closed routes, add origin as the final destination
    if (isClosedRoute) {
      waypoints.push({ latitude: origin.latitude, longitude: origin.longitude });
    }

    // Split into chunks if more than 25 waypoints
    const MAX_WAYPOINTS = 25;
    let combinedPolyline = '';
    let totalDistance = 0;
    let totalDuration = 0;
    const legDistances = [];
    const legDurations = [];

    try {
      if (waypoints.length <= MAX_WAYPOINTS) {
        const response = await base44.functions.invoke('getRoutePolyline', { 
          stops: waypoints,
          vehicle_mode: vehicleMode
        });
        const data = response?.data || response;
        
        // Check for errors
        if (data?.error) {
          console.warn('⚠️ Route polyline error:', data.error);
        } else if (data?.success) {
          combinedPolyline = data.polyline || '';
          totalDistance = data.total_distance_km || 0;
          totalDuration = data.total_duration_minutes || 0;
          
          // Parse leg data if available
          if (data.legs) {
            data.legs.forEach(leg => {
              legDistances.push(leg.distance_km || 0);
              legDurations.push(leg.duration_minutes || 0);
            });
          }
        }
      } else {
        // Process in chunks
        for (let i = 0; i < waypoints.length - 1; i += (MAX_WAYPOINTS - 1)) {
          const chunkEnd = Math.min(i + MAX_WAYPOINTS, waypoints.length);
          const chunk = waypoints.slice(i, chunkEnd);
          
          if (chunk.length < 2) break;

          const response = await base44.functions.invoke('getRoutePolyline', { 
            stops: chunk,
            vehicle_mode: vehicleMode
          });
          const data = response?.data || response;
          
          if (data?.error) {
            console.warn('⚠️ Route polyline chunk error:', data.error);
          } else if (data?.polyline) {
            combinedPolyline += data.polyline;
            totalDistance += data.total_distance_km || 0;
            totalDuration += data.total_duration_minutes || 0;
          }
        }
      }
    } catch (err) {
      console.warn('⚠️ Error fetching route polyline:', err);
      // Continue without polyline - not critical
    }

    return {
      polyline: combinedPolyline,
      totalDistance: Math.round(totalDistance * 10) / 10,
      totalDuration: Math.round(totalDuration),
      legDistances,
      legDurations
    };
  };

  const handleStopsReorder = async (newStops) => {
    if (!result) return;
    
    // Validate and ensure all stops have coordinates
    const validatedStops = newStops.map((s, i) => {
      const lat = typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude);
      const lng = typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude);
      
      if (!lat || !lng || isNaN(lat) || isNaN(lng)) {
        console.warn(`⚠️ Stop ${i + 1} missing coordinates:`, s.customer_name, s.branch_name);
      }
      
      return { 
        ...s, 
        stop_number: i + 1,
        latitude: lat || s.latitude,
        longitude: lng || s.longitude
      };
    });
    
    const stopsWithCoords = validatedStops.filter(s => s.latitude && s.longitude);
    console.log(`📍 Reorder: ${validatedStops.length} stops, ${stopsWithCoords.length} with valid coords`);
    
    setResult(prev => ({
      ...prev,
      stops: validatedStops,
      polyline: null
    }));
  };

  const recalculateRoute = async () => {
    if (!result?.stops || result.stops.length < 1) {
      toast.error('אין תחנות לחישוב');
      return;
    }

    // Validate stops have coordinates
    const stopsWithCoords = result.stops.filter(s => {
      const hasCoords = s.latitude && s.longitude && 
                        typeof s.latitude === 'number' && 
                        typeof s.longitude === 'number';
      if (!hasCoords) {
        console.warn('⚠️ Stop missing coords:', s.customer_name, s.branch_name, 'lat:', s.latitude, 'lng:', s.longitude);
      }
      return hasCoords;
    });
    
    console.log(`📍 Recalculate: ${result.stops.length} total stops, ${stopsWithCoords.length} with valid coords`);
    console.log('📍 Origin:', result.origin);
    console.log('📍 First 3 stops:', result.stops.slice(0, 3).map(s => ({ 
      name: s.customer_name, 
      lat: s.latitude, 
      lng: s.longitude 
    })));

    if (stopsWithCoords.length < 1) {
      toast.error('אין תחנות עם קואורדינטות תקינות');
      return;
    }

    setIsRecalculating(true);
    try {
      const routeResult = await getGoogleRoute(result.origin, stopsWithCoords, routeType === 'closed');
      
      console.log('📍 Route result:', routeResult.totalDistance, 'km,', routeResult.totalDuration, 'min');
      
      setResult(prev => ({
        ...prev,
        polyline: routeResult.polyline,
        total_distance_km: routeResult.totalDistance,
        total_duration_minutes: routeResult.totalDuration,
        _uid: Math.random().toString(36).substr(2, 9)
      }));
      
      toast.success(`המסלול חושב מחדש: ${routeResult.totalDistance} ק"מ`);
    } catch (error) {
      console.error('Recalculate error:', error);
      toast.error('שגיאה: ' + error.message);
    } finally {
      setIsRecalculating(false);
    }
  };

  const saveRoute = async () => {
    if (!result?.stops) return;

    try {
      const driver = drivers?.find(d => d.id === driverId);
      const routeTypeLabel = routeType === 'closed' ? 'סגור' : 'פתוח';
      const vehicleLabel = vehicleMode === 'truck' ? 'משאית' : 'רכב';
      
      // Create the Route entity
      const newRoute = await base44.entities.Route.create({
        route_name: `מסלול (${routeTypeLabel}, ${vehicleLabel}) ${selectedDate} - ${driver?.name || 'נהג'}`,
        driver_id: driverId,
        driver_name: driver?.name || '',
        route_date: selectedDate,
        status: 'מתוכנן',
        stops: result.stops.map(stop => ({
          ...stop,
          items: stop.items || [] // Include items array for product breakdown
        })),
        total_distance: result.total_distance_km,
        estimated_duration: result.total_duration_minutes,
        boxes_loaded: result.total_boxes,
        loading_point: originLocation // Use loading_point for consistency with RouteMap.jsx
      });

      // Create RouteMapData entity for map display (polyline and stops with coordinates)
      const mapStops = result.stops
        .filter(s => s.latitude && s.longitude)
        .map((s, index) => ({
          stop_number: s.stop_number || index + 1,
          latitude: s.latitude,
          longitude: s.longitude,
          address: s.address,
          customer_name: s.customer_name,
          branch_name: s.branch_name,
          boxes_planned: s.boxes_planned || 0,
          distance_km: s.distance_km || 0,
          duration_minutes: s.duration_minutes || 0
        }));

      await base44.entities.RouteMapData.create({
        route_id: newRoute.id,
        route_name: newRoute.route_name,
        driver_name: driver?.name || '',
        route_date: selectedDate,
        overview_polyline: result.polyline || '',
        stops: mapStops,
        center_lat: result.origin.latitude,
        center_lng: result.origin.longitude,
        zoom_level: 10,
        total_distance: result.total_distance_km,
        total_duration: result.total_duration_minutes,
        loading_point_lat: result.origin.latitude,
        loading_point_lng: result.origin.longitude,
        loading_point_name: originLocation,
        status: 'completed'
      });

      queryClient.invalidateQueries({ queryKey: ['routes'] });
      queryClient.invalidateQueries({ queryKey: ['routes-for-occupied'] });
      queryClient.invalidateQueries({ queryKey: ['routeMapData'] });
      
      setResult(null);
      setOpen(false);
      toast.success('המסלול נשמר!');
    } catch (error) {
      console.error('Save error:', error);
      toast.error('שגיאה בשמירה: ' + error.message);
    }
  };

  return (
    <>
      <Button
        onClick={handleOptimize}
        disabled={isOptimizing}
        className="w-full bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white font-bold shadow-md"
      >
        {isOptimizing ? (
          <><Loader2 className="w-5 h-5 ml-2 animate-spin" />מחשב מסלול...</>
        ) : (
          <><Navigation className="w-5 h-5 ml-2" />חישוב מסלול חכם</>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Navigation className="w-5 h-5 text-blue-600" />
              תוצאות מסלול - {result?.stops?.length || 0} תחנות
            </DialogTitle>
          </DialogHeader>

          {result && (
            <div className="space-y-4 overflow-y-auto" style={{ maxHeight: 'calc(95vh - 120px)' }}>
              {/* Stats */}
              <div className="grid grid-cols-4 gap-2">
                <Card className="bg-blue-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-blue-600">תחנות</p>
                    <p className="text-xl font-bold text-blue-700">{result.stops?.length || 0}</p>
                  </CardContent>
                </Card>
                <Card className="bg-green-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-green-600">קרטונים</p>
                    <p className="text-xl font-bold text-green-700">{result.total_boxes || 0}</p>
                  </CardContent>
                </Card>
                <Card className="bg-purple-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-purple-600">מרחק נסיעה</p>
                    <p className="text-xl font-bold text-purple-700">{result.total_distance_km} ק״מ</p>
                  </CardContent>
                </Card>
                <Card className="bg-orange-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-orange-600">זמן נסיעה</p>
                    <p className="text-xl font-bold text-orange-700">{result.total_duration_minutes} דק׳</p>
                  </CardContent>
                </Card>
              </div>

              {/* Actions */}
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={recalculateRoute} 
                  disabled={isRecalculating}
                  className="flex-1"
                >
                  {isRecalculating ? <Loader2 className="w-4 h-4 animate-spin ml-2" /> : <RefreshCw className="w-4 h-4 ml-2" />}
                  חשב מחדש
                </Button>
                <Button size="sm" className="flex-1 bg-green-600 hover:bg-green-700" onClick={saveRoute}>
                  <Save className="w-4 h-4 ml-2" />
                  שמור מסלול
                </Button>
              </div>

              {/* Map */}
              <RouteResultMap 
                origin={result.origin}
                stops={result.stops}
                polyline={result.polyline}
                onStopsReorder={handleStopsReorder}
                isEditMode={true}
                showInstructions={true}
              />

              {/* Stops List */}
              <div className="border rounded-lg max-h-[250px] overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-100 sticky top-0">
                    <tr>
                      <th className="p-2 text-center">#</th>
                      <th className="p-2 text-right">לקוח / סניף</th>
                      <th className="p-2 text-right">כתובת</th>
                      <th className="p-2 text-center">קרטונים</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.stops.map((stop, idx) => (
                      <tr key={stop._uid || idx} className="border-t hover:bg-slate-50">
                        <td className="p-2 text-center font-bold text-blue-600">{idx + 1}</td>
                        <td className="p-2">
                          <div className="font-medium">{stop.customer_name}</div>
                          <div className="text-xs text-gray-500">{stop.branch_name}</div>
                        </td>
                        <td className="p-2 text-gray-600">{stop.address}</td>
                        <td className="p-2 text-center">{stop.boxes_planned || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
