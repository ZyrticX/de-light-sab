import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X } from 'lucide-react';
import { toast } from 'sonner';

export default function PriceClosingForm({ priceClosing, onClose }) {
  const [formData, setFormData] = useState(priceClosing || {
    supplier_name: '',
    product_id: '',
    product_name: '',
    price_per_unit: 0,
    price_per_box: 0,
    unit: 'ק"ג',
    from_date: new Date().toISOString().split('T')[0],
    to_date: new Date().toISOString().split('T')[0],
    closing_type: 'שבועי',
    notes: ''
  });

  const queryClient = useQueryClient();

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  const { data: purchases = [] } = useQuery({
    queryKey: ['purchases'],
    queryFn: () => base44.entities.Purchase.list(),
  });

  // Get unique supplier names from purchases
  const suppliers = [...new Set(purchases.map(p => p.supplier_name).filter(Boolean))];

  const mutation = useMutation({
    mutationFn: (data) => {
      if (priceClosing) {
        return base44.entities.PriceClosing.update(priceClosing.id, data);
      }
      return base44.entities.PriceClosing.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['price-closings'] });
      toast.success(priceClosing ? 'סגירת המחיר עודכנה' : 'סגירת המחיר נוצרה');
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה: ' + error.message);
    }
  });

  const handleProductChange = (productId) => {
    const product = products.find(p => p.id === productId);
    if (product) {
      setFormData({
        ...formData,
        product_id: productId,
        product_name: product.name,
        unit: product.unit || 'ק"ג'
      });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle>{priceClosing ? 'עריכת סגירת מחיר' : 'סגירת מחיר חדשה'}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(formData); }} className="space-y-4">
            <div className="space-y-2">
              <Label>ספק/חקלאי *</Label>
              <Select value={formData.supplier_name} onValueChange={(v) => setFormData({...formData, supplier_name: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="בחר ספק או הקלד" />
                </SelectTrigger>
                <SelectContent>
                  {suppliers.map(s => (
                    <SelectItem key={s} value={s}>{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                placeholder="או הקלד שם ספק חדש"
                value={formData.supplier_name}
                onChange={(e) => setFormData({...formData, supplier_name: e.target.value})}
              />
            </div>

            <div className="space-y-2">
              <Label>מוצר *</Label>
              <Select value={formData.product_id} onValueChange={handleProductChange}>
                <SelectTrigger>
                  <SelectValue placeholder="בחר מוצר" />
                </SelectTrigger>
                <SelectContent>
                  {products.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>מחיר ליחידה ({formData.unit}) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={formData.price_per_unit}
                  onChange={(e) => setFormData({...formData, price_per_unit: parseFloat(e.target.value) || 0})}
                />
              </div>
              <div className="space-y-2">
                <Label>מחיר לקרטון</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.price_per_box}
                  onChange={(e) => setFormData({...formData, price_per_box: parseFloat(e.target.value) || 0})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>סוג סגירה</Label>
              <Select value={formData.closing_type} onValueChange={(v) => setFormData({...formData, closing_type: v})}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="יומי">יומי</SelectItem>
                  <SelectItem value="שבועי">שבועי</SelectItem>
                  <SelectItem value="חודשי">חודשי</SelectItem>
                  <SelectItem value="קבוע">קבוע</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>מתאריך *</Label>
                <Input
                  type="date"
                  required
                  value={formData.from_date}
                  onChange={(e) => setFormData({...formData, from_date: e.target.value})}
                />
              </div>
              <div className="space-y-2">
                <Label>עד תאריך *</Label>
                <Input
                  type="date"
                  required
                  value={formData.to_date}
                  onChange={(e) => setFormData({...formData, to_date: e.target.value})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>הערות</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
              />
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {priceClosing ? 'עדכן' : 'צור סגירת מחיר'}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>ביטול</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}