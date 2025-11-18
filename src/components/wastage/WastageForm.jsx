import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { X } from 'lucide-react';

export default function WastageForm({ onClose }) {
  const [formData, setFormData] = useState({
    report_date: new Date().toISOString().split('T')[0],
    product_id: '',
    product_name: '',
    quantity: 0,
    unit: 'ק״ג',
    reason: 'קלקול',
    estimated_loss: 0,
    location: 'מחסן',
    notes: ''
  });

  const queryClient = useQueryClient();
  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  const mutation = useMutation({
    mutationFn: (data) => base44.entities.Wastage.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wastage'] });
      onClose();
    },
  });

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-xl">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle>דיווח פחת חדש</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(formData); }} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2 col-span-2">
                <Label>מוצר *</Label>
                <Select
                  value={formData.product_id}
                  onValueChange={(value) => {
                    const product = products.find(p => p.id === value);
                    setFormData({
                      ...formData,
                      product_id: value,
                      product_name: product?.name || '',
                      unit: product?.unit || 'ק״ג'
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="בחר מוצר" />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>כמות *</Label>
                <Input
                  type="number"
                  required
                  value={formData.quantity}
                  onChange={(e) => setFormData({...formData, quantity: parseFloat(e.target.value)})}
                />
              </div>

              <div className="space-y-2">
                <Label>תאריך *</Label>
                <Input
                  type="date"
                  required
                  value={formData.report_date}
                  onChange={(e) => setFormData({...formData, report_date: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>סיבה *</Label>
                <Select value={formData.reason} onValueChange={(v) => setFormData({...formData, reason: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="קלקול">קלקול</SelectItem>
                    <SelectItem value="נזק_בהובלה">נזק בהובלה</SelectItem>
                    <SelectItem value="תאריך_תפוגה">תאריך תפוגה</SelectItem>
                    <SelectItem value="איכות_ירודה">איכות ירודה</SelectItem>
                    <SelectItem value="אחר">אחר</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>מיקום</Label>
                <Select value={formData.location} onValueChange={(v) => setFormData({...formData, location: v})}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="מחסן">מחסן</SelectItem>
                    <SelectItem value="הובלה">הובלה</SelectItem>
                    <SelectItem value="לקוח">לקוח</SelectItem>
                    <SelectItem value="אחר">אחר</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 col-span-2">
                <Label>הפסד משוער (₪)</Label>
                <Input
                  type="number"
                  value={formData.estimated_loss}
                  onChange={(e) => setFormData({...formData, estimated_loss: parseFloat(e.target.value)})}
                />
              </div>

              <div className="space-y-2 col-span-2">
                <Label>הערות</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="flex-1 bg-red-600 hover:bg-red-700">דווח פחת</Button>
              <Button type="button" variant="outline" onClick={onClose}>ביטול</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}