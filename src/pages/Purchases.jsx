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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {purchases.map((purchase) => {
          const amountPaid = purchase.amount_paid || 0;
          const remainingDebt = (purchase.total_amount || 0) - amountPaid;
          
          return (
            <Card key={purchase.id} className={`flex flex-col ${remainingDebt > 0 ? 'border-t-4 border-t-red-400 border-r-0' : ''}`}>
              <CardContent className="p-4 flex flex-col h-full gap-4">
                <div className="flex items-start justify-between">
                  <div className="flex gap-3">
                    <div className="bg-purple-100 p-2 rounded-lg h-fit">
                      <ShoppingBag className="w-5 h-5 text-purple-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base line-clamp-1">{purchase.supplier_name}</h3>
                      <p className="text-xs text-gray-500">{purchase.purchase_date}</p>
                    </div>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${statusColors[purchase.payment_status]}`}>
                    {purchase.payment_status?.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="flex-1">
                  <p className="text-2xl font-bold text-purple-600">
                    ₪{(purchase.total_amount || 0).toLocaleString('he-IL')}
                  </p>
                  {remainingDebt > 0 && (
                    <div className="mt-2 space-y-1">
                      <Badge variant="destructive" className="text-xs w-full justify-center">
                        חוב: ₪{remainingDebt.toLocaleString()}
                      </Badge>
                      <p className="text-xs text-center text-gray-400">
                        שולם: ₪{amountPaid.toLocaleString()}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 border-t pt-3 mt-auto">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPaymentPurchase(purchase)}
                    className="flex-1 text-green-600 border-green-300 hover:bg-green-50"
                  >
                    <CreditCard className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => { setEditingPurchase(purchase); setShowForm(true); }}
                    className="flex-1"
                  >
                    <Edit className="w-4 h-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (confirm('למחוק את הרכישה?')) {
                        deletePurchaseMutation.mutate(purchase.id);
                      }
                    }}
                    className="flex-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}