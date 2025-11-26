import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Save } from 'lucide-react';
import { toast } from 'sonner';

export default function EditPaymentModal({ payment, onClose }) {
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    base_salary: payment.base_salary || 0,
    days_worked: payment.days_worked || 0,
    bonuses: payment.bonuses || 0,
    deductions: payment.deductions || 0,
    total_payment: payment.total_payment || 0,
    payment_status: payment.payment_status || 'ממתין',
    notes: payment.notes || ''
  });

  const updatePaymentMutation = useMutation({
    mutationFn: (data) => base44.entities.DriverPayment.update(payment.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver-payments'] });
      toast.success('התשלום עודכן בהצלחה');
      onClose();
    },
  });

  // חישוב תשלום סופי = שכר יומי × ימי עבודה + בונוסים - ניכויים
  useEffect(() => {
    const total = (formData.base_salary || 0) * (formData.days_worked || 0) + (formData.bonuses || 0) - (formData.deductions || 0);
    setFormData(prev => ({ ...prev, total_payment: total }));
  }, [formData.base_salary, formData.days_worked, formData.bonuses, formData.deductions]);

  const handleSubmit = (e) => {
    e.preventDefault();
    updatePaymentMutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle>עריכת תשלום - {payment.driver_name}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>שכר יומי</Label>
                <Input
                  type="number"
                  value={formData.base_salary}
                  onChange={(e) => setFormData({...formData, base_salary: parseFloat(e.target.value) || 0})}
                />
              </div>
              <div className="space-y-2">
                <Label>ימי עבודה</Label>
                <Input
                  type="number"
                  value={formData.days_worked}
                  onChange={(e) => setFormData({...formData, days_worked: parseInt(e.target.value) || 0})}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>בונוסים</Label>
                <Input
                  type="number"
                  value={formData.bonuses}
                  onChange={(e) => setFormData({...formData, bonuses: parseFloat(e.target.value) || 0})}
                />
              </div>
              <div className="space-y-2">
                <Label>ניכויים</Label>
                <Input
                  type="number"
                  value={formData.deductions}
                  onChange={(e) => setFormData({...formData, deductions: parseFloat(e.target.value) || 0})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>סטטוס תשלום</Label>
              <Select
                value={formData.payment_status}
                onValueChange={(value) => setFormData({...formData, payment_status: value})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ממתין">ממתין</SelectItem>
                  <SelectItem value="שולם">שולם</SelectItem>
                  <SelectItem value="חלקי">חלקי</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>הערות</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                rows={2}
              />
            </div>

            <div className="bg-green-50 border-2 border-green-200 p-4 rounded-lg">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-lg font-medium">תשלום סופי:</span>
                  <p className="text-xs text-gray-500">
                    ₪{formData.base_salary} × {formData.days_worked} ימים + ₪{formData.bonuses} - ₪{formData.deductions}
                  </p>
                </div>
                <span className="text-3xl font-bold text-green-600">
                  ₪{formData.total_payment?.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                <Save className="w-4 h-4 ml-2" />
                שמור שינויים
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