import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export default function RouteForm({ route, onClose, drivers = [] }) {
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
                <Button type="button" variant="outline" size="sm" onClick={addStop}>
                  <Plus className="w-4 h-4 ml-1" />
                  הוסף תחנה
                </Button>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {formData.stops?.map((stop, index) => (
                  <Card key={index} className="bg-gray-50">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <Label className="font-medium">תחנה {index + 1}</Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => removeStop(index)}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-2">
                          <Label className="text-sm">שם לקוח</Label>
                          <Input
                            value={stop.customer_name}
                            onChange={(e) => updateStop(index, 'customer_name', e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">שם סניף</Label>
                          <Input
                            value={stop.branch_name}
                            onChange={(e) => updateStop(index, 'branch_name', e.target.value)}
                          />
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-sm">כתובת</Label>
                          <Input
                            value={stop.address}
                            onChange={(e) => updateStop(index, 'address', e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">קרטונים מתוכננים</Label>
                          <Input
                            type="number"
                            value={stop.boxes_planned || ''}
                            onChange={(e) => updateStop(index, 'boxes_planned', parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">קרטונים שנמסרו</Label>
                          <Input
                            type="number"
                            value={stop.boxes_delivered || ''}
                            onChange={(e) => updateStop(index, 'boxes_delivered', parseInt(e.target.value) || 0)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">הגעה משוערת</Label>
                          <Input
                            type="time"
                            value={stop.estimated_arrival || ''}
                            onChange={(e) => updateStop(index, 'estimated_arrival', e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-sm">סטטוס</Label>
                          <Select
                            value={stop.status}
                            onValueChange={(value) => updateStop(index, 'status', value)}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ממתין">ממתין</SelectItem>
                              <SelectItem value="בדרך">בדרך</SelectItem>
                              <SelectItem value="נמסר">נמסר</SelectItem>
                              <SelectItem value="תקלה">תקלה</SelectItem>
                              <SelectItem value="דילוג">דילוג</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2 md:col-span-2">
                          <Label className="text-sm">הערות</Label>
                          <Input
                            value={stop.notes || ''}
                            onChange={(e) => updateStop(index, 'notes', e.target.value)}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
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