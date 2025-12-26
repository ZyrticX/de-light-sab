import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Brain, Loader2, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import VisualRouteSummary from './VisualRouteSummary';

export default function SmartVRPButton({
  driverId,
  originLocation,
  selectedDate,
  selectedBranches,
  branchBoxQuantities,
  branchProducts = {},
  routeType = 'open',
  vehicleMode = 'truck'
}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const queryClient = useQueryClient();

  const optimizeMutation = useMutation({
    mutationFn: async ({ driver_id, origin_location, selected_date, selected_branches_with_boxes, route_type, vehicle_mode }) => {
      console.log("🚀 Mutation started with:", { driver_id, origin_location, selected_date, branches_count: selected_branches_with_boxes.length, route_type, vehicle_mode });
      
      try {
        const response = await base44.functions.invoke('smartRouteOptimizer', {
          driver_id,
          origin_location,
          selected_date,
          selected_branches_with_boxes,
          route_type,
          vehicle_mode
        });
        console.log("✅ Response received:", response);
        
        // Handle both response.data and direct response
        const data = response?.data || response;
        
        // Check for error in response
        if (data?.error) {
          throw new Error(data.details || data.error);
        }
        
        return data;
      } catch (err) {
        console.error("❌ Function invoke error:", err);
        console.error("❌ Error context:", err.context);
        
        // Try to extract error details from response
        let errorMsg = err.message || 'שגיאה לא ידועה';
        
        // If it's a FunctionsHttpError, try to get more details
        if (err.context) {
          try {
            const errorBody = await err.context.json();
            console.error("❌ Error body:", errorBody);
            errorMsg = errorBody?.details || errorBody?.error || errorMsg;
          } catch (e) {
            console.error("Could not parse error body:", e);
          }
        }
        
        // Check for CORS or network errors
        if (err.message?.includes('Failed to send') || err.message?.includes('CORS') || err.message?.includes('NetworkError')) {
          throw new Error('שגיאת תקשורת עם השרת. נסה לרענן את הדף.');
        }
        
        throw new Error(errorMsg);
      }
    },
    onSuccess: (data) => {
      console.log("✅ onSuccess called with data:", data);
      if (data?.success) {
        setResult({
          ...data.summary,
          stops: (data.route?.stops || []).map(s => ({ ...s, _uid: Math.random().toString(36).substr(2, 9) })),
          _uid: Math.random().toString(36).substr(2, 9)
        });
        setOpen(true);
        toast.success('המסלול החכם נוצר בהצלחה!');
      } else {
        const errorMsg = data?.details || data?.error || 'שגיאה באופטימיזציה';
        console.error('❌ Smart VRP Error Response:', data);
        toast.error('שגיאה: ' + errorMsg, { duration: 10000 });
      }
    },
    onError: (error) => {
      console.error("❌ onError called:", error);
      let errorMessage = 'שגיאה לא ידועה';
      
      if (error.response?.data?.details) {
        errorMessage = error.response.data.details;
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      console.error('❌ Smart VRP Error Details:', { 
        message: errorMessage, 
        response: error.response?.data,
        status: error.response?.status 
      });
      
      toast.error('שגיאה: ' + errorMessage, { duration: 10000 });
    }
  });

  const handleOptimize = () => {
    console.log("🎯 handleOptimize called");
    console.log("Props received:", { driverId, originLocation, selectedBranches, branchBoxQuantities, routeType, vehicleMode });
    
    // Validate inputs
    if (!driverId) {
      toast.error('יש לבחור נהג');
      return;
    }
    if (!originLocation) {
      toast.error('יש להזין כתובת התחלה');
      return;
    }
    if (!selectedBranches || selectedBranches.length < 2) {
      toast.error('יש לבחור לפחות 2 סניפים');
      return;
    }

    const selectedBranchesWithBoxes = selectedBranches.map(branchId => ({
      branch_id: branchId,
      boxes_planned: (branchBoxQuantities && branchBoxQuantities[branchId]) || 0,
      items: branchProducts[branchId] || []
    }));

    const payload = {
      driver_id: driverId,
      origin_location: originLocation,
      selected_date: selectedDate,
      selected_branches_with_boxes: selectedBranchesWithBoxes,
      route_type: routeType,
      vehicle_mode: vehicleMode
    };

    console.log("🚀 Calling optimizeMutation.mutate with payload:", payload);
    const routeTypeLabel = routeType === 'closed' ? 'סגור' : 'פתוח';
    const vehicleLabel = vehicleMode === 'truck' ? 'משאית' : 'רכב';
    toast.info(`מתחיל אופטימיזציה (${routeTypeLabel}, ${vehicleLabel})...`);
    
    try {
      optimizeMutation.mutate(payload);
      console.log("✅ Mutation triggered successfully");
    } catch (err) {
      console.error("❌ Error triggering mutation:", err);
      toast.error('שגיאה בהפעלת האופטימיזציה');
    }
  };

  const handleStopOrderChange = (index, newOrder) => {
    if (!result || !result.stops) return;
    
    const parsedOrder = parseInt(newOrder);
    if (isNaN(parsedOrder)) return;

    const newStops = [...result.stops];
    const stopToMove = newStops[index];
    
    newStops.splice(index, 1);
    const targetIndex = Math.min(Math.max(0, parsedOrder - 1), newStops.length);
    newStops.splice(targetIndex, 0, stopToMove);
    
    // Ensure coordinates are preserved as numbers
    const updatedStops = newStops.map((stop, idx) => ({
      ...stop,
      stop_number: idx + 1,
      latitude: typeof stop.latitude === 'number' ? stop.latitude : parseFloat(stop.latitude) || null,
      longitude: typeof stop.longitude === 'number' ? stop.longitude : parseFloat(stop.longitude) || null,
      _uid: stop._uid || Math.random().toString(36).substr(2, 9)
    }));

    console.log('📍 Order change: stops with coords:', updatedStops.filter(s => s.latitude && s.longitude).length);

    setResult({
      ...result,
      stops: updatedStops,
      polyline: null 
    });
  };

  const recalculateRoute = async () => {
    if (!result || !result.stops || result.stops.length < 2) {
      toast.error('אין מספיק תחנות לחישוב מסלול');
      return;
    }
    
    // Validate stops have valid coordinates
    const validStops = result.stops.filter(s => {
      const lat = typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude);
      const lng = typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude);
      const isValid = lat && lng && !isNaN(lat) && !isNaN(lng);
      if (!isValid) {
        console.warn('⚠️ Stop missing coords:', s.customer_name, s.branch_name);
      }
      return isValid;
    });
    
    if (validStops.length < 2) {
      toast.error('אין מספיק תחנות עם קואורדינטות תקינות');
      return;
    }
    
    setIsRecalculating(true);
    console.log(`🔄 Recalculating route: ${result.stops.length} total, ${validStops.length} with valid coords`);
    
    try {
      const stopsData = validStops.map(s => ({ 
        latitude: typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude), 
        longitude: typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude)
      }));
      
      console.log('📍 Sending stops to getRoutePolyline:', stopsData);
      
      // Google Directions API allows max 25 waypoints per request
      const MAX_WAYPOINTS = 23;
      let combinedPolyline = '';
      let totalDistanceKm = 0;
      let totalDurationMinutes = 0;

      if (stopsData.length <= 25) {
        // Single request
        const response = await base44.functions.invoke('getRoutePolyline', {
          stops: stopsData,
          vehicle_mode: vehicleMode
        });
        const responseData = response?.data || response;
        
        if (responseData?.error) {
          throw new Error(responseData.details || responseData.error);
        }
        
        if (responseData && responseData.success) {
          combinedPolyline = responseData.polyline || '';
          totalDistanceKm = responseData.total_distance_km || 0;
          totalDurationMinutes = responseData.total_duration_minutes || 0;
        }
      } else {
        // Split into chunks for routes with more than 25 stops
        console.log(`📦 Splitting ${stopsData.length} stops into chunks`);
        
        for (let i = 0; i < stopsData.length - 1; i += MAX_WAYPOINTS) {
          const chunkEnd = Math.min(i + MAX_WAYPOINTS + 1, stopsData.length);
          const chunk = stopsData.slice(i, chunkEnd);
          
          if (chunk.length < 2) break;

          const response = await base44.functions.invoke('getRoutePolyline', {
            stops: chunk,
            vehicle_mode: vehicleMode
          });
          const responseData = response?.data || response;
          
          if (responseData?.error) {
            throw new Error(responseData.details || responseData.error);
          }
          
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
      toast.success('המסלול חושב מחדש בהצלחה');
    } catch (error) {
      console.error('❌ Recalculate error:', error);
      let errorMsg = error.message || 'שגיאה לא ידועה';
      if (errorMsg.includes('Failed to send') || errorMsg.includes('CORS')) {
        errorMsg = 'שגיאת תקשורת עם השרת. נסה לרענן את הדף.';
      }
      toast.error('שגיאה: ' + errorMsg, { duration: 8000 });
    } finally {
      setIsRecalculating(false);
    }
  };

  return (
    <>
      <Button
        onClick={handleOptimize}
        disabled={optimizeMutation.isPending}
        className="w-full bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700 text-white font-bold shadow-md"
      >
        {optimizeMutation.isPending ? (
          <>
            <Loader2 className="w-5 h-5 ml-2 animate-spin" />
            מחשב מסלול...
          </>
        ) : (
          <>
            <Brain className="w-5 h-5 ml-2" />
            אופטימיזציה חכמה (Smart VRP)
          </>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-green-600" />
              תוצאות אופטימיזציה חכמה (Smart VRP)
            </DialogTitle>
          </DialogHeader>

          {result && (
            <div className="space-y-4 h-[80vh] flex flex-col">
              <div className="grid grid-cols-3 gap-2">
                <Card className="bg-slate-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-gray-500">מרחק</p>
                    <p className="text-lg font-bold text-slate-700">{result.total_distance_km} ק״מ</p>
                  </CardContent>
                </Card>
                <Card className="bg-slate-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-gray-500">זמן</p>
                    <p className="text-lg font-bold text-slate-700">{result.total_duration_minutes} דק׳</p>
                  </CardContent>
                </Card>
                <Card className="bg-slate-50">
                  <CardContent className="p-3 text-center">
                    <p className="text-xs text-gray-500">תחנות</p>
                    <p className="text-lg font-bold text-slate-700">{result.stops?.length || 0}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="flex gap-2 mb-2">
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
                  onClick={() => {
                    // Invalidate routes query to refresh the list
                    queryClient.invalidateQueries({ queryKey: ['routes'] });
                    queryClient.invalidateQueries({ queryKey: ['routes-for-occupied'] });
                    setResult(null);
                    setOpen(false);
                    toast.success('המסלול נשמר ורשימת המסלולים עודכנה');
                  }}
                >
                  <Save className="w-4 h-4 ml-2" />
                  שמור וסגור
                </Button>
              </div>

              <div className="flex-1 overflow-hidden border rounded-xl bg-white">
                <VisualRouteSummary stops={result.stops} />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}