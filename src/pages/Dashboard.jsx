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
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="relative">
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-indigo-600 rounded-2xl blur opacity-10"></div>
        <div className="relative bg-white rounded-2xl shadow-lg border border-slate-200/50 p-6">
          <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">לוח בקרה</h1>
          <p className="text-slate-600 mt-2 font-medium">סקירה כללית של העסק</p>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {stats.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="relative overflow-hidden group hover:shadow-2xl transition-all duration-300 border-slate-200/50 hover:-translate-y-1">
              <div className={`absolute top-0 left-0 w-1.5 h-full ${stat.color} group-hover:w-full transition-all duration-300 opacity-10`} />
              <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4">
                <CardTitle className="text-xs font-semibold text-slate-600 group-hover:text-slate-700">
                  {stat.title}
                </CardTitle>
                <div className={`${stat.color} bg-opacity-10 p-2 rounded-xl group-hover:scale-110 transition-transform duration-300`}>
                  <Icon className={`w-4 h-4 ${stat.color.replace('bg-', 'text-')}`} />
                </div>
              </CardHeader>
              <CardContent className="pb-4">
                {loadingOrders || loadingCustomers || loadingProducts || loadingWastage ? (
                  <Skeleton className="h-7 w-24 rounded-lg" />
                ) : (
                  <div className="flex items-baseline gap-2">
                    <div className="text-2xl font-bold text-slate-900">{stat.value}</div>
                    {stat.change && (
                      <span className="text-xs text-green-600 font-semibold bg-green-50 px-2 py-0.5 rounded-full">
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
      <Card className="border-slate-200/50 shadow-xl">
        <CardHeader className="bg-gradient-to-r from-slate-50 to-blue-50 border-b border-slate-200/50">
          <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <ShoppingCart className="w-5 h-5 text-blue-600" />
            הזמנות אחרונות
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          {loadingOrders ? (
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-20 w-full rounded-xl" />
              ))}
            </div>
          ) : recentOrders.length > 0 ? (
            <div className="space-y-3">
              {recentOrders.map((order, idx) => (
                <div
                  key={order.id}
                  className="group flex items-center justify-between p-4 border border-slate-200/50 rounded-xl hover:shadow-lg hover:border-blue-300/50 transition-all duration-300 bg-white hover:-translate-y-0.5"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl blur-sm opacity-0 group-hover:opacity-30 transition-opacity"></div>
                      <div className="relative bg-gradient-to-br from-blue-100 to-indigo-100 p-3 rounded-xl">
                        <ShoppingCart className="w-5 h-5 text-blue-600" />
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{order.customer_name}</p>
                      <p className="text-sm text-slate-500 font-medium">
                        {order.order_date} • {order.order_number || `#${order.id.slice(0, 8)}`}
                      </p>
                    </div>
                  </div>
                  <div className="text-left space-y-1">
                    <p className="font-bold text-lg text-slate-900">
                      ₪{(order.total_amount || 0).toLocaleString('he-IL')}
                    </p>
                    <span className={`inline-block text-xs px-3 py-1 rounded-full font-semibold ${
                      order.status === 'נמסרה' ? 'bg-gradient-to-r from-green-100 to-emerald-100 text-green-700' :
                      order.status === 'בדרך' ? 'bg-gradient-to-r from-blue-100 to-cyan-100 text-blue-700' :
                      order.status === 'בוטלה' ? 'bg-gradient-to-r from-red-100 to-rose-100 text-red-700' :
                      'bg-gradient-to-r from-yellow-100 to-amber-100 text-yellow-700'
                    }`}>
                      {order.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12 text-slate-500">
              <div className="bg-gradient-to-br from-slate-100 to-blue-100 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <ShoppingCart className="w-10 h-10 text-slate-400" />
              </div>
              <p className="font-medium">אין הזמנות עדיין</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}