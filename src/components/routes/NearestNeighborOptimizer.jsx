import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Navigation, Loader2, RefreshCw, Save, MapPin } from 'lucide-react';
import { toast } from 'sonner';
import VisualRouteSummary from './VisualRouteSummary';
import EditableRouteMap from './EditableRouteMap';

// Haversine formula to calculate distance between two coordinates
const haversineDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

// Nearest Neighbor algorithm
const nearestNeighborOptimize = (origin, stops) => {
  if (!stops || stops.length === 0) return [];
  if (stops.length === 1) return [{ ...stops[0], stop_number: 1 }];

  const result = [];
  const unvisited = [...stops];
  let currentLat = origin.latitude;
  let currentLon = origin.longitude;

  while (unvisited.length > 0) {
    let nearestIndex = 0;
    let nearestDistance = Infinity;

    for (let i = 0; i < unvisited.length; i++) {
      const stop = unvisited[i];
      if (!stop.latitude || !stop.longitude) continue;
      
      const distance = haversineDistance(
        currentLat, currentLon,
        stop.latitude, stop.longitude
      );

      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearestIndex = i;
      }
    }

    const nearest = unvisited.splice(nearestIndex, 1)[0];
    result.push({
      ...nearest,
      stop_number: result.length + 1,
      distance_km: nearestDistance.toFixed(1),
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
  branchProducts,
  allBranches,
  ordersMap,
  drivers
}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const queryClient = useQueryClient();

  const handleOptimize = async () => {
    // Validate inputs
    if (!driverId) {
      toast.error('יש לבחור נהג');
      return;
    }
    if (!originLocation) {
      toast.error('יש להזין כתובת התחלה');
      return;
    }
    if (!selectedBranches || selectedBranches.length < 1) {
      toast.error('יש לבחור לפחות סניף אחד');
      return;
    }

    setIsOptimizing(true);
    toast.info('מחשב מסלול אופטימלי...');

    try {
      // Get selected branch data
      const selectedBranchData = selectedBranches.map(branchId => {
        const branch = allBranches.find(b => b.id === branchId);
        if (!branch) return null;
        
        // Get items from branchProducts or fallback to ordersMap
        const items = branchProducts[branchId] || ordersMap[branchId]?.items || [];
        const boxes = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
        
        return {
          branch_id: branchId,
          customer_name: branch.customer_name,
          branch_name: branch.branch_name,
          address: `${branch.address}, ${branch.city}`,
          city: branch.city,
          boxes_planned: boxes,
          items: items
        };
      }).filter(Boolean);

      // Geocode branches
      const geocodeResponse = await base44.functions.invoke('geocodeBranches', {
        branches: selectedBranchData.map(b => ({
          id: b.branch_id,
          address: b.address
        }))
      });

      const geocodeData = geocodeResponse?.data || geocodeResponse;
      
      if (!geocodeData?.success) {
        throw new Error(geocodeData?.error || 'שגיאה בגאוקודינג');
      }

      // Merge geocode results with branch data
      const stopsWithCoords = selectedBranchData.map(branch => {
        const geo = geocodeData.results?.find(r => r.id === branch.branch_id);
        return {
          ...branch,
          latitude: geo?.latitude,
          longitude: geo?.longitude
        };
      }).filter(s => s.latitude && s.longitude);

      if (stopsWithCoords.length === 0) {
        throw new Error('לא נמצאו קואורדינטות לסניפים');
      }

      // Geocode origin location
      const originGeoResponse = await base44.functions.invoke('geocodeBranches', {
        branches: [{ id: 'origin', address: originLocation }]
      });

      const originGeoData = originGeoResponse?.data || originGeoResponse;
      const originCoords = originGeoData?.results?.[0];

      if (!originCoords?.latitude || !originCoords?.longitude) {
        throw new Error('לא ניתן למצוא קואורדינטות לנקודת ההתחלה');
      }

      // Apply Nearest Neighbor algorithm
      const optimizedStops = nearestNeighborOptimize(
        { latitude: originCoords.latitude, longitude: originCoords.longitude },
        stopsWithCoords
      );

      // Google Directions API allows max 25 waypoints per request
      // Split into chunks if needed and combine polylines
      const MAX_WAYPOINTS = 23; // Leave room for origin/destination in each chunk
      const allStopsWithOrigin = [
        { latitude: originCoords.latitude, longitude: originCoords.longitude },
        ...optimizedStops.map(s => ({ latitude: s.latitude, longitude: s.longitude }))
      ];

      let combinedPolyline = '';
      let totalDistanceKm = 0;
      let totalDurationMinutes = 0;

      if (allStopsWithOrigin.length <= 25) {
        // Single request - under the limit
        const polylineResponse = await base44.functions.invoke('getRoutePolyline', {
          stops: allStopsWithOrigin
        });
        const polylineData = polylineResponse?.data || polylineResponse;
        combinedPolyline = polylineData?.polyline || '';
        totalDistanceKm = polylineData?.total_distance_km || 0;
        totalDurationMinutes = polylineData?.total_duration_minutes || 0;
      } else {
        // Split into chunks for routes with more than 25 stops
        toast.info(`מעבד ${allStopsWithOrigin.length} תחנות בחלקים...`);
        
        for (let i = 0; i < allStopsWithOrigin.length - 1; i += MAX_WAYPOINTS) {
          const chunkEnd = Math.min(i + MAX_WAYPOINTS + 1, allStopsWithOrigin.length);
          const chunk = allStopsWithOrigin.slice(i, chunkEnd);
          
          if (chunk.length < 2) break;

          const polylineResponse = await base44.functions.invoke('getRoutePolyline', {
            stops: chunk
          });
          const polylineData = polylineResponse?.data || polylineResponse;
          
          if (polylineData?.polyline) {
            combinedPolyline += polylineData.polyline;
          }
          totalDistanceKm += polylineData?.total_distance_km || 0;
          totalDurationMinutes += polylineData?.total_duration_minutes || 0;
        }
      }

      // Calculate totals
      const totalBoxes = optimizedStops.reduce((sum, s) => sum + (s.boxes_planned || 0), 0);
      
      setResult({
        stops: optimizedStops,
        total_distance_km: Math.round(totalDistanceKm * 10) / 10,
        total_duration_minutes: Math.round(totalDurationMinutes),
        total_boxes: totalBoxes,
        polyline: combinedPolyline,
        origin: originCoords,
        _uid: Math.random().toString(36).substr(2, 9)
      });

      setOpen(true);
      toast.success(`מסלול אופטימלי נוצר! ${optimizedStops.length} תחנות`);

    } catch (error) {
      console.error('Optimization error:', error);
      toast.error('שגיאה: ' + (error.message || 'נסה שוב'));
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleStopsReorder = (newStops) => {
    setResult(prev => ({
      ...prev,
      stops: newStops.map((s, i) => ({ ...s, stop_number: i + 1 })),
      polyline: null // Clear polyline to trigger recalculation
    }));
  };

  const recalculateRoute = async () => {
    if (!result || !result.stops || result.stops.length < 1) {
      toast.error('אין תחנות לחישוב');
      return;
    }

    setIsRecalculating(true);
    try {
      const stopsForPolyline = result.origin 
        ? [{ latitude: result.origin.latitude, longitude: result.origin.longitude }, ...result.stops.map(s => ({ latitude: s.latitude, longitude: s.longitude }))]
        : result.stops.map(s => ({ latitude: s.latitude, longitude: s.longitude }));

      const MAX_WAYPOINTS = 23;
      let combinedPolyline = '';
      let totalDistanceKm = 0;
      let totalDurationMinutes = 0;

      if (stopsForPolyline.length <= 25) {
        // Single request
        const response = await base44.functions.invoke('getRoutePolyline', {
          stops: stopsForPolyline
        });
        const responseData = response?.data || response;
        combinedPolyline = responseData?.polyline || '';
        totalDistanceKm = responseData?.total_distance_km || 0;
        totalDurationMinutes = responseData?.total_duration_minutes || 0;
      } else {
        // Split into chunks for routes with more than 25 stops
        for (let i = 0; i < stopsForPolyline.length - 1; i += MAX_WAYPOINTS) {
          const chunkEnd = Math.min(i + MAX_WAYPOINTS + 1, stopsForPolyline.length);
          const chunk = stopsForPolyline.slice(i, chunkEnd);
          
          if (chunk.length < 2) break;

          const response = await base44.functions.invoke('getRoutePolyline', {
            stops: chunk
          });
          const responseData = response?.data || response;
          
          if (responseData?.polyline) {
            combinedPolyline += responseData.polyline;
          }
          totalDistanceKm += responseData?.total_distance_km || 0;
          totalDurationMinutes += responseData?.total_duration_minutes || 0;
        }
      }

      setResult(prev => ({
        ...prev,
        polyline: combinedPolyline,
        total_distance_km: Math.round(totalDistanceKm * 10) / 10,
        total_duration_minutes: Math.round(totalDurationMinutes),
        _uid: Math.random().toString(36).substr(2, 9)
      }));
      toast.success('המסלול חושב מחדש');
    } catch (error) {
      console.error('Recalculate error:', error);
      toast.error('שגיאה: ' + error.message);
    } finally {
      setIsRecalculating(false);
    }
  };

  const saveRoute = async () => {
    if (!result || !result.stops) return;

    try {
      const driver = drivers?.find(d => d.id === driverId);
      
      const routeData = {
        route_name: `מסלול ${selectedDate} - ${driver?.name || 'נהג'}`,
        driver_id: driverId,
        driver_name: driver?.name || '',
        route_date: selectedDate,
        status: 'מתוכנן',
        stops: result.stops,
        total_distance: result.total_distance_km,
        estimated_duration: result.total_duration_minutes,
        boxes_loaded: result.total_boxes,
        optimization_score: 85,
        start_location: originLocation
      };

      await base44.entities.Route.create(routeData);

      queryClient.invalidateQueries({ queryKey: ['routes'] });
      queryClient.invalidateQueries({ queryKey: ['routes-for-occupied'] });
      
      setResult(null);
      setOpen(false);
      toast.success('המסלול נשמר בהצלחה!');
    } catch (error) {
      console.error('Save error:', error);
      toast.error('שגיאה בשמירת המסלול: ' + error.message);
    }
  };

  return (
    <>
      <Button
        onClick={handleOptimize}
        disabled={isOptimizing}
        className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold shadow-md"
      >
        {isOptimizing ? (
          <>
            <Loader2 className="w-5 h-5 ml-2 animate-spin" />
            מחשב מסלול...
          </>
        ) : (
          <>
            <Navigation className="w-5 h-5 ml-2" />
            אופטימיזציה לפי קרבה (Nearest)
          </>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-6xl max-h-[95vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Navigation className="w-5 h-5 text-blue-600" />
              מסלול אופטימלי - לפי קרבה גיאוגרפית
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
                    <p className="text-xs text-purple-600">מרחק</p>
                    <p className="text-xl font-bold text-purple-700">{result.total_distance_km} ק״מ</p>
                  </CardContent>
                </Card>
                <Card className="bg-orange-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-orange-600">זמן משוער</p>
                    <p className="text-xl font-bold text-orange-700">{result.total_duration_minutes} דק׳</p>
                  </CardContent>
                </Card>
              </div>

              {/* Action buttons */}
              <div className="flex gap-2">
                <Button 
                  size="sm" 
                  variant="outline" 
                  onClick={recalculateRoute} 
                  disabled={isRecalculating}
                  className="flex-1"
                >
                  {isRecalculating ? <Loader2 className="w-4 h-4 animate-spin ml-2" /> : <RefreshCw className="w-4 h-4 ml-2" />}
                  חשב מסלול מחדש
                </Button>
                <Button 
                  size="sm" 
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  onClick={saveRoute}
                >
                  <Save className="w-4 h-4 ml-2" />
                  שמור מסלול
                </Button>
              </div>

              {/* Map */}
              <div className="border rounded-lg overflow-hidden">
                <EditableRouteMap 
                  stops={result.stops}
                  onReorder={handleStopsReorder}
                  autoRefresh={true}
                />
              </div>

              {/* Route Summary Table */}
              <div className="border rounded-lg overflow-hidden max-h-[300px] overflow-y-auto">
                <VisualRouteSummary stops={result.stops} />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

