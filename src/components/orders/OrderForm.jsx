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

export default function OrderForm({ order, onClose }) {
  const [formData, setFormData] = useState(order || {
    customer_id: '',
    customer_name: '',
    branch_id: '',
    branch_name: '',
    branch_address: '',
    branch_city: '',
    order_date: new Date().toISOString().split('T')[0],
    delivery_date: '',
    boxes_ordered: 0,
    total_amount: 0,
    status: 'חדשה',
    notes: ''
  });

  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const queryClient = useQueryClient();

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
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
                  onChange={(e) => setFormData({...formData, order_date: e.target.value})}
                />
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