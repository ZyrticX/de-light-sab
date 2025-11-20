import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  ShoppingCart, Users, Package, TrendingUp, 
  AlertTriangle, Truck, ShoppingBag, DollarSign 
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

export default function Dashboard() {
  const { data: orders = [], isLoading: loadingOrders } = useQuery({
    queryKey: ['orders'],
    queryFn: () => base44.entities.Order.list(),
  });

  const { data: customers = [], isLoading: loadingCustomers } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const { data: products = [], isLoading: loadingProducts } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  const { data: wastage = [], isLoading: loadingWastage } = useQuery({
    queryKey: ['wastage'],
    queryFn: () => base44.entities.Wastage.list(),
  });

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  // Calculate statistics
  const totalRevenue = orders.reduce((sum, order) => sum + (order.total_amount || 0), 0);
  const activeOrders = orders.filter(o => ['חדשה', 'בהכנה', 'בדרך'].includes(o.status)).length;
  const totalWastage = wastage.reduce((sum, w) => sum + (w.estimated_loss || 0), 0);
  const lowStockProducts = products.filter(p => (p.stock_quantity || 0) < 100).length;
  const activeDrivers = drivers.filter(d => d.status === 'פעיל').length;

  const stats = [
    {
      title: 'סך הכנסות',
      value: `₪${totalRevenue.toLocaleString('he-IL')}`,
      icon: DollarSign,
      color: 'bg-green-500',
      change: '+12.5%'
    },
    {
      title: 'הזמנות פעילות',
      value: activeOrders,
      icon: ShoppingCart,
      color: 'bg-blue-500',
    },
    {
      title: 'לקוחות',
      value: customers.length,
      icon: Users,
      color: 'bg-purple-500',
    },
    {
      title: 'מוצרים במלאי',
      value: products.length,
      icon: Package,
      color: 'bg-orange-500',
    },
    {
      title: 'נהגים פעילים',
      value: activeDrivers,
      icon: Truck,
      color: 'bg-cyan-500',
    },
    {
      title: 'פחת חודשי',
      value: `₪${totalWastage.toLocaleString('he-IL')}`,
      icon: AlertTriangle,
      color: 'bg-red-500',
    },
    {
      title: 'מוצרים במלאי נמוך',
      value: lowStockProducts,
      icon: TrendingUp,
      color: 'bg-yellow-500',
    },
    {
      title: 'הזמנות היום',
      value: orders.filter(o => {
        const today = new Date().toISOString().split('T')[0];
        return o.order_date === today;
      }).length,
      icon: ShoppingBag,
      color: 'bg-indigo-500',
    },
  ];

  const recentOrders = orders.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">לוח בקרה</h1>
        <p className="text-gray-500 mt-1">סקירה כללית של העסק</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="relative overflow-hidden">
              <div className={`absolute top-0 left-0 w-1 h-full ${stat.color}`} />
              <CardHeader className="flex flex-row items-center justify-between pb-1 pt-3">
                <CardTitle className="text-xs font-medium text-gray-600">
                  {stat.title}
                </CardTitle>
                <div className={`${stat.color} bg-opacity-10 p-1.5 rounded-lg`}>
                  <Icon className={`w-3.5 h-3.5 ${stat.color.replace('bg-', 'text-')}`} />
                </div>
              </CardHeader>
              <CardContent className="pb-3">
                {loadingOrders || loadingCustomers || loadingProducts || loadingWastage ? (
                  <Skeleton className="h-6 w-20" />
                ) : (
                  <div className="flex items-baseline gap-1">
                    <div className="text-lg font-bold">{stat.value}</div>
                    {stat.change && (
                      <span className="text-xs text-green-600 font-medium">
                        {stat.change}
                      </span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Recent Orders */}
      <Card>
        <CardHeader>
          <CardTitle>הזמנות אחרונות</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingOrders ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : recentOrders.length > 0 ? (
            <div className="space-y-2">
              {recentOrders.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-green-100 p-1.5 rounded-lg">
                      <ShoppingCart className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <p className="font-medium text-sm text-gray-900">{order.customer_name}</p>
                      <p className="text-xs text-gray-500">
                        {order.order_date} • {order.order_number || `#${order.id.slice(0, 8)}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-left">
                    <p className="font-bold text-sm text-gray-900">
                      ₪{(order.total_amount || 0).toLocaleString('he-IL')}
                    </p>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      order.status === 'נמסרה' ? 'bg-green-100 text-green-700' :
                      order.status === 'בדרך' ? 'bg-blue-100 text-blue-700' :
                      order.status === 'בוטלה' ? 'bg-red-100 text-red-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {order.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <ShoppingCart className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>אין הזמנות עדיין</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}