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
  branchProducts
}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const queryClient = useQueryClient();

  const optimizeMutation = useMutation({
    mutationFn: async ({ driver_id, origin_location, selected_date, selected_branches_with_boxes }) => {
      console.log("🚀 Mutation started with:", { driver_id, origin_location, selected_date, branches_count: selected_branches_with_boxes.length });
      const response = await base44.functions.invoke('smartRouteOptimizer', {
        driver_id,
        origin_location,
        selected_date,
        selected_branches_with_boxes
      });
      console.log("✅ Response received:", response);
      return response.data;
    },
    onSuccess: (data) => {
      console.log("✅ onSuccess called with data:", data);
      if (data.success) {
        setResult({
          ...data.summary,
          stops: (data.route?.stops || []).map(s => ({ ...s, _uid: Math.random().toString(36).substr(2, 9) })),
          _uid: Math.random().toString(36).substr(2, 9)
        });
        setOpen(true);
        toast.success('המסלול החכם נוצר בהצלחה!');
      } else {
        const errorMsg = data.details || data.error || 'שגיאה באופטימיזציה';
        console.error('❌ Smart VRP Error Response:', data);
        toast.error('שגיאה: ' + errorMsg, { duration: 10000 });
      }
    },
    onError: (error) => {
      console.error("❌ onError called:", error);
      const errorDetails = error.response?.data?.details || error.response?.data?.error || error.message;
      console.error('❌ Smart VRP Error:', error.response?.data || error);
      toast.error('שגיאה: ' + errorDetails, { duration: 10000 });
    }
  });

  const handleOptimize = () => {
    console.log("🎯 handleOptimize called");
    console.log("Props received:", { driverId, originLocation, selectedBranches, branchBoxQuantities });
    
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

    const selectedBranchesWithBoxes = selectedBranches.map(branchId => {
      const items = branchProducts?.[branchId] || [];
      const totalBoxes = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
      return {
        branch_id: branchId,
        boxes_planned: totalBoxes,
        items: items
      };
    });

    const payload = {
      driver_id: driverId,
      origin_location: originLocation,
      selected_date: selectedDate,
      selected_branches_with_boxes: selectedBranchesWithBoxes
    };

    console.log("🚀 Calling optimizeMutation.mutate with payload:", payload);
    toast.info('מתחיל אופטימיזציה...');
    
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
    
    const updatedStops = newStops.map((stop, idx) => ({
      ...stop,
      stop_number: idx + 1,
      _uid: stop._uid || Math.random().toString(36).substr(2, 9)
    }));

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
    
    setIsRecalculating(true);
    console.log('🔄 Recalculating route with stops:', result.stops.length);
    
    try {
      const stopsData = result.stops.map(s => ({ 
        latitude: s.latitude, 
        longitude: s.longitude 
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
          stops: stopsData
        });
        const responseData = response?.data || response;
        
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
      toast.success('המסלול חושב מחדש בהצלחה');
    } catch (error) {
      console.error('❌ Recalculate error:', error);
      toast.error('שגיאה בתקשורת: ' + (error.message || 'Unknown error'));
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