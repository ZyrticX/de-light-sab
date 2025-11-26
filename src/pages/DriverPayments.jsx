import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Wallet, Calendar, TrendingUp, DollarSign, Plus, Trash2, Edit } from 'lucide-react';
import DriverPaymentCard from '../components/drivers/DriverPaymentCard';
import EditPaymentModal from '../components/drivers/EditPaymentModal';
import { toast } from 'sonner';

export default function DriverPayments() {
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [showCard, setShowCard] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);
  const queryClient = useQueryClient();

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const { data: routes = [] } = useQuery({
    queryKey: ['routes'],
    queryFn: () => base44.entities.Route.list(),
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['driver-payments'],
    queryFn: () => base44.entities.DriverPayment.list('-created_date'),
  });

  const deletePaymentMutation = useMutation({
    mutationFn: (id) => base44.entities.DriverPayment.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver-payments'] });
      toast.success('התשלום נמחק בהצלחה');
    },
  });

  const getDriverStats = (driverId) => {
    const thisMonth = new Date().toISOString().slice(0, 7);
    const driverRoutes = routes.filter(r => 
      r.driver_id === driverId &&
      r.route_date?.startsWith(thisMonth) &&
      r.status === 'הושלם'
    );

    return {
      daysWorked: new Set(driverRoutes.map(r => r.route_date)).size,
      routesCompleted: driverRoutes.length,
      totalBoxes: driverRoutes.reduce((sum, r) => sum + (r.boxes_delivered || 0), 0)
    };
  };

  const statusColors = {
    'ממתין': 'bg-yellow-100 text-yellow-700',
    'שולם': 'bg-green-100 text-green-700',
    'חלקי': 'bg-orange-100 text-orange-700'
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">כרטיסי נהגים ותשלומים</h1>
          <p className="text-gray-500 mt-1">ניהול שכר וימי עבודה</p>
        </div>
      </div>

      {showCard && selectedDriver && (
        <DriverPaymentCard
          driver={selectedDriver}
          onClose={() => { setShowCard(false); setSelectedDriver(null); }}
        />
      )}

      {editingPayment && (
        <EditPaymentModal
          payment={editingPayment}
          onClose={() => setEditingPayment(null)}
        />
      )}

      {/* Driver Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {drivers.map((driver) => {
          const stats = getDriverStats(driver.id);
          const driverPayments = payments.filter(p => p.driver_id === driver.id);
          const pendingPayment = driverPayments.find(p => p.payment_status === 'ממתין');
          
          return (
            <Card key={driver.id} className="hover:shadow-lg transition-all">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle>{driver.name}</CardTitle>
                    <p className="text-sm text-gray-500 mt-1">{driver.phone}</p>
                  </div>
                  <Badge className={driver.status === 'פעיל' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}>
                    {driver.status}
                  </Badge>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-blue-50 p-2 rounded-lg text-center">
                    <p className="text-xs text-gray-500">ימי עבודה</p>
                    <p className="text-lg font-bold text-blue-600">{stats.daysWorked}</p>
                  </div>
                  <div className="bg-green-50 p-2 rounded-lg text-center">
                    <p className="text-xs text-gray-500">מסלולים</p>
                    <p className="text-lg font-bold text-green-600">{stats.routesCompleted}</p>
                  </div>
                  <div className="bg-purple-50 p-2 rounded-lg text-center">
                    <p className="text-xs text-gray-500">קרטונים</p>
                    <p className="text-lg font-bold text-purple-600">{stats.totalBoxes}</p>
                  </div>
                </div>

                {pendingPayment && (
                  <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="text-xs text-gray-600">תשלום ממתין</p>
                        <p className="text-lg font-bold text-yellow-700">
                          ₪{pendingPayment.total_payment?.toLocaleString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingPayment(pendingPayment)}
                        >
                          <Edit className="w-4 h-4 text-yellow-600" />
                        </Button>
                        <Wallet className="w-8 h-8 text-yellow-500" />
                      </div>
                    </div>
                  </div>
                )}

                <Button
                  onClick={() => { setSelectedDriver(driver); setShowCard(true); }}
                  className="w-full"
                  variant="outline"
                >
                  <Wallet className="w-4 h-4 ml-2" />
                  צפה בכרטיס
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Payments */}
      <Card>
        <CardHeader>
          <CardTitle>תשלומים אחרונים</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {payments.slice(0, 10).map((payment) => (
              <div key={payment.id} className="flex justify-between items-center p-3 border rounded-lg">
                <div className="flex-1">
                  <p className="font-medium">{payment.driver_name}</p>
                  <p className="text-sm text-gray-500">
                    {payment.period_start} - {payment.period_end} • {payment.days_worked} ימים
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-left">
                    <p className="font-bold text-lg">₪{payment.total_payment?.toLocaleString()}</p>
                    <Badge className={`${statusColors[payment.payment_status]} text-xs`}>
                      {payment.payment_status}
                    </Badge>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditingPayment(payment)}
                  >
                    <Edit className="w-3 h-3" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => {
                      if (confirm('למחוק את התשלום?')) {
                        deletePaymentMutation.mutate(payment.id);
                      }
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}