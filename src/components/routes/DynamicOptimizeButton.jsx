import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Zap, Loader2, MapPin, Clock, Route } from 'lucide-react';
import { toast } from 'sonner';

export default function DynamicOptimizeButton() {
  const [open, setOpen] = useState(false);
  const [driverId, setDriverId] = useState('');
  const [originLocation, setOriginLocation] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [result, setResult] = useState(null);

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const optimizeMutation = useMutation({
    mutationFn: async (data) => {
      const response = await base44.functions.invoke('dynamicRouteOptimizer', data);
      return response.data;
    },
    onSuccess: (data) => {
      if (data.success) {
        setResult(data.summary);
        toast.success('המסלול אופטמז בהצלחה!');
      } else {
        toast.error(data.error || 'שגיאה באופטימיזציה');
      }
    },
    onError: (error) => {
      toast.error('שגיאה: ' + error.message);
    }
  });

  const handleOptimize = () => {
    if (!driverId) {
      toast.error('יש לבחור נהג');
      return;
    }

    optimizeMutation.mutate({
      driver_id: driverId,
      origin_location: originLocation || undefined,
      selected_date: selectedDate
    });
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
      >
        <Zap className="w-4 h-4 ml-2" />
        אופטמז מסלול דינמי
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-purple-600" />
              אופטימיזציה דינמית של מסלול
            </DialogTitle>
          </DialogHeader>

          {!result ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>נהג *</Label>
                <Select value={driverId} onValueChange={setDriverId}>
                  <SelectTrigger>
                    <SelectValue placeholder="בחר נהג" />
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.filter(d => d.status === 'פעיל').map(d => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name} - {d.vehicle_type?.replace(/_/g, ' ')}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>נקודת התחלה (אופציונלי)</Label>
                <Input
                  placeholder="אם ריק, משתמש בנקודת העמסה של הנהג"
                  value={originLocation}
                  onChange={(e) => setOriginLocation(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>תאריך</Label>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
              </div>

              <Button
                onClick={handleOptimize}
                disabled={optimizeMutation.isPending}
                className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
              >
                {optimizeMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                    מבצע אופטימיזציה...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 ml-2" />
                    אופטמז מסלול
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4 text-center">
                    <Route className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">מרחק כולל</p>
                    <p className="text-2xl font-bold">{result.total_distance_km} ק״מ</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <Clock className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">זמן נסיעה</p>
                    <p className="text-2xl font-bold">{result.total_duration_minutes} דק׳</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <MapPin className="w-6 h-6 text-green-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">תחנות</p>
                    <p className="text-2xl font-bold">{result.stops_count}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold">סדר תחנות מאופטמז:</h4>
                <div className="max-h-60 overflow-y-auto space-y-1">
                  {result.optimized_order.map((stop, index) => (
                    <div key={index} className="flex items-center gap-2 p-2 bg-gray-50 rounded">
                      <div className="w-6 h-6 rounded-full bg-purple-600 text-white text-xs flex items-center justify-center font-bold">
                        {index + 1}
                      </div>
                      <span className="text-sm">{stop}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                onClick={() => {
                  setResult(null);
                  setOpen(false);
                }}
                className="w-full"
              >
                סגור
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}