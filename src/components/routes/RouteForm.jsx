import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { X, Plus, Trash2, List, Map, Store } from 'lucide-react';
import { toast } from 'sonner';
import DraggableStopsList from './DraggableStopsList';
import EditableRouteMap from './EditableRouteMap';
import AddStopModal from './AddStopModal';

export default function RouteForm({ route, onClose, drivers = [] }) {
  const [isAddStopModalOpen, setIsAddStopModalOpen] = useState(false);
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

  useEffect(() => {
    if (formData.driver_id && drivers.length > 0) {
      const selectedDriver = drivers.find(d => d.id === formData.driver_id);
      if (selectedDriver && selectedDriver.name !== formData.driver_name) {
        setFormData(prev => ({ ...prev, driver_name: selectedDriver.name }));
      }
    }
  }, [formData.driver_id, drivers]);

  const mutation = useMutation({
    mutationFn: (data) => {
      if (route) {
        return base44.entities.Route.update(route.id, data);
      }
      return base44.entities.Route.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success(route ? 'המסלול עודכן בהצלחה' : 'המסלול נוצר בהצלחה');
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה בשמירת המסלול: ' + error.message);
    }
  });

  const addStop = () => {
    setFormData({
      ...formData,
      stops: [...(formData.stops || []), {
        customer_name: '',
        branch_name: '',
        address: '',
        boxes_planned: 0,
        estimated_arrival: '',
        status: 'ממתין',
      }]
    });
  };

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
    setFormData({
      ...formData,
      stops: newStops
    });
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

              <div className="space-y-2 md:col-span-2">
                <Label>נקודת העמסה</Label>
                <Input
                  value={formData.loading_point}
                  onChange={(e) => setFormData({...formData, loading_point: e.target.value})}
                  placeholder="למשל: תל אביב, ישראל"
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
              <div className="flex justify-between items-center">
                <Label className="text-base font-semibold">תחנות במסלול ({formData.stops?.length || 0})</Label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setIsAddStopModalOpen(true)}>
                    <Store className="w-4 h-4 ml-1" />
                    בחר סניפים
                  </Button>
                  <Button type="button" variant="ghost" size="sm" onClick={addStop}>
                    <Plus className="w-4 h-4 ml-1" />
                    ידני
                  </Button>
                </div>
              </div>

              <AddStopModal 
                isOpen={isAddStopModalOpen} 
                onClose={() => setIsAddStopModalOpen(false)} 
                onAddStops={handleAddStopsFromModal} 
              />

              <Tabs defaultValue="drag" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="drag" className="flex items-center gap-2">
                    <List className="w-4 h-4" />
                    גרור ושחרר
                  </TabsTrigger>
                  <TabsTrigger value="map" className="flex items-center gap-2">
                    <Map className="w-4 h-4" />
                    עריכה במפה
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="drag" className="mt-4">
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
                </TabsContent>
                
                <TabsContent value="map" className="mt-4">
                  <EditableRouteMap
                    stops={formData.stops || []}
                    onReorder={handleReorderStops}
                    onSave={handleReorderStops}
                    routeId={route?.id}
                  />
                </TabsContent>
              </Tabs>
            </div>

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