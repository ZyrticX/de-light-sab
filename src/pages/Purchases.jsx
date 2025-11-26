import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, ShoppingBag, Trash2, Edit, Package } from 'lucide-react';
import PurchaseForm from '../components/purchases/PurchaseForm';
import { toast } from 'sonner';

export default function Purchases() {
  const [showForm, setShowForm] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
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

      <div className="space-y-3">
        {purchases.map((purchase) => (
          <Card key={purchase.id}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div className="flex gap-3 flex-1">
                  <div className="bg-purple-100 p-2 rounded-lg">
                    <ShoppingBag className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base">{purchase.supplier_name}</h3>
                    <p className="text-xs text-gray-500">{purchase.purchase_date}</p>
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
        ))}
      </div>
    </div>
  );
}