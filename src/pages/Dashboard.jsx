import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  ShoppingCart, Users, Package, TrendingUp, 
  AlertTriangle, Truck, ShoppingBag, DollarSign,
  Route, Clock, CheckCircle, FileCheck, ChevronLeft
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from 'react-router-dom';
import { createPageUrl } from '../utils';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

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

  const { data: routes = [] } = useQuery({
    queryKey: ['routes'],
    queryFn: () => base44.entities.Route.list(),
  });

  const today = new Date().toISOString().split('T')[0];

  // Routes statistics
  const todayRoutes = routes.filter(r => r.route_date === today);
  const activeRoutes = todayRoutes.filter(r => r.status === 'פעיל').length;
  const plannedRoutes = todayRoutes.filter(r => r.status === 'מתוכנן').length;
  const pendingApprovalRoutes = routes.filter(r => r.status === 'הושלם');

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

  // Weekly revenue data for chart
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    return date.toISOString().split('T')[0];
  });

  const weeklyRevenueData = last7Days.map(date => {
    const dayOrders = orders.filter(o => o.order_date === date);
    const revenue = dayOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
    return {
      date,
      label: new Date(date).toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric' }),
      revenue
    };
  });

  // Order status distribution for pie chart
  const statusCounts = {
    'חדשה': orders.filter(o => o.status === 'חדשה').length,
    'בהכנה': orders.filter(o => o.status === 'בהכנה').length,
    'בדרך': orders.filter(o => o.status === 'בדרך').length,
    'נמסרה': orders.filter(o => o.status === 'נמסרה').length,
  };
  const pieData = Object.entries(statusCounts).filter(([_, v]) => v > 0).map(([name, value]) => ({ name, value }));
  const PIE_COLORS = ['#fbbf24', '#3b82f6', '#8b5cf6', '#22c55e'];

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

      {/* Today's Operations Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm">מסלולים להיום</p>
                <p className="text-3xl font-bold">{todayRoutes.length}</p>
                <p className="text-blue-200 text-xs mt-1">{plannedRoutes} מתוכננים • {activeRoutes} פעילים</p>
              </div>
              <Route className="w-10 h-10 text-blue-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-sm">הזמנות היום</p>
                <p className="text-3xl font-bold">{orders.filter(o => o.order_date === today).length}</p>
                <p className="text-green-200 text-xs mt-1">₪{orders.filter(o => o.order_date === today).reduce((s, o) => s + (o.total_amount || 0), 0).toLocaleString()}</p>
              </div>
              <ShoppingCart className="w-10 h-10 text-green-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-sm">נהגים פעילים</p>
                <p className="text-3xl font-bold">{activeDrivers}</p>
                <p className="text-purple-200 text-xs mt-1">מתוך {drivers.length} נהגים</p>
              </div>
              <Truck className="w-10 h-10 text-purple-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-orange-500 to-orange-600 text-white border-0 shadow-lg">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-orange-100 text-sm">ממתינים לאישור</p>
                <p className="text-3xl font-bold">{pendingApprovalRoutes.length}</p>
                <p className="text-orange-200 text-xs mt-1">מסלולים שהושלמו</p>
              </div>
              <FileCheck className="w-10 h-10 text-orange-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Revenue Chart */}
        <Card className="lg:col-span-2 border-slate-200/50 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-blue-600" />
              הכנסות 7 ימים אחרונים
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={weeklyRevenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} tickFormatter={(v) => `₪${v.toLocaleString()}`} />
                <Tooltip formatter={(value) => [`₪${value.toLocaleString()}`, 'הכנסות']} />
                <Bar dataKey="revenue" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Order Status Pie */}
        <Card className="border-slate-200/50 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-purple-600" />
              סטטוס הזמנות
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pieData.length > 0 ? (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, value }) => `${name}: ${value}`}
                    labelLine={false}
                  >
                    {pieData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-gray-400">אין נתונים</div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Alerts & Actions Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Low Stock Alert */}
        <Card className="border-red-200 bg-red-50/30 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-bold text-red-800 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                מוצרים במלאי נמוך ({lowStockProducts})
              </span>
              <Link to={createPageUrl('Products')} className="text-sm text-red-600 hover:underline flex items-center gap-1">
                צפה בכל <ChevronLeft className="w-4 h-4" />
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {products.filter(p => (p.stock_quantity || 0) < 100).slice(0, 4).map(p => (
              <div key={p.id} className="flex justify-between items-center py-2 border-b border-red-100 last:border-0">
                <span className="font-medium text-gray-800">{p.name}</span>
                <span className="text-red-600 font-bold">{p.stock_quantity || 0} {p.unit}</span>
              </div>
            ))}
            {lowStockProducts === 0 && (
              <p className="text-center text-gray-500 py-4">אין מוצרים במלאי נמוך 👍</p>
            )}
          </CardContent>
        </Card>

        {/* Pending Approval Routes */}
        <Card className="border-orange-200 bg-orange-50/30 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg font-bold text-orange-800 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <FileCheck className="w-5 h-5" />
                מסלולים ממתינים לאישור ({pendingApprovalRoutes.length})
              </span>
              <Link to={createPageUrl('Reports')} className="text-sm text-orange-600 hover:underline flex items-center gap-1">
                לדוחות <ChevronLeft className="w-4 h-4" />
              </Link>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pendingApprovalRoutes.slice(0, 4).map(route => (
              <div key={route.id} className="flex justify-between items-center py-2 border-b border-orange-100 last:border-0">
                <div>
                  <p className="font-medium text-gray-800">{route.route_name}</p>
                  <p className="text-xs text-gray-500">{route.driver_name} • {route.route_date}</p>
                </div>
                <span className="text-orange-600 font-bold">{route.stops?.length || 0} תחנות</span>
              </div>
            ))}
            {pendingApprovalRoutes.length === 0 && (
              <p className="text-center text-gray-500 py-4">אין מסלולים ממתינים ✓</p>
            )}
          </CardContent>
        </Card>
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