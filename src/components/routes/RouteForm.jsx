import { useState, useEffect } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Store, RefreshCw, Loader2, Map, Clock } from 'lucide-react';
import { useMemo } from 'react';
import { toast } from 'sonner';
import DraggableStopsList from './DraggableStopsList';
import AddStopModal from './AddStopModal';
import RouteResultMap from './RouteResultMap';

export default function RouteForm({ route, onClose, drivers = [] }) {
  const [isAddStopModalOpen, setIsAddStopModalOpen] = useState(false);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [stopsReordered, setStopsReordered] = useState(false);
  const [showMap, setShowMap] = useState(true);
  const [mapPolyline, setMapPolyline] = useState('');
  const [formData, setFormData] = useState(route || {
    route_name: '',
    route_date: new Date().toISOString().split('T')[0],
    driver_id: '',
    driver_name: '',
    loading_point: '',
    stops: [],
    vehicle_capacity: 0,
    boxes_loaded: 0,
    total_weight: 0,
    estimated_duration: 0,
    status: 'מתוכנן',
  });

  const queryClient = useQueryClient();

  // Check if route date is in the past (historical mode)
  const isHistoricalDate = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const routeDate = new Date(formData.route_date);
    return routeDate < today;
  }, [formData.route_date]);

  // Auto-set status to "הושלם" for historical routes (new routes only)
  useEffect(() => {
    if (!route && isHistoricalDate && formData.status === 'מתוכנן') {
      setFormData(prev => ({ ...prev, status: 'הושלם' }));
    }
  }, [isHistoricalDate, route]);

  // Fetch existing map data for the route
  const { data: routeMapData } = useQuery({
    queryKey: ['routeMapData', route?.id],
    queryFn: async () => {
      if (!route?.id) return null;
      const results = await base44.entities.RouteMapData.filter({ route_id: route.id });
      return results[0] || null;
    },
    enabled: !!route?.id,
  });

  // Set polyline from existing map data
  useEffect(() => {
    if (routeMapData?.overview_polyline) {
      setMapPolyline(routeMapData.overview_polyline);
    }
  }, [routeMapData]);

  useEffect(() => {
    if (formData.driver_id && drivers.length > 0) {
      const selectedDriver = drivers.find(d => d.id === formData.driver_id);
      if (selectedDriver && selectedDriver.name !== formData.driver_name) {
        setFormData(prev => ({ ...prev, driver_name: selectedDriver.name }));
      }
    }
  }, [formData.driver_id, drivers]);

  const mutation = useMutation({
    mutationFn: async (data) => {
      if (route) {
        // Update route
        const updatedRoute = await base44.entities.Route.update(route.id, data);
        
        // Also update RouteMapData if stops have coordinates
        try {
          const mapDataResults = await base44.entities.RouteMapData.filter({ route_id: route.id });
          if (mapDataResults.length > 0) {
            const mapData = mapDataResults[0];
            // Update stops in RouteMapData
            const mapStops = (data.stops || [])
              .filter(s => s.latitude && s.longitude)
              .map((s, index) => ({
                stop_number: s.stop_number || index + 1,
                latitude: s.latitude,
                longitude: s.longitude,
                address: s.address,
                customer_name: s.customer_name,
                branch_name: s.branch_name
              }));
            
            await base44.entities.RouteMapData.update(mapData.id, {
              stops: mapStops
            });
          }
        } catch (mapError) {
          console.error('Failed to update RouteMapData:', mapError);
          // Don't fail the whole operation if map update fails
        }
        
        return updatedRoute;
      }
      return base44.entities.Route.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      queryClient.invalidateQueries({ queryKey: ['routeMapData'] });
      queryClient.invalidateQueries({ queryKey: ['routes-for-occupied'] });
      toast.success(route ? 'המסלול עודכן בהצלחה' : 'המסלול נוצר בהצלחה');
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה בשמירת המסלול: ' + error.message);
    }
  });



  const handleAddStopsFromModal = (newStops) => {
    setFormData({
      ...formData,
      stops: [...(formData.stops || []), ...newStops]
    });
  };

  const updateStop = (index, field, value) => {
    const newStops = [...(formData.stops || [])];
    newStops[index][field] = value;
    setFormData({ ...formData, stops: newStops });
  };

  const removeStop = (index) => {
    setFormData({
      ...formData,
      stops: formData.stops.filter((_, i) => i !== index)
    });
  };

  const handleReorderStops = (newStops) => {
    // Update stop numbers and ensure coordinates are preserved as numbers
    const updatedStops = newStops.map((stop, index) => ({
      ...stop,
      stop_number: index + 1,
      latitude: typeof stop.latitude === 'number' ? stop.latitude : parseFloat(stop.latitude) || null,
      longitude: typeof stop.longitude === 'number' ? stop.longitude : parseFloat(stop.longitude) || null
    }));
    
    console.log('📍 Reorder: stops with coords:', updatedStops.filter(s => s.latitude && s.longitude).length);
    
    setFormData({
      ...formData,
      stops: updatedStops
    });
    setStopsReordered(true); // Flag that stops were reordered
  };

  // Handle map stops reorder (from RouteResultMap drag & drop)
  const handleMapStopsReorder = (newStops) => {
    // Ensure coordinates are preserved as numbers
    const updatedStops = newStops.map((stop, index) => ({
      ...stop,
      stop_number: index + 1,
      latitude: typeof stop.latitude === 'number' ? stop.latitude : parseFloat(stop.latitude) || null,
      longitude: typeof stop.longitude === 'number' ? stop.longitude : parseFloat(stop.longitude) || null
    }));
    
    console.log('📍 Map reorder: stops with coords:', updatedStops.filter(s => s.latitude && s.longitude).length);
    
    setFormData({
      ...formData,
      stops: updatedStops
    });
    setStopsReordered(true);
    toast.info('סדר התחנות עודכן. לחץ "חשב מסלול מחדש" לעדכון קו המסלול');
  };

  // Recalculate polyline after stops are reordered
  const recalculatePolyline = async () => {
    // Validate stops have valid numeric coordinates
    const validStops = (formData.stops || []).filter(s => {
      const lat = typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude);
      const lng = typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude);
      const isValid = lat && lng && !isNaN(lat) && !isNaN(lng);
      if (!isValid) {
        console.warn('⚠️ Stop missing coords:', s.customer_name, s.branch_name);
      }
      return isValid;
    });
    
    console.log(`📍 Recalculate: ${formData.stops?.length || 0} total, ${validStops.length} with valid coords`);
    
    if (validStops.length < 2) {
      toast.error('נדרשות לפחות 2 תחנות עם מיקום לחישוב מסלול');
      return;
    }

    setIsRecalculating(true);
    try {
      const stopsData = validStops.map(s => ({
        latitude: typeof s.latitude === 'number' ? s.latitude : parseFloat(s.latitude),
        longitude: typeof s.longitude === 'number' ? s.longitude : parseFloat(s.longitude)
      }));

      // Call Edge Function to get new polyline
      const response = await base44.functions.invoke('getRoutePolyline', {
        stops: stopsData,
        vehicle_mode: 'truck'
      });
      const data = response?.data || response;

      if (data?.success && data.polyline) {
        // Update RouteMapData with new polyline
        if (route?.id) {
          const mapDataResults = await base44.entities.RouteMapData.filter({ route_id: route.id });
          if (mapDataResults.length > 0) {
            await base44.entities.RouteMapData.update(mapDataResults[0].id, {
              overview_polyline: data.polyline,
              total_distance: data.total_distance_km,
              total_duration: data.total_duration_minutes
            });
            
            // Update form data with new totals
            setFormData(prev => ({
              ...prev,
              total_distance: data.total_distance_km,
              estimated_duration: data.total_duration_minutes
            }));
            
            queryClient.invalidateQueries({ queryKey: ['routeMapData', route.id] });
            toast.success('קו המסלול חושב מחדש בהצלחה');
            setStopsReordered(false);
          } else {
            toast.error('לא נמצאו נתוני מפה לעדכון');
          }
        }
      } else {
        toast.error('שגיאה בחישוב המסלול');
      }
    } catch (error) {
      console.error('Recalculate polyline error:', error);
      toast.error('שגיאה: ' + (error.message || 'נסה שוב'));
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle>{route ? 'עריכת מסלול' : 'מסלול חדש'}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2 md:col-span-2">
                <Label>שם המסלול *</Label>
                <Input
                  required
                  value={formData.route_name}
                  onChange={(e) => setFormData({...formData, route_name: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>תאריך המסלול *</Label>
                <Input
                  required
                  type="date"
                  value={formData.route_date}
                  onChange={(e) => setFormData({...formData, route_date: e.target.value})}
                />
                {isHistoricalDate && (
                  <div className="flex items-center gap-2 p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs">
                    <Clock className="w-3 h-3 text-amber-600" />
                    <span className="text-amber-700">הזנת היסטוריה - סטטוס "הושלם" אוטומטי</span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>נהג *</Label>
                <Select
                  value={formData.driver_id}
                  onValueChange={(value) => setFormData({...formData, driver_id: value})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="בחר נהג" />
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.filter(d => d.status === 'פעיל').map(d => (
                      <SelectItem key={d.id} value={d.id}>
                        {d.name} ({d.vehicle_type?.replace(/_/g, ' ')})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>נקודת העמסה</Label>
                <Input
                  value={formData.loading_point || ''}
                  onChange={(e) => setFormData({...formData, loading_point: e.target.value})}
                  placeholder="נקודת יציאה..."
                />
              </div>

              <div className="space-y-2">
                <Label>סטטוס</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => setFormData({...formData, status: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="מתוכנן">מתוכנן</SelectItem>
                    <SelectItem value="פעיל">פעיל</SelectItem>
                    <SelectItem value="הושלם">הושלם</SelectItem>
                    <SelectItem value="אושר">אושר</SelectItem>
                    <SelectItem value="בוטל">בוטל</SelectItem>
                    </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>קרטונים שהועמסו</Label>
                <Input
                  type="number"
                  value={formData.boxes_loaded || ''}
                  onChange={(e) => setFormData({...formData, boxes_loaded: parseInt(e.target.value) || 0})}
                />
              </div>

              <div className="space-y-2">
                <Label>זמן משוער (דק׳)</Label>
                <Input
                  type="number"
                  value={formData.estimated_duration || ''}
                  onChange={(e) => setFormData({...formData, estimated_duration: parseInt(e.target.value) || 0})}
                />
              </div>

              <div className="space-y-2">
                <Label>שעת התחלה</Label>
                <Input
                  type="time"
                  value={formData.start_time || ''}
                  onChange={(e) => setFormData({...formData, start_time: e.target.value})}
                />
              </div>
            </div>

            {/* Stops Section */}
            <div className="space-y-3 pt-4 border-t">
              <div className="flex justify-between items-center flex-wrap gap-2">
                <Label className="text-base font-semibold">תחנות במסלול ({formData.stops?.length || 0})</Label>
                <div className="flex gap-2">
                  {route && stopsReordered && (
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm" 
                      onClick={recalculatePolyline}
                      disabled={isRecalculating}
                      className="bg-orange-50 border-orange-200 text-orange-700 hover:bg-orange-100"
                    >
                      {isRecalculating ? (
                        <Loader2 className="w-4 h-4 ml-1 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4 ml-1" />
                      )}
                      חשב מסלול מחדש
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" onClick={() => setIsAddStopModalOpen(true)}>
                    <Store className="w-4 h-4 ml-1" />
                    בחר סניפים
                  </Button>
                </div>
              </div>

              {stopsReordered && route && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-sm text-orange-700">
                  <RefreshCw className="w-4 h-4 inline ml-1" />
                  סדר התחנות שונה. לחץ על "חשב מסלול מחדש" לעדכון קו המסלול במפה.
                </div>
              )}

              <AddStopModal 
                isOpen={isAddStopModalOpen} 
                onClose={() => setIsAddStopModalOpen(false)} 
                onAddStops={handleAddStopsFromModal} 
              />

              <div className="max-h-96 overflow-y-auto">
                <DraggableStopsList
                  stops={formData.stops || []}
                  onReorder={handleReorderStops}
                  onUpdateStop={updateStop}
                  onRemoveStop={removeStop}
                />
              </div>
              <p className="text-sm text-gray-500 mt-2 text-center">
                גרור את התחנות כדי לשנות את הסדר
              </p>
            </div>

            {/* Map Section */}
            {route && (formData.stops?.length >= 2) && (
              <div className="space-y-3 pt-4 border-t">
                <div className="flex justify-between items-center">
                  <Label className="text-base font-semibold flex items-center gap-2">
                    <Map className="w-4 h-4" />
                    מפת המסלול
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowMap(!showMap)}
                  >
                    {showMap ? 'הסתר מפה' : 'הצג מפה'}
                  </Button>
                </div>
                
                {showMap && (
                  <div className="rounded-lg overflow-hidden border">
                    <RouteResultMap
                      stops={formData.stops || []}
                      polyline={mapPolyline}
                      origin={{ address: formData.loading_point }}
                      onStopsReorder={handleMapStopsReorder}
                      isEditMode={true}
                      showInstructions={true}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {route ? 'עדכן מסלול' : 'צור מסלול'}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                ביטול
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}