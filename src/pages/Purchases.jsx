import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, ShoppingBag, Trash2, Edit, Package, CreditCard, AlertCircle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import PurchaseForm from '../components/purchases/PurchaseForm';
import PaymentModal from '../components/purchases/PaymentModal';
import { toast } from 'sonner';

export default function Purchases() {
  const [showForm, setShowForm] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [paymentPurchase, setPaymentPurchase] = useState(null);
  const queryClient = useQueryClient();

  const { data: purchases = [] } = useQuery({
    queryKey: ['purchases'],
    queryFn: () => base44.entities.Purchase.list('-created_date'),
  });

  const deletePurchaseMutation = useMutation({
    mutationFn: (id) => base44.entities.Purchase.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      toast.success('הרכישה נמחקה בהצלחה');
    },
  });

  const statusColors = {
    'ממתין_לתשלום': 'bg-yellow-100 text-yellow-700',
    'שולם_חלקית': 'bg-orange-100 text-orange-700',
    'שולם_במלואו': 'bg-green-100 text-green-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ניהול רכש</h1>
          <p className="text-gray-500 mt-1">{purchases.length} רכישות במערכת</p>
        </div>
        <Button onClick={() => { setEditingPurchase(null); setShowForm(true); }} className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 ml-2" />
          רכישה חדשה
        </Button>
      </div>

      {showForm && (
        <PurchaseForm 
          purchase={editingPurchase} 
          onClose={() => { setShowForm(false); setEditingPurchase(null); }} 
        />
      )}

      {paymentPurchase && (
        <PaymentModal
          purchase={paymentPurchase}
          onClose={() => setPaymentPurchase(null)}
        />
      )}

      {/* Debt Summary */}
      {(() => {
        const totalDebt = purchases.reduce((sum, p) => {
          const remaining = (p.total_amount || 0) - (p.amount_paid || 0);
          return sum + (remaining > 0 ? remaining : 0);
        }, 0);
        const unpaidCount = purchases.filter(p => (p.total_amount || 0) - (p.amount_paid || 0) > 0).length;
        
        return totalDebt > 0 ? (
          <Card className="bg-red-50 border-red-200">
            <CardContent className="p-4 flex items-center gap-3">
              <AlertCircle className="w-6 h-6 text-red-600" />
              <div>
                <p className="font-bold text-red-700">סה״כ חובות פתוחים: ₪{totalDebt.toLocaleString('he-IL')}</p>
                <p className="text-sm text-red-600">{unpaidCount} רכישות עם יתרת חוב</p>
              </div>
            </CardContent>
          </Card>
        ) : null;
      })()}

      <div className="space-y-3">
        {purchases.map((purchase) => {
          const amountPaid = purchase.amount_paid || 0;
          const remainingDebt = (purchase.total_amount || 0) - amountPaid;
          
          return (
            <Card key={purchase.id} className={remainingDebt > 0 ? 'border-r-4 border-r-red-400' : ''}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start">
                  <div className="flex gap-3 flex-1">
                    <div className="bg-purple-100 p-2 rounded-lg">
                      <ShoppingBag className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base">{purchase.supplier_name}</h3>
                      <p className="text-xs text-gray-500">{purchase.purchase_date}</p>
                      {remainingDebt > 0 && (
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="destructive" className="text-xs">
                            חוב: ₪{remainingDebt.toLocaleString()}
                          </Badge>
                          <span className="text-xs text-gray-400">
                            (שולם: ₪{amountPaid.toLocaleString()})
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="text-left">
                      <p className="text-lg font-bold text-purple-600">
                        ₪{(purchase.total_amount || 0).toLocaleString('he-IL')}
                      </p>
                      <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[purchase.payment_status]}`}>
                        {purchase.payment_status?.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setPaymentPurchase(purchase)}
                        className="text-green-600 border-green-300 hover:bg-green-50"
                      >
                        <CreditCard className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => { setEditingPurchase(purchase); setShowForm(true); }}
                      >
                        <Edit className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => {
                          if (confirm('למחוק את הרכישה?')) {
                            deletePurchaseMutation.mutate(purchase.id);
                          }
                        }}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}