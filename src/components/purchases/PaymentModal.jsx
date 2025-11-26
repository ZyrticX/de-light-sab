import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { CreditCard, Calendar, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

export default function PaymentModal({ purchase, onClose }) {
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentNotes, setPaymentNotes] = useState('');

  const queryClient = useQueryClient();

  const amountPaid = purchase.amount_paid || 0;
  const remainingDebt = (purchase.total_amount || 0) - amountPaid;
  const paymentHistory = purchase.payment_history || [];

  const updateMutation = useMutation({
    mutationFn: (data) => base44.entities.Purchase.update(purchase.id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      toast.success('התשלום נרשם בהצלחה');
      setPaymentAmount('');
      setPaymentNotes('');
    },
    onError: (error) => {
      toast.error('שגיאה: ' + error.message);
    }
  });

  const handleAddPayment = () => {
    const amount = parseFloat(paymentAmount);
    if (!amount || amount <= 0) {
      toast.error('יש להזין סכום תקין');
      return;
    }
    if (amount > remainingDebt) {
      toast.error('הסכום גדול מיתרת החוב');
      return;
    }

    const newPayment = {
      date: paymentDate,
      amount: amount,
      notes: paymentNotes
    };

    const newAmountPaid = amountPaid + amount;
    const newRemainingDebt = (purchase.total_amount || 0) - newAmountPaid;
    
    let newStatus = 'ממתין_לתשלום';
    if (newRemainingDebt <= 0) {
      newStatus = 'שולם_במלואו';
    } else if (newAmountPaid > 0) {
      newStatus = 'שולם_חלקית';
    }

    updateMutation.mutate({
      payment_history: [...paymentHistory, newPayment],
      amount_paid: newAmountPaid,
      remaining_debt: newRemainingDebt,
      payment_status: newStatus
    });
  };

  const handleDeletePayment = (index) => {
    if (!confirm('למחוק את התשלום?')) return;

    const deletedPayment = paymentHistory[index];
    const newHistory = paymentHistory.filter((_, i) => i !== index);
    const newAmountPaid = amountPaid - deletedPayment.amount;
    const newRemainingDebt = (purchase.total_amount || 0) - newAmountPaid;

    let newStatus = 'ממתין_לתשלום';
    if (newRemainingDebt <= 0) {
      newStatus = 'שולם_במלואו';
    } else if (newAmountPaid > 0) {
      newStatus = 'שולם_חלקית';
    }

    updateMutation.mutate({
      payment_history: newHistory,
      amount_paid: newAmountPaid,
      remaining_debt: newRemainingDebt,
      payment_status: newStatus
    });
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-green-600" />
            תשלומים - {purchase.supplier_name}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-3">
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-blue-600">סה״כ רכישה</p>
                <p className="text-lg font-bold text-blue-700">
                  ₪{(purchase.total_amount || 0).toLocaleString()}
                </p>
              </CardContent>
            </Card>
            <Card className="bg-green-50 border-green-200">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-green-600">שולם</p>
                <p className="text-lg font-bold text-green-700">
                  ₪{amountPaid.toLocaleString()}
                </p>
              </CardContent>
            </Card>
            <Card className={`${remainingDebt > 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
              <CardContent className="p-3 text-center">
                <p className={`text-xs ${remainingDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>יתרת חוב</p>
                <p className={`text-lg font-bold ${remainingDebt > 0 ? 'text-red-700' : 'text-green-700'}`}>
                  ₪{remainingDebt.toLocaleString()}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Add Payment Form */}
          {remainingDebt > 0 && (
            <Card>
              <CardContent className="p-4 space-y-3">
                <h4 className="font-semibold">הוסף תשלום</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">סכום</Label>
                    <Input
                      type="number"
                      placeholder="סכום לתשלום"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">תאריך</Label>
                    <Input
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">הערות</Label>
                  <Input
                    placeholder="הערות (אופציונלי)"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                  />
                </div>
                <Button 
                  onClick={handleAddPayment} 
                  className="w-full bg-green-600 hover:bg-green-700"
                  disabled={updateMutation.isPending}
                >
                  הוסף תשלום
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Payment History */}
          <div className="space-y-2">
            <h4 className="font-semibold flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              היסטוריית תשלומים ({paymentHistory.length})
            </h4>
            {paymentHistory.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {paymentHistory.map((payment, index) => (
                  <div key={index} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg border">
                    <div>
                      <p className="font-medium text-green-600">₪{payment.amount.toLocaleString()}</p>
                      <p className="text-xs text-gray-500">{payment.date}</p>
                      {payment.notes && <p className="text-xs text-gray-400">{payment.notes}</p>}
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleDeletePayment(index)}
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-400 py-4 text-sm">אין תשלומים עדיין</p>
            )}
          </div>

          <Button variant="outline" onClick={onClose} className="w-full">
            סגור
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}