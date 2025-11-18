import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, ShoppingBag } from 'lucide-react';
import PurchaseForm from '../components/purchases/PurchaseForm';

export default function Purchases() {
  const [showForm, setShowForm] = useState(false);

  const { data: purchases = [] } = useQuery({
    queryKey: ['purchases'],
    queryFn: () => base44.entities.Purchase.list('-created_date'),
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
        <Button onClick={() => setShowForm(true)} className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 ml-2" />
          רכישה חדשה
        </Button>
      </div>

      {showForm && <PurchaseForm onClose={() => setShowForm(false)} />}

      <div className="space-y-4">
        {purchases.map((purchase) => (
          <Card key={purchase.id}>
            <CardContent className="p-5">
              <div className="flex justify-between items-start">
                <div className="flex gap-4">
                  <div className="bg-purple-100 p-3 rounded-xl">
                    <ShoppingBag className="w-6 h-6 text-purple-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">{purchase.supplier_name}</h3>
                    <p className="text-sm text-gray-500">{purchase.purchase_date}</p>
                  </div>
                </div>
                <div className="text-left">
                  <p className="text-2xl font-bold text-purple-600">
                    ₪{(purchase.total_amount || 0).toLocaleString('he-IL')}
                  </p>
                  <span className={`text-xs px-2 py-1 rounded-full ${statusColors[purchase.payment_status]}`}>
                    {purchase.payment_status?.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}