import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X } from 'lucide-react';

export default function ProductForm({ product, onClose }) {
  const [formData, setFormData] = useState(product || {
    name: '',
    category: 'פירות_גרעין',
    unit: 'ק״ג',
    price_per_unit: 0,
    purchase_price: 0,
    stock_quantity: 0,
    season_start: '',
    season_end: '',
    supplier: '',
    image_url: ''
  });

  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (data) => {
      if (product) {
        return base44.entities.Product.update(product.id, data);
      }
      return base44.entities.Product.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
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
          <CardTitle>{product ? 'עריכת מוצר' : 'מוצר חדש'}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>שם המוצר *</Label>
                <Input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>קטגוריה *</Label>
                <Select
                  value={formData.category}
                  onValueChange={(value) => setFormData({...formData, category: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="הדרים">הדרים</SelectItem>
                    <SelectItem value="פירות_גרעין">פירות גרעין</SelectItem>
                    <SelectItem value="פירות_קיץ">פירות קיץ</SelectItem>
                    <SelectItem value="פירות_טרופיים">פירות טרופיים</SelectItem>
                    <SelectItem value="ירקות">ירקות</SelectItem>
                    <SelectItem value="אחר">אחר</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>יחידת מידה</Label>
                <div className="flex gap-2">
                  <Select
                    value={['ק״ג', 'יחידה', 'ארגז', 'מארז', 'טון', 'ליטר', 'גרם'].includes(formData.unit) ? formData.unit : '__custom__'}
                    onValueChange={(value) => {
                      if (value === '__custom__') {
                        setFormData({...formData, unit: ''});
                      } else {
                        setFormData({...formData, unit: value});
                      }
                    }}
                  >
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="בחר יחידה" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ק״ג">ק״ג</SelectItem>
                      <SelectItem value="יחידה">יחידה</SelectItem>
                      <SelectItem value="ארגז">ארגז</SelectItem>
                      <SelectItem value="מארז">מארז</SelectItem>
                      <SelectItem value="טון">טון</SelectItem>
                      <SelectItem value="ליטר">ליטר</SelectItem>
                      <SelectItem value="גרם">גרם</SelectItem>
                      <SelectItem value="__custom__">אחר (הזן ידנית)</SelectItem>
                    </SelectContent>
                  </Select>
                  {(!['ק״ג', 'יחידה', 'ארגז', 'מארז', 'טון', 'ליטר', 'גרם'].includes(formData.unit)) && (
                    <Input
                      className="w-28"
                      placeholder="יחידה מותאמת"
                      value={formData.unit}
                      onChange={(e) => setFormData({...formData, unit: e.target.value})}
                    />
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>מחיר מכירה *</Label>
                <Input
                  type="number"
                  step="0.01"
                  required
                  value={formData.price_per_unit}
                  onChange={(e) => setFormData({...formData, price_per_unit: parseFloat(e.target.value)})}
                />
              </div>

              <div className="space-y-2">
                <Label>מחיר רכש</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={formData.purchase_price}
                  onChange={(e) => setFormData({...formData, purchase_price: parseFloat(e.target.value)})}
                />
              </div>

              <div className="space-y-2">
                <Label>כמות במלאי</Label>
                <Input
                  type="number"
                  value={formData.stock_quantity}
                  onChange={(e) => setFormData({...formData, stock_quantity: parseFloat(e.target.value)})}
                />
              </div>

              <div className="space-y-2">
                <Label>תחילת עונה</Label>
                <Input
                  placeholder="לדוגמה: ינואר"
                  value={formData.season_start}
                  onChange={(e) => setFormData({...formData, season_start: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>סוף עונה</Label>
                <Input
                  placeholder="לדוגמה: מרץ"
                  value={formData.season_end}
                  onChange={(e) => setFormData({...formData, season_end: e.target.value})}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>ספק</Label>
                <Input
                  value={formData.supplier}
                  onChange={(e) => setFormData({...formData, supplier: e.target.value})}
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>קישור לתמונה</Label>
                <Input
                  type="url"
                  placeholder="https://..."
                  value={formData.image_url}
                  onChange={(e) => setFormData({...formData, image_url: e.target.value})}
                />
              </div>
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {product ? 'עדכן' : 'צור'} מוצר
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