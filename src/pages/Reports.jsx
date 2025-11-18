import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3, TrendingUp, Package, AlertTriangle } from 'lucide-react';

export default function Reports() {
  const { data: orders = [] } = useQuery({
    queryKey: ['orders'],
    queryFn: () => base44.entities.Order.list(),
  });

  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  const { data: wastage = [] } = useQuery({
    queryKey: ['wastage'],
    queryFn: () => base44.entities.Wastage.list(),
  });

  const totalRevenue = orders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const totalWastage = wastage.reduce((sum, w) => sum + (w.estimated_loss || 0), 0);
  const profitMargin = totalRevenue - totalWastage;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-gray-900">דוחות וסטטיסטיקות</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-green-600" />
              הכנסות כולל
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-green-600">
              ₪{totalRevenue.toLocaleString('he-IL')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-600" />
              פחת כולל
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-red-600">
              ₪{totalWastage.toLocaleString('he-IL')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-blue-600" />
              רווח נקי
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-blue-600">
              ₪{profitMargin.toLocaleString('he-IL')}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>מוצרים במלאי נמוך</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {products.filter(p => (p.stock_quantity || 0) < 100).map(p => (
              <div key={p.id} className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                <div className="flex items-center gap-3">
                  <Package className="w-5 h-5 text-red-600" />
                  <span className="font-medium">{p.name}</span>
                </div>
                <span className="text-red-600 font-bold">{p.stock_quantity} {p.unit}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}