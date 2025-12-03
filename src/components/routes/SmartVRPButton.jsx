import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Brain, Loader2, MapPin, RefreshCw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Helper: Decode Google polyline
function decodePolyline(encoded) {
  if (!encoded) return [];
  try {
    const poly = [];
    let index = 0, len = encoded.length;
    let lat = 0, lng = 0;

    while (index < len) {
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

      poly.push([lat / 1e5, lng / 1e5]);
    }
    return poly;
  } catch (e) {
    console.error('Failed to decode polyline:', e);
    return [];
  }
}

export default function SmartVRPButton({
  driverId,
  originLocation,
  destinationLocation,
  selectedDate,
  selectedBranches,
  branchBoxQuantities
}) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState(null);
  const [isRecalculating, setIsRecalculating] = useState(false);

  const optimizeMutation = useMutation({
    mutationFn: async ({ driver_id, origin_location, selected_date, selected_branches_with_boxes }) => {
      const response = await base44.functions.invoke('smartRouteOptimizer', {
        driver_id,
        origin_location,
        selected_date,
        selected_branches_with_boxes
      });
      return response.data;
    },
    onSuccess: (data) => {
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
        console.error('Smart VRP Error Response:', data);
        toast.error('שגיאה: ' + errorMsg, { duration: 10000 });
      }
    },
    onError: (error) => {
      const errorDetails = error.response?.data?.details || error.response?.data?.error || error.message;
      console.error('Smart VRP Error:', error.response?.data || error);
      toast.error('שגיאה: ' + errorDetails, { duration: 10000 });
    }
  });

  const handleOptimize = () => {
    console.log('Handling optimization...');
    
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

    const selected_branches_with_boxes = selectedBranches.map(branchId => ({
      branch_id: branchId,
      boxes_planned: (branchBoxQuantities && branchBoxQuantities[branchId]) || 0
    }));

    const payload = {
      driver_id: driverId,
      origin_location: originLocation,
      destination_location: destinationLocation,
      selected_date: selectedDate,
      selected_branches_with_boxes
    };

    console.log('Sending optimization request:', payload);

    const toastId = toast.loading('מתחיל אופטימיזציה...');

    optimizeMutation.mutate(payload, {
      onSettled: () => toast.dismiss(toastId)
    });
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
    if (!result || !result.stops) return;
    setIsRecalculating(true);
    try {
      const response = await base44.functions.invoke('getRoutePolyline', {
        stops: result.stops.map(s => ({ latitude: s.latitude, longitude: s.longitude }))
      });

      if (response.data && response.data.success) {
        setResult(prev => ({
          ...prev,
          polyline: response.data.polyline,
          total_distance_km: response.data.total_distance_km,
          total_duration_minutes: response.data.total_duration_minutes
        }));
        toast.success('המסלול חושב מחדש בהצלחה');
      } else {
        toast.error('שגיאה בחישוב המסלול מחדש');
      }
    } catch (error) {
      console.error(error);
      toast.error('שגיאה בתקשורת');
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
            מעבד אופטימיזציה...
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
                    setResult(null);
                    setOpen(false);
                    window.location.reload();
                  }}
                >
                  <Save className="w-4 h-4 ml-2" />
                  שמור וסגור
                </Button>
              </div>

              <div className="flex-1 flex gap-4 overflow-hidden">
                {/* List Side */}
                <div className="w-1/3 flex flex-col bg-slate-50 rounded-lg border overflow-hidden">
                  <div className="p-2 bg-slate-100 border-b font-semibold text-sm text-slate-700 flex justify-between">
                    <span>רשימת תחנות</span>
                    <span className="text-xs text-slate-500 font-normal">שנה מספר לשינוי סדר</span>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 space-y-2">
                    {result.stops?.map((stop, index) => (
                      <div key={index} className="flex items-center gap-2 p-2 bg-white rounded border border-slate-200 shadow-sm">
                        <Input 
                          type="number" 
                          min="1"
                          max={result.stops.length}
                          value={stop.stop_number}
                          onChange={(e) => handleStopOrderChange(index, e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-14 h-8 text-center px-1 font-bold text-blue-600 border-blue-200"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{stop.customer_name}</p>
                          <p className="text-xs text-gray-500 truncate">{stop.branch_name}</p>
                        </div>
                        {stop.boxes_planned > 0 && (
                           <span className="text-xs bg-orange-100 text-orange-700 px-1.5 py-0.5 rounded font-medium whitespace-nowrap">
                             {stop.boxes_planned} ק'
                           </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Map Side - Placeholder to prevent errors */}
                <div className="w-2/3 rounded-lg overflow-hidden border border-slate-300 relative bg-slate-50 flex items-center justify-center">
                  <div className="text-center text-gray-500">
                    <MapPin className="w-12 h-12 mx-auto mb-2 text-gray-400" />
                    <p className="font-medium">מפה תוחזר בהמשך</p>
                    <p className="text-sm text-gray-400">זמנית המפה מבוטלת למניעת שגיאות</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}