import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Plus, Trash2, Calendar } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

export default function PurchaseForm({ purchase, onClose }) {
  const [formData, setFormData] = useState(purchase || {
    purchase_number: '',
    supplier_name: '',
    purchase_date: new Date().toISOString().split('T')[0],
    from_date: '',
    to_date: '',
    items: [],
    total_amount: 0,
    payment_status: 'ממתין_לתשלום',
    notes: ''
  });
  const [isWeeklyPurchase, setIsWeeklyPurchase] = useState(!!purchase?.from_date || !!purchase?.to_date);

  const queryClient = useQueryClient();
  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  const { data: priceClosings = [] } = useQuery({
    queryKey: ['price-closings'],
    queryFn: () => base44.entities.PriceClosing.list(),
  });

  // רשימת ספקים ייחודיים מסגירות מחירים
  const suppliersFromClosings = [...new Set(priceClosings.map(c => c.supplier_name).filter(Boolean))];
  const [isCustomSupplier, setIsCustomSupplier] = useState(false);

  // פונקציה למציאת מחיר סגירה לפי תאריך הרכישה
  const findPriceClosingForProduct = (productName, supplierName, purchaseDate) => {
    if (!purchaseDate || !productName) return null;

    // מחפש סגירת מחיר שתאריך הרכישה נמצא בטווח התאריכים שלה
    const matchingClosing = priceClosings.find(closing => {
      const matchesProduct = closing.product_name === productName;
      const matchesSupplier = !supplierName || closing.supplier_name === supplierName;
      const inDateRange = closing.from_date <= purchaseDate && closing.to_date >= purchaseDate;
      return matchesProduct && matchesSupplier && inDateRange;
    });

    return matchingClosing || null;
  };

  // עדכון מחירים אוטומטי כאשר משנים ספק או תאריך
  useEffect(() => {
    if (!formData.items.length) return;

    const newItems = formData.items.map(item => {
      const closing = findPriceClosingForProduct(item.product_name, formData.supplier_name, formData.purchase_date);

      if (closing) {
        let newPrice = item.purchase_price;
        // בחירת המחיר המתאים לפי יחידת המידה
        if (['ארגז', 'מארז', 'box'].includes(item.unit) && closing.price_per_box) {
          newPrice = closing.price_per_box;
        } else if (closing.price_per_unit) {
          newPrice = closing.price_per_unit;
        }

        if (newPrice !== item.purchase_price) {
          return { 
            ...item, 
            purchase_price: newPrice, 
            total: (item.quantity || 0) * newPrice 
          };
        }
      }
      return item;
    });

    // בדיקה אם היה שינוי כדי למנוע לולאות אינסופיות
    if (JSON.stringify(newItems) !== JSON.stringify(formData.items)) {
      const total = newItems.reduce((sum, item) => sum + (item.total || 0), 0);
      setFormData(prev => ({ ...prev, items: newItems, total_amount: total }));
    }
  }, [formData.supplier_name, formData.purchase_date, priceClosings]);

  const mutation = useMutation({
    mutationFn: (data) => {
      if (purchase) {
        return base44.entities.Purchase.update(purchase.id, data);
      }
      return base44.entities.Purchase.create(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      onClose();
    },
  });

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { product_id: '', product_name: '', quantity: 1, unit: 'ק״ג', purchase_price: 0, total: 0 }]
    });
  };

  const updateItem = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;
    
    if (field === 'product_id') {
      const product = products.find(p => p.id === value);
      if (product) {
        newItems[index].product_name = product.name;
        newItems[index].unit = product.unit;
        
        // קודם מנסים למצוא מחיר מסגירת מחירים לאותו שבוע
        const closing = findPriceClosingForProduct(product.name, formData.supplier_name, formData.purchase_date);
        if (closing) {
          if (['ארגז', 'מארז', 'box'].includes(product.unit) && closing.price_per_box) {
            newItems[index].purchase_price = closing.price_per_box;
          } else {
            newItems[index].purchase_price = closing.price_per_unit || 0;
          }
        } else {
          // אם אין סגירת מחיר, לוקחים את מחיר הרכש של המוצר
          newItems[index].purchase_price = product.purchase_price || 0;
        }
        }
        }
    
    if (field === 'quantity' || field === 'purchase_price') {
      newItems[index].total = (newItems[index].quantity || 0) * (newItems[index].purchase_price || 0);
    }
    
    const total = newItems.reduce((sum, item) => sum + (item.total || 0), 0);
    setFormData({ ...formData, items: newItems, total_amount: total });
  };

  const removeItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    const total = newItems.reduce((sum, item) => sum + (item.total || 0), 0);
    setFormData({ ...formData, items: newItems, total_amount: total });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle>{purchase ? 'עריכת רכישה' : 'רכישה חדשה'}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={(e) => { e.preventDefault(); mutation.mutate(formData); }} className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>ספק *</Label>
                {isCustomSupplier ? (
                  <div className="flex gap-2">
                    <Input
                      required
                      value={formData.supplier_name}
                      onChange={(e) => setFormData({...formData, supplier_name: e.target.value})}
                      placeholder="הזן שם ספק"
                    />
                    <Button 
                      type="button" 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setIsCustomSupplier(false);
                        setFormData({...formData, supplier_name: ''});
                      }}
                    >
                      חזור
                    </Button>
                  </div>
                ) : (
                  <Select 
                    value={formData.supplier_name} 
                    onValueChange={(v) => {
                      if (v === '__other__') {
                        setIsCustomSupplier(true);
                        setFormData({...formData, supplier_name: ''});
                      } else {
                        setFormData({...formData, supplier_name: v});
                      }
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="בחר ספק" />
                    </SelectTrigger>
                    <SelectContent>
                      {suppliersFromClosings.map(supplier => (
                        <SelectItem key={supplier} value={supplier}>{supplier}</SelectItem>
                      ))}
                      <SelectItem value="__other__">אחר...</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </div>
              <div className="space-y-2">
                <Label>תאריך *</Label>
                <Input
                  type="date"
                  required
                  value={formData.purchase_date}
                  onChange={(e) => setFormData({...formData, purchase_date: e.target.value})}
                />
              </div>
            </div>

            {/* Weekly Purchase Date Range */}
            <div className="border rounded-lg p-4 bg-gray-50 space-y-3">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="weeklyPurchase"
                  checked={isWeeklyPurchase}
                  onCheckedChange={(checked) => {
                    setIsWeeklyPurchase(checked);
                    if (!checked) {
                      setFormData(prev => ({ ...prev, from_date: '', to_date: '' }));
                    }
                  }}
                />
                <Label htmlFor="weeklyPurchase" className="cursor-pointer flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  רכישה שבועית (טווח תאריכים)
                </Label>
              </div>
              
              {isWeeklyPurchase && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">מתאריך</Label>
                    <Input
                      type="date"
                      value={formData.from_date || ''}
                      onChange={(e) => setFormData({...formData, from_date: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm text-gray-600">עד תאריך</Label>
                    <Input
                      type="date"
                      value={formData.to_date || ''}
                      onChange={(e) => setFormData({...formData, to_date: e.target.value})}
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>מספר רכישה</Label>
                <Input
                  value={formData.purchase_number}
                  onChange={(e) => setFormData({...formData, purchase_number: e.target.value})}
                  placeholder="אופציונלי"
                />
              </div>
              <div className="space-y-2">
                <Label>סטטוס תשלום</Label>
                <Select 
                  value={formData.payment_status} 
                  onValueChange={(v) => setFormData({...formData, payment_status: v})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ממתין_לתשלום">ממתין לתשלום</SelectItem>
                    <SelectItem value="שולם_חלקית">שולם חלקית</SelectItem>
                    <SelectItem value="שולם_במלואו">שולם במלואו</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>הערות</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                placeholder="הערות לרכישה..."
              />
            </div>

            <div className="space-y-3">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold">פריטים</h3>
                <Button type="button" variant="outline" size="sm" onClick={addItem}>
                  <Plus className="w-4 h-4 ml-1" />
                  הוסף
                </Button>
              </div>

              {formData.items.map((item, index) => (
                <div key={index} className="flex gap-2">
                  <Select value={item.product_id} onValueChange={(v) => updateItem(index, 'product_id', v)}>
                    <SelectTrigger className="flex-1">
                      <SelectValue placeholder="מוצר" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input className="w-20" type="number" placeholder="כמות" value={item.quantity}
                         onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value))} />
                  <Input className="w-24" type="number" placeholder="מחיר" value={item.purchase_price}
                         onChange={(e) => updateItem(index, 'purchase_price', parseFloat(e.target.value))} />
                  <Button type="button" variant="ghost" size="icon" onClick={() => removeItem(index)}>
                    <Trash2 className="w-4 h-4 text-red-500" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t">
              <p className="text-2xl font-bold">₪{formData.total_amount.toLocaleString('he-IL')}</p>
            </div>

            <div className="flex gap-3">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {purchase ? 'עדכן רכישה' : 'צור רכישה'}
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>ביטול</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}