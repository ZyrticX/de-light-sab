import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X } from 'lucide-react';

export default function DriverForm({ driver, onClose }) {
  const [formData, setFormData] = useState(driver || {
    name: '',
    phone: '',
    license_number: '',
    vehicle_type: 'משאית_קטנה',
    vehicle_number: '',
    loading_point: '',
    delivery_zone: 'מרכז',
    status: 'פעיל',
    max_capacity: 0
  });

  const queryClient = useQueryClient();

  const { data: loadingPoints = [] } = useQuery({
    queryKey: ['loading-points'],
    queryFn: () => base44.entities.LoadingPoint.list(),
  });

  const mutation = useMutation({
    mutationFn: (data) => {
      if (driver) {
        return base44.entities.Driver.update(driver.id, data);
      }
      return base44.entities.Driver.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
      onClose();
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle>{driver ? 'עריכת נהג' : 'נהג חדש'}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>שם הנהג *</Label>
                <Input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>טלפון *</Label>
                <Input
                  required
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({...formData, phone: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>מספר רישיון</Label>
                <Input
                  value={formData.license_number}
                  onChange={(e) => setFormData({...formData, license_number: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>סוג רכב *</Label>
                <Select
                  value={formData.vehicle_type}
                  onValueChange={(value) => setFormData({...formData, vehicle_type: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="משאית_קטנה">משאית קטנה</SelectItem>
                    <SelectItem value="משאית_בינונית">משאית בינונית</SelectItem>
                    <SelectItem value="משאית_גדולה">משאית גדולה</SelectItem>
                    <SelectItem value="מקרר">מקרר</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>מספר רכב</Label>
                <Input
                  value={formData.vehicle_number}
                  onChange={(e) => setFormData({...formData, vehicle_number: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>נקודת העמסה *</Label>
                <Select
                  value={formData.loading_point}
                  onValueChange={(value) => setFormData({...formData, loading_point: value})}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="בחר נקודת העמסה" />
                  </SelectTrigger>
                  <SelectContent>
                    {loadingPoints.map(point => (
                      <SelectItem key={point.id} value={point.location}>
                        {point.name} - {point.location}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>אזור חלוקה</Label>
                <Select
                  value={formData.delivery_zone}
                  onValueChange={(value) => setFormData({...formData, delivery_zone: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="צפון">צפון</SelectItem>
                    <SelectItem value="מרכז">מרכז</SelectItem>
                    <SelectItem value="דרום">דרום</SelectItem>
                    <SelectItem value="ירושלים">ירושלים</SelectItem>
                    <SelectItem value="שפלה">שפלה</SelectItem>
                    <SelectItem value="כל_הארץ">כל הארץ</SelectItem>
                  </SelectContent>
                </Select>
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
                    <SelectItem value="פעיל">פעיל</SelectItem>
                    <SelectItem value="בחופש">בחופש</SelectItem>
                    <SelectItem value="לא_זמין">לא זמין</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>קיבולת מקסימלית (ק״ג)</Label>
                <Input
                  type="number"
                  value={formData.max_capacity}
                  onChange={(e) => setFormData({...formData, max_capacity: parseFloat(e.target.value)})}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {driver ? 'עדכן' : 'צור'} נהג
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