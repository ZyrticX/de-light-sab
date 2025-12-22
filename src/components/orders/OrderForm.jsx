import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { X, Plus, Trash2 } from 'lucide-react';

export default function OrderForm({ order, onClose }) {
  // Check if order date is historical
  const isHistoricalDate = (dateStr) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const orderDate = new Date(dateStr);
    orderDate.setHours(0, 0, 0, 0);
    return orderDate < today;
  };

  const [formData, setFormData] = useState(() => {
    if (order) return order;
    
    const initialData = {
      customer_id: '',
      customer_name: '',
      branch_id: '',
      branch_name: '',
      branch_address: '',
      branch_city: '',
      order_date: new Date().toISOString().split('T')[0],
      delivery_date: '',
      items: [],
      boxes_ordered: 0,
      boxes_delivered: 0,
      total_amount: 0,
      status: 'חדשה',
      notes: ''
    };
    return initialData;
  });

  // Auto-update status when date changes to historical
  const handleDateChange = (newDate) => {
    const isHistorical = isHistoricalDate(newDate);
    setFormData(prev => ({
      ...prev,
      order_date: newDate,
      // Auto-set status to delivered for historical dates
      status: isHistorical ? 'נמסרה' : prev.status,
      // Auto-set boxes_delivered to boxes_ordered for historical dates
      boxes_delivered: isHistorical ? prev.boxes_ordered : prev.boxes_delivered
    }));
  };

  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const queryClient = useQueryClient();

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  // שליפת כל ההזמנות לבדיקת כפילויות
  const { data: existingOrders = [] } = useQuery({
    queryKey: ['orders'],
    queryFn: () => base44.entities.Order.list(),
    enabled: !order // נחוץ בעיקר ביצירה חדשה
  });

  const mutation = useMutation({
    mutationFn: async (data) => {
      // בדיקת כפילויות ביצירה חדשה בלבד
      if (!order) {
        const duplicate = existingOrders.find(o => 
          o.branch_id === data.branch_id && 
          o.order_date === data.order_date
        );
        
        if (duplicate) {
          throw new Error(`קיימת כבר הזמנה לסניף ${data.branch_name} בתאריך ${data.order_date}. אנא ערוך את ההזמנה הקיימת.`);
        }
      }

      if (order) {
        return base44.entities.Order.update(order.id, data);
      }
      const newOrder = await base44.entities.Order.create(data);
      
      // שליחת מייל על הזמנה חדשה
      try {
        await base44.integrations.Core.SendEmail({
          to: 'manager@freshmarket.com',
          subject: `🛒 הזמנה חדשה - ${data.customer_name}`,
          body: `
            הזמנה חדשה התקבלה במערכת:
            
            לקוח: ${data.customer_name}
            סניף: ${data.branch_name}
            עיר: ${data.branch_city}
            כמות: ${data.boxes_ordered} קרטונים
            משקל: ${data.box_weight || '3'} ק"ג
            תאריך משלוח: ${data.delivery_date || 'לא צוין'}
            
            היכנס למערכת לצפייה מלאה.
          `
        });
      } catch (e) {
        console.error('Failed to send email:', e);
      }
      
      return newOrder;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['recent-orders'] });
      onClose();
    },
  });

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...(formData.items || []), { product_id: '', product_name: '', quantity: 0, unit: 'קג', price: 0, total: 0 }]
    });
  };

  const updateItem = (index, field, value) => {
    const newItems = [...(formData.items || [])];
    newItems[index][field] = value;
    
    if (field === 'product_id') {
      const product = products.find(p => p.id === value);
      if (product) {
        newItems[index].product_name = product.name;
        newItems[index].unit = product.unit;
        newItems[index].price = product.price_per_unit;
        newItems[index].total = (newItems[index].quantity || 0) * product.price_per_unit;
      }
    }
    
    if (field === 'quantity' || field === 'price') {
      newItems[index].total = (newItems[index].quantity || 0) * (newItems[index].price || 0);
    }
    
    const totalAmount = newItems.reduce((sum, item) => sum + (item.total || 0), 0);
    setFormData({ ...formData, items: newItems, total_amount: totalAmount });
  };

  const removeItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    const totalAmount = newItems.reduce((sum, item) => sum + (item.total || 0), 0);
    setFormData({ ...formData, items: newItems, total_amount: totalAmount });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b sticky top-0 bg-white z-10">
          <CardTitle>{order ? 'עריכת הזמנה' : 'הזמנה חדשה'}</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>לקוח/רשת *</Label>
                <Select
                  required
                  value={formData.customer_id}
                  onValueChange={(value) => {
                    const customer = customers.find(c => c.id === value);
                    setSelectedCustomer(customer);
                    setFormData({
                      ...formData,
                      customer_id: value,
                      customer_name: customer?.name || '',
                      branch_id: '',
                      branch_name: '',
                      branch_address: '',
                      branch_city: ''
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="בחר לקוח/רשת" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>סניף *</Label>
                <Select
                  required
                  value={formData.branch_id}
                  onValueChange={(value) => {
                    const branch = selectedCustomer?.branches?.find((b, idx) => `${selectedCustomer.id}_${idx}` === value);
                    if (branch) {
                      setFormData({
                        ...formData,
                        branch_id: value,
                        branch_name: branch.branch_name,
                        branch_address: branch.address,
                        branch_city: branch.city
                      });
                    }
                  }}
                  disabled={!formData.customer_id}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="בחר סניף" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectedCustomer?.branches?.map((branch, idx) => (
                      <SelectItem key={idx} value={`${selectedCustomer.id}_${idx}`}>
                        {branch.branch_name} - {branch.city}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>תאריך הזמנה *</Label>
                <Input
                  type="date"
                  required
                  value={formData.order_date}
                  onChange={(e) => handleDateChange(e.target.value)}
                />
                {isHistoricalDate(formData.order_date) && (
                  <p className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
                    📋 מצב היסטוריה - ההזמנה תסומן כ"נמסרה"
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label>תאריך משלוח</Label>
                <Input
                  type="date"
                  value={formData.delivery_date}
                  onChange={(e) => setFormData({...formData, delivery_date: e.target.value})}
                />
              </div>

              <div className="space-y-2">
                <Label>כמות קרטונים *</Label>
                <Input
                  type="number"
                  required
                  min="1"
                  value={formData.boxes_ordered}
                  onChange={(e) => setFormData({...formData, boxes_ordered: parseFloat(e.target.value) || 0})}
                  placeholder="הזן כמות קרטונים"
                />
              </div>

              <div className="space-y-2">
                <Label>משקל קרטון</Label>
                <Select
                  value={formData.box_weight || '3'}
                  onValueChange={(value) => setFormData({...formData, box_weight: value})}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3 ק״ג</SelectItem>
                    <SelectItem value="4">4 ק״ג</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2 md:col-span-2">
                <Label>הערות</Label>
                <Textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  placeholder="הערות להזמנה..."
                />
              </div>
            </div>

            {/* פריטים בהזמנה */}
            <div className="space-y-3 border-t pt-4">
              <div className="flex justify-between items-center">
                <Label className="text-lg font-semibold">פריטים בהזמנה</Label>
                <Button type="button" size="sm" onClick={addItem} className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="w-4 h-4 ml-1" />
                  הוסף מוצר
                </Button>
              </div>

              {formData.items?.map((item, index) => (
                <div key={index} className="grid grid-cols-12 gap-2 p-3 bg-gray-50 rounded-lg items-end">
                  <div className="col-span-4 space-y-1">
                    <Label className="text-xs">מוצר</Label>
                    <Select
                      value={item.product_id}
                      onValueChange={(value) => updateItem(index, 'product_id', value)}
                    >
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="בחר מוצר" />
                      </SelectTrigger>
                      <SelectContent>
                        {products.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">כמות</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.1"
                      className="h-9"
                      value={item.quantity}
                      onChange={(e) => updateItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                    />
                  </div>

                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">יחידה</Label>
                    <Input
                      className="h-9 bg-gray-100"
                      value={item.unit}
                      disabled
                    />
                  </div>

                  <div className="col-span-2 space-y-1">
                    <Label className="text-xs">מחיר</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.1"
                      className="h-9"
                      value={item.price}
                      onChange={(e) => updateItem(index, 'price', parseFloat(e.target.value) || 0)}
                    />
                  </div>

                  <div className="col-span-1 space-y-1">
                    <Label className="text-xs">סה״כ</Label>
                    <div className="h-9 flex items-center justify-center font-bold text-sm">
                      ₪{item.total?.toFixed(2) || '0.00'}
                    </div>
                  </div>

                  <div className="col-span-1 flex items-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-9 text-red-600 hover:text-red-700 hover:bg-red-50"
                      onClick={() => removeItem(index)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}

              {(!formData.items || formData.items.length === 0) && (
                <div className="text-center py-6 text-gray-400">
                  לחץ על "הוסף מוצר" להתחלת ההזמנה
                </div>
              )}

              {formData.items?.length > 0 && (
                <div className="flex justify-end pt-3 border-t">
                  <div className="text-left space-y-1">
                    <div className="text-sm text-gray-500">סה״כ הזמנה:</div>
                    <div className="text-2xl font-bold text-green-600">
                      ₪{formData.total_amount?.toFixed(2) || '0.00'}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-4">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                {order ? 'עדכן' : 'צור'} הזמנה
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