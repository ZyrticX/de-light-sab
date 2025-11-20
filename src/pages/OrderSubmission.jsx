import React, { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, Package } from 'lucide-react';
import { toast } from 'sonner';

export default function OrderSubmission() {
  const [formData, setFormData] = useState({
    boxes_ordered: '',
    box_weight: '3',
    delivery_date: ''
  });
  const [submitted, setSubmitted] = useState(false);

  // Get customer and branch from URL
  const urlParams = new URLSearchParams(window.location.search);
  const customerId = urlParams.get('customer_id');
  const branchId = urlParams.get('branch_id');

  const { data: customer } = useQuery({
    queryKey: ['customer', customerId],
    queryFn: () => base44.entities.Customer.list().then(customers => 
      customers.find(c => c.id === customerId)
    ),
    enabled: !!customerId
  });

  const branch = customer?.branches?.[parseInt(branchId)];

  const createOrderMutation = useMutation({
    mutationFn: (data) => base44.entities.Order.create(data),
    onSuccess: () => {
      setSubmitted(true);
      toast.success('ההזמנה התקבלה בהצלחה!');
    },
    onError: () => {
      toast.error('שגיאה בשליחת ההזמנה');
    }
  });

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!customer || !branch) {
      toast.error('לא נמצא סניף');
      return;
    }

    const orderData = {
      customer_id: customer.id,
      customer_name: customer.name,
      branch_id: branchId,
      branch_name: branch.branch_name,
      branch_address: branch.address,
      branch_city: branch.city,
      order_date: new Date().toISOString().split('T')[0],
      delivery_date: formData.delivery_date || new Date(Date.now() + 86400000).toISOString().split('T')[0],
      boxes_ordered: parseInt(formData.boxes_ordered),
      box_weight: formData.box_weight,
      total_amount: 0,
      status: 'חדשה',
      notes: `הוזמן על ידי מנהל הסניף - ${formData.boxes_ordered} קרטונים של ${formData.box_weight} ק"ג`
    };

    createOrderMutation.mutate(orderData);
  };

  if (!customerId || !branchId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <p className="text-red-600 font-medium">לינק לא תקין</p>
            <p className="text-gray-600 text-sm mt-2">אנא פנה למחלקת המכירות לקבלת לינק תקין</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center">
            <p className="text-gray-600">טוען...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle className="w-10 h-10 text-green-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900">ההזמנה התקבלה!</h2>
            <p className="text-gray-600">תודה על ההזמנה. נעדכן אתכם על מועד האספקה</p>
            <Button 
              onClick={() => setSubmitted(false)}
              className="w-full bg-green-600 hover:bg-green-700"
            >
              הזמנה חדשה
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-emerald-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center border-b">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Package className="w-8 h-8 text-green-600" />
          </div>
          <CardTitle className="text-2xl">הזמנת קרטונים</CardTitle>
          <div className="text-sm text-gray-600 space-y-1 mt-4">
            <p className="font-semibold text-gray-900">{customer.name}</p>
            <p>{branch.branch_name}</p>
            <p className="text-xs">{branch.address}, {branch.city}</p>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>כמות קרטונים *</Label>
              <Input
                type="number"
                required
                min="1"
                value={formData.boxes_ordered}
                onChange={(e) => setFormData({...formData, boxes_ordered: e.target.value})}
                placeholder="הזן כמות קרטונים"
                className="text-lg text-center"
              />
            </div>

            <div className="space-y-2">
              <Label>משקל קרטון *</Label>
              <Select
                value={formData.box_weight}
                onValueChange={(value) => setFormData({...formData, box_weight: value})}
              >
                <SelectTrigger className="text-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="3">3 ק״ג</SelectItem>
                  <SelectItem value="4">4 ק״ג</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>תאריך משלוח מבוקש</Label>
              <Input
                type="date"
                value={formData.delivery_date}
                onChange={(e) => setFormData({...formData, delivery_date: e.target.value})}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            <Button 
              type="submit" 
              className="w-full bg-green-600 hover:bg-green-700 text-lg h-12"
              disabled={createOrderMutation.isPending}
            >
              {createOrderMutation.isPending ? 'שולח...' : 'שלח הזמנה'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}