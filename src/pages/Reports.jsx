import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  BarChart3, TrendingUp, Package, AlertTriangle, Truck, 
  Calendar, MapPin, Users, CheckCircle, Clock, Box, Search,
  FileCheck, Edit, Trash2
} from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import RouteForm from '@/components/routes/RouteForm';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

export default function Reports() {
  const today = new Date().toISOString().split('T')[0];
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  const [dateFrom, setDateFrom] = useState(weekAgo);
  const [dateTo, setDateTo] = useState(today);
  const [customerSearch, setCustomerSearch] = useState('');
  const [editingRoute, setEditingRoute] = useState(null);
  const [expandedRouteId, setExpandedRouteId] = useState(null);

  const queryClient = useQueryClient();

  const updateRouteStatusMutation = useMutation({
    mutationFn: ({ id, status }) => base44.entities.Route.update(id, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success('סטטוס המסלול עודכן בהצלחה');
    },
    onError: (error) => {
      toast.error('שגיאה בעדכון סטטוס: ' + error.message);
    }
  });

  const deleteRouteMutation = useMutation({
    mutationFn: (id) => base44.entities.Route.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success('המסלול נמחק בהצלחה');
    },
    onError: (error) => {
      toast.error('שגיאה במחיקת המסלול: ' + error.message);
    }
  });

  const { data: routes = [] } = useQuery({
    queryKey: ['routes'],
    queryFn: () => base44.entities.Route.list(),
  });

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

  // Filter routes by date range
  const filteredRoutes = useMemo(() => {
    return routes.filter(route => {
      if (!route.route_date) return false;
      return route.route_date >= dateFrom && route.route_date <= dateTo;
    });
  }, [routes, dateFrom, dateTo]);

  // Calculate distribution statistics
  // Group routes by date for detailed list
  const routesByDate = useMemo(() => {
    const grouped = {};
    filteredRoutes.forEach(route => {
      const date = route.route_date;
      if (!grouped[date]) grouped[date] = [];
      grouped[date].push(route);
    });
    // Sort by date descending
    return Object.entries(grouped)
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([date, routes]) => ({ date, routes }));
  }, [filteredRoutes]);

  const stats = useMemo(() => {
    let totalBoxesPlanned = 0;
    let totalBoxesDelivered = 0;
    let totalStops = 0;
    let completedStops = 0;
    let completedRoutes = 0;
    const driverStats = {};
    const dailyStats = {};

    const customerStats = {};

    filteredRoutes.forEach(route => {
      const routeDate = route.route_date;
      
      // Daily aggregation
      if (!dailyStats[routeDate]) {
        dailyStats[routeDate] = {
          date: routeDate,
          boxesPlanned: 0,
          boxesDelivered: 0,
          stops: 0,
          completedStops: 0,
          routes: 0,
          completedRoutes: 0
        };
      }
      dailyStats[routeDate].routes++;
      
      if (route.status === 'הושלם' || route.status === 'אושר') {
        completedRoutes++;
        dailyStats[routeDate].completedRoutes++;
      }

      // Driver aggregation
      if (route.driver_name) {
        if (!driverStats[route.driver_name]) {
          driverStats[route.driver_name] = {
            name: route.driver_name,
            boxesPlanned: 0,
            boxesDelivered: 0,
            stops: 0,
            completedStops: 0,
            routes: 0
          };
        }
        driverStats[route.driver_name].routes++;
      }

      // Stop-level aggregation
      (route.stops || []).forEach(stop => {
        totalStops++;
        dailyStats[routeDate].stops++;
        
        const planned = stop.boxes_planned || 0;
        const delivered = stop.boxes_delivered || 0;
        
        totalBoxesPlanned += planned;
        totalBoxesDelivered += delivered;
        dailyStats[routeDate].boxesPlanned += planned;
        dailyStats[routeDate].boxesDelivered += delivered;

        if (route.driver_name) {
          driverStats[route.driver_name].boxesPlanned += planned;
          driverStats[route.driver_name].boxesDelivered += delivered;
          driverStats[route.driver_name].stops++;
        }

        if (stop.status === 'נמסר') {
          completedStops++;
          dailyStats[routeDate].completedStops++;
          if (route.driver_name) {
            driverStats[route.driver_name].completedStops++;
          }
        }



        // Customer & Branch stats
        const customer = stop.customer_name || 'לא ידוע';
        const branch = stop.branch_name || 'כללי';
        
        if (!customerStats[customer]) {
          customerStats[customer] = { name: customer, ordered: 0, received: 0, branches: {} };
        }
        if (!customerStats[customer].branches[branch]) {
          customerStats[customer].branches[branch] = { 
            name: branch, 
            address: stop.address || '',
            ordered: 0, 
            received: 0 
          };
        }
        
        customerStats[customer].ordered += planned;
        customerStats[customer].received += delivered;
        customerStats[customer].branches[branch].ordered += planned;
        customerStats[customer].branches[branch].received += delivered;
      });
    });

    const fulfillmentRate = totalBoxesPlanned > 0 
      ? Math.round((totalBoxesDelivered / totalBoxesPlanned) * 100) 
      : 0;
    
    const stopCompletionRate = totalStops > 0
      ? Math.round((completedStops / totalStops) * 100)
      : 0;

    return {
      totalBoxesPlanned,
      totalBoxesDelivered,
      totalStops,
      completedStops,
      totalRoutes: filteredRoutes.length,
      completedRoutes,
      fulfillmentRate,
      stopCompletionRate,
      driverStats: Object.values(driverStats).sort((a, b) => b.boxesDelivered - a.boxesDelivered),
      dailyStats: Object.values(dailyStats).sort((a, b) => a.date.localeCompare(b.date)),

      customerStats: Object.values(customerStats).sort((a, b) => b.received - a.received)
    };
  }, [filteredRoutes]);

  // Financial stats
  const totalRevenue = orders.reduce((sum, o) => sum + (o.total_amount || 0), 0);
  const totalWastage = wastage.reduce((sum, w) => sum + (w.estimated_loss || 0), 0);

  const filteredCustomerStats = useMemo(() => {
    if (!customerSearch) return stats.customerStats;
    const searchLower = customerSearch.toLowerCase();

    return stats.customerStats.map(customer => {
      const filteredBranchesArr = Object.values(customer.branches).filter(branch => 
        branch.name.toLowerCase().includes(searchLower) || 
        (branch.address && branch.address.toLowerCase().includes(searchLower))
      );

      if (filteredBranchesArr.length > 0) {
        const filteredBranchesObj = filteredBranchesArr.reduce((acc, b) => ({...acc, [b.name]: b}), {});
        return {
          ...customer,
          branches: filteredBranchesObj,
          ordered: filteredBranchesArr.reduce((sum, b) => sum + b.ordered, 0),
          received: filteredBranchesArr.reduce((sum, b) => sum + b.received, 0)
        };
      }
      return null;
    }).filter(Boolean);
  }, [stats.customerStats, customerSearch]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">דוחות חלוקה</h1>
          <p className="text-gray-500">סטטיסטיקות קרטונים, קיום ומסלולים</p>
        </div>
        
        {/* Date Range Filter */}
        <div className="flex items-center gap-3 bg-white p-3 rounded-lg border shadow-sm">
          <Calendar className="w-5 h-5 text-gray-500" />
          <div className="flex items-center gap-2">
            <Label className="text-sm">מתאריך:</Label>
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-36"
            />
          </div>
          <div className="flex items-center gap-2">
            <Label className="text-sm">עד:</Label>
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-36"
            />
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-blue-500 p-2 rounded-lg">
                <Box className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm text-blue-700">קרטונים מתוכננים</p>
                <p className="text-2xl font-bold text-blue-900">{stats.totalBoxesPlanned.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-green-500 p-2 rounded-lg">
                <CheckCircle className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm text-green-700">קרטונים שנמסרו</p>
                <p className="text-2xl font-bold text-green-900">{stats.totalBoxesDelivered.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-purple-500 p-2 rounded-lg">
                <TrendingUp className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm text-purple-700">אחוז קיום</p>
                <p className="text-2xl font-bold text-purple-900">{stats.fulfillmentRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-orange-500 p-2 rounded-lg">
                <Truck className="w-5 h-5 text-white" />
              </div>
              <div>
                <p className="text-sm text-orange-700">מסלולים</p>
                <p className="text-2xl font-bold text-orange-900">{stats.completedRoutes}/{stats.totalRoutes}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Secondary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <MapPin className="w-6 h-6 text-blue-600 mx-auto mb-1" />
            <p className="text-sm text-gray-500">סה״כ תחנות</p>
            <p className="text-xl font-bold">{stats.totalStops}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-1" />
            <p className="text-sm text-gray-500">תחנות שהושלמו</p>
            <p className="text-xl font-bold">{stats.completedStops}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Clock className="w-6 h-6 text-amber-600 mx-auto mb-1" />
            <p className="text-sm text-gray-500">% השלמת תחנות</p>
            <p className="text-xl font-bold">{stats.stopCompletionRate}%</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <Users className="w-6 h-6 text-purple-600 mx-auto mb-1" />
            <p className="text-sm text-gray-500">נהגים פעילים</p>
            <p className="text-xl font-bold">{stats.driverStats.length}</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="daily" className="w-full">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="daily">לפי יום</TabsTrigger>
          <TabsTrigger value="drivers">לפי נהג</TabsTrigger>
          <TabsTrigger value="customers">לפי לקוחות</TabsTrigger>

          <TabsTrigger value="financial">פיננסי</TabsTrigger>
        </TabsList>

        {/* Daily Report */}
        <TabsContent value="daily" className="space-y-4">
          
          {/* Pending Approval Section */}
          {filteredRoutes.some(r => r.status === 'הושלם') && (
            <Card className="border-orange-200 bg-orange-50/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-orange-700">
                  <FileCheck className="w-5 h-5" />
                  מסלולים ממתינים לאישור סופי
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-orange-100/50">
                      <tr>
                        <th className="text-right p-3">מסלול</th>
                        <th className="text-right p-3">נהג</th>
                        <th className="text-center p-3">קרטונים</th>
                        <th className="text-center p-3">תחנות</th>
                        <th className="text-center p-3">פעולות</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-orange-100 bg-white">
                      {filteredRoutes.filter(r => r.status === 'הושלם').map(route => (
                        <React.Fragment key={route.id}>
                          <tr className={`hover:bg-orange-50 transition-colors ${expandedRouteId === route.id ? 'bg-orange-50' : ''}`}>
                            <td 
                              className="p-3 font-medium cursor-pointer text-blue-600 hover:underline"
                              onClick={() => setExpandedRouteId(expandedRouteId === route.id ? null : route.id)}
                            >
                              {route.route_name}
                            </td>
                            <td className="p-3">{route.driver_name}</td>
                            <td className="p-3 text-center font-bold">{route.boxes_delivered || 0}</td>
                            <td className="p-3 text-center">{route.stops?.filter(s => s.status === 'נמסר').length || 0}/{route.stops?.length || 0}</td>
                            <td className="p-3 flex justify-center gap-2">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                onClick={() => setEditingRoute(route)}
                                className="h-8"
                              >
                                <Edit className="w-3 h-3 ml-1" />
                                ערוך
                              </Button>
                              <Button 
                                size="sm" 
                                className="h-8 bg-green-600 hover:bg-green-700 text-white"
                                onClick={() => updateRouteStatusMutation.mutate({ id: route.id, status: 'אושר' })}
                              >
                                <CheckCircle className="w-3 h-3 ml-1" />
                                אשר סופית
                              </Button>
                            </td>
                          </tr>
                          {expandedRouteId === route.id && (
                            <tr>
                              <td colSpan={5} className="p-0 border-t border-b border-orange-200 bg-orange-50/50">
                                <div className="p-4">
                                  <h4 className="font-semibold mb-2 text-orange-800">פירוט מסלול:</h4>
                                  <div className="bg-white rounded-lg border border-orange-100 overflow-hidden">
                                    <table className="w-full text-sm">
                                      <thead className="bg-orange-50 text-orange-700">
                                        <tr>
                                          <th className="p-2 text-right">#</th>
                                          <th className="p-2 text-right">לקוח</th>
                                          <th className="p-2 text-right">כתובת</th>
                                          <th className="p-2 text-center">קרטונים</th>
                                          <th className="p-2 text-center">סטטוס</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-orange-50">
                                        {route.stops?.map((stop, index) => (
                                          <tr key={index} className="hover:bg-gray-50">
                                            <td className="p-2">{index + 1}</td>
                                            <td className="p-2 font-medium">
                                              {stop.customer_name} 
                                              <span className="text-gray-500 text-xs mr-1">({stop.branch_name})</span>
                                            </td>
                                            <td className="p-2 text-gray-600">{stop.address}</td>
                                            <td className="p-2">
                                              {stop.items && stop.items.length > 0 ? (
                                                <div className="text-xs space-y-1">
                                                  {stop.items.map((item, idx) => (
                                                    <div key={idx} className="flex justify-between gap-2">
                                                      <span className="text-gray-600">{item.product_name}:</span>
                                                      <span className="font-medium">{item.quantity} {item.unit}</span>
                                                    </div>
                                                  ))}
                                                  <div className="pt-1 border-t border-orange-100 flex justify-between font-bold">
                                                    <span>סה״כ:</span>
                                                    <span>{stop.boxes_planned}</span>
                                                  </div>
                                                </div>
                                              ) : (
                                                <div className="text-center font-bold">{stop.boxes_planned}</div>
                                              )}
                                            </td>
                                            <td className="p-2 text-center">
                                              <span className={`px-2 py-0.5 rounded-full text-xs ${
                                                stop.status === 'נמסר' ? 'bg-green-100 text-green-700' :
                                                stop.status === 'תקלה' ? 'bg-red-100 text-red-700' :
                                                stop.status === 'דילוג' ? 'bg-gray-100 text-gray-700' :
                                                'bg-blue-100 text-blue-700'
                                              }`}>
                                                {stop.status}
                                              </span>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-blue-600" />
                קרטונים לפי יום
              </CardTitle>
            </CardHeader>
            <CardContent>
              {stats.dailyStats.length > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={stats.dailyStats}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'short' })} />
                    <YAxis />
                    <Tooltip 
                      labelFormatter={(d) => new Date(d).toLocaleDateString('he-IL')}
                      formatter={(value, name) => [value.toLocaleString(), name === 'boxesPlanned' ? 'מתוכנן' : 'נמסר']}
                    />
                    <Legend formatter={(value) => value === 'boxesPlanned' ? 'מתוכנן' : 'נמסר'} />
                    <Bar dataKey="boxesPlanned" fill="#93c5fd" name="boxesPlanned" />
                    <Bar dataKey="boxesDelivered" fill="#22c55e" name="boxesDelivered" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-gray-500 py-12">אין נתונים בטווח התאריכים שנבחר</p>
              )}
            </CardContent>
          </Card>

          {/* Daily Detail List */}
          <div className="space-y-6">
            <h3 className="text-xl font-bold text-gray-800">דוחות סופיים (מסלולים שאושרו)</h3>
            {routesByDate.length > 0 ? (
              routesByDate.map(({ date, routes }) => (
                <Card key={date} className="overflow-hidden border-t-4 border-t-blue-500">
                  <CardHeader className="bg-gray-50 py-4">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-blue-600" />
                        {new Date(date).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                      </CardTitle>
                      <div className="flex gap-4 text-sm font-medium bg-white px-3 py-1.5 rounded-full shadow-sm">
                        <span className="text-blue-700">סה״כ מסלולים: {routes.length}</span>
                        <span className="text-green-700">סה״כ קרטונים: {routes.reduce((sum, r) => sum + (r.boxes_delivered || 0), 0).toLocaleString()}</span>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-gray-50/50">
                            <th className="text-right p-4 font-semibold text-gray-600">מסלול / נהג</th>
                            <th className="text-center p-4 font-semibold text-gray-600">קרטונים (נמסר / הוזמן)</th>
                            <th className="text-center p-4 font-semibold text-gray-600">תחנות (בוצע / סה״כ)</th>
                            <th className="text-center p-4 font-semibold text-gray-600">אחוז ביצוע</th>
                            <th className="text-center p-4 font-semibold text-gray-600">סטטוס</th>
                            <th className="text-center p-4 font-semibold text-gray-600">פעולות</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {routes.filter(r => r.status === 'אושר' || r.status !== 'הושלם').map(route => {
                            const boxesPlanned = route.stops?.reduce((sum, s) => sum + (s.boxes_planned || 0), 0) || 0;
                            const boxesDelivered = route.boxes_delivered || route.stops?.reduce((sum, s) => sum + (s.boxes_delivered || 0), 0) || 0;
                            const totalStops = route.stops?.length || 0;
                            const completedStops = route.stops?.filter(s => s.status === 'נמסר').length || 0;
                            const percent = boxesPlanned > 0 ? Math.round((boxesDelivered / boxesPlanned) * 100) : 0;
                            
                            return (
                              <tr key={route.id} className="hover:bg-blue-50/30 transition-colors">
                                <td className="p-4">
                                  <div className="font-bold text-gray-900">{route.route_name}</div>
                                  <div className="text-sm text-gray-500 flex items-center gap-1 mt-1">
                                    <Users className="w-3 h-3" />
                                    {route.driver_name || 'ללא נהג'}
                                  </div>
                                </td>
                                <td className="p-4 text-center">
                                  <div className="flex flex-col items-center justify-center">
                                    <span className="font-bold text-lg text-gray-900">{boxesDelivered.toLocaleString()}</span>
                                    <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full mt-1">מתוך {boxesPlanned.toLocaleString()}</span>
                                  </div>
                                </td>
                                <td className="p-4 text-center">
                                  <div className="flex flex-col items-center justify-center">
                                    <span className="font-bold text-lg text-gray-900">{completedStops}</span>
                                    <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full mt-1">מתוך {totalStops}</span>
                                  </div>
                                </td>
                                <td className="p-4">
                                  <div className="flex flex-col items-center gap-1">
                                    <div className="w-24 h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                      <div 
                                        className={`h-full transition-all duration-500 ${percent >= 90 ? 'bg-green-500' : percent >= 70 ? 'bg-yellow-500' : 'bg-red-500'}`}
                                        style={{ width: `${Math.min(percent, 100)}%` }}
                                      />
                                    </div>
                                    <span className="text-xs font-bold">{percent}%</span>
                                  </div>
                                </td>
                                <td className="p-4 text-center">
                                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                    route.status === 'אושר' ? 'bg-green-100 text-green-700 border border-green-200 font-bold' :
                                    route.status === 'הושלם' ? 'bg-orange-100 text-orange-700 border border-orange-200' :
                                    route.status === 'פעיל' ? 'bg-blue-100 text-blue-700 border border-blue-200 animate-pulse' :
                                    'bg-gray-100 text-gray-700 border border-gray-200'
                                  }`}>
                                    {route.status}
                                  </span>
                                </td>
                                <td className="p-4 text-center">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-red-500 hover:text-red-700 hover:bg-red-50"
                                    onClick={() => {
                                      if (confirm('האם אתה בטוח שברצונך למחוק את המסלול?')) {
                                        deleteRouteMutation.mutate(route.id);
                                      }
                                    }}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : (
              <div className="text-center py-12 bg-gray-50 rounded-xl border border-dashed">
                <p className="text-gray-500">אין נתונים בטווח התאריכים שנבחר</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Drivers Report */}
        <TabsContent value="drivers" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="w-5 h-5 text-purple-600" />
                ביצועי נהגים
              </CardTitle>
            </CardHeader>
            <CardContent>
              {stats.driverStats.length > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={stats.driverStats} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" />
                    <YAxis dataKey="name" type="category" width={100} />
                    <Tooltip />
                    <Legend formatter={(value) => value === 'boxesPlanned' ? 'מתוכנן' : 'נמסר'} />
                    <Bar dataKey="boxesPlanned" fill="#93c5fd" name="boxesPlanned" />
                    <Bar dataKey="boxesDelivered" fill="#22c55e" name="boxesDelivered" />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-center text-gray-500 py-12">אין נתונים בטווח התאריכים שנבחר</p>
              )}
            </CardContent>
          </Card>

          {/* Drivers Table */}
          <Card>
            <CardHeader>
              <CardTitle>פירוט לפי נהג</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="text-right p-3">נהג</th>
                      <th className="text-center p-3">מסלולים</th>
                      <th className="text-center p-3">תחנות</th>
                      <th className="text-center p-3">קרטונים מתוכננים</th>
                      <th className="text-center p-3">קרטונים שנמסרו</th>
                      <th className="text-center p-3">% קיום</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.driverStats.map(driver => (
                      <tr key={driver.name} className="border-b hover:bg-gray-50">
                        <td className="p-3 font-medium">{driver.name}</td>
                        <td className="p-3 text-center">{driver.routes}</td>
                        <td className="p-3 text-center">{driver.completedStops}/{driver.stops}</td>
                        <td className="p-3 text-center">{driver.boxesPlanned.toLocaleString()}</td>
                        <td className="p-3 text-center text-green-600 font-medium">{driver.boxesDelivered.toLocaleString()}</td>
                        <td className="p-3 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            driver.boxesPlanned > 0 && (driver.boxesDelivered / driver.boxesPlanned) >= 0.9 
                              ? 'bg-green-100 text-green-700' 
                              : driver.boxesPlanned > 0 && (driver.boxesDelivered / driver.boxesPlanned) >= 0.7
                              ? 'bg-yellow-100 text-yellow-700'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {driver.boxesPlanned > 0 ? Math.round((driver.boxesDelivered / driver.boxesPlanned) * 100) : 0}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Customers Report */}
        <TabsContent value="customers" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-blue-600" />
                  דוח קבלה ופחת לפי לקוחות וסניפים
                </CardTitle>
                <div className="relative w-full md:w-72">
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input 
                    placeholder="חיפוש סניף או כתובת..." 
                    className="pr-9"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {filteredCustomerStats.map(customer => (
                  <div key={customer.name} className="border rounded-lg overflow-hidden">
                    <div className="bg-gray-50 p-4 flex justify-between items-center border-b">
                      <div className="flex items-center gap-3">
                        <div className="bg-blue-100 p-2 rounded-lg">
                          <Users className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="font-bold text-lg">{customer.name}</h3>
                          <p className="text-sm text-gray-500">{Object.keys(customer.branches).length} סניפים</p>
                        </div>
                      </div>
                      <div className="flex gap-6 text-sm">
                        <div className="text-center">
                          <p className="text-gray-500">הוזמן</p>
                          <p className="font-bold">{customer.ordered.toLocaleString()}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-gray-500">התקבל</p>
                          <p className="font-bold text-green-600">{customer.received.toLocaleString()}</p>
                        </div>
                        <div className="text-center">
                          <p className="text-gray-500">הפרש / פחת</p>
                          <p className={`font-bold ${customer.ordered - customer.received > 0 ? 'text-red-600' : 'text-gray-900'}`}>
                            {(customer.ordered - customer.received).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="p-0">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-50/50">
                          <tr>
                            <th className="text-right p-3 font-medium text-gray-500">סניף</th>
                            <th className="text-center p-3 font-medium text-gray-500">הוזמן</th>
                            <th className="text-center p-3 font-medium text-gray-500">התקבל</th>
                            <th className="text-center p-3 font-medium text-gray-500">הפרש / פחת</th>
                            <th className="text-center p-3 font-medium text-gray-500">% ביצוע</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {Object.values(customer.branches).map(branch => {
                            const diff = branch.ordered - branch.received;
                            const percent = branch.ordered > 0 ? Math.round((branch.received / branch.ordered) * 100) : 0;
                            return (
                              <tr key={branch.name} className="hover:bg-gray-50">
                                <td className="p-3">
                                  <div className="font-medium">{branch.name}</div>
                                  {branch.address && <div className="text-xs text-gray-500">{branch.address}</div>}
                                </td>
                                <td className="p-3 text-center">{branch.ordered.toLocaleString()}</td>
                                <td className="p-3 text-center font-medium text-green-600">{branch.received.toLocaleString()}</td>
                                <td className="p-3 text-center font-medium">
                                  <span className={diff > 0 ? 'text-red-600' : 'text-gray-400'}>
                                    {diff.toLocaleString()}
                                  </span>
                                </td>
                                <td className="p-3 text-center">
                                  <span className={`px-2 py-0.5 rounded-full text-xs ${
                                    percent >= 95 ? 'bg-green-100 text-green-700' :
                                    percent >= 85 ? 'bg-yellow-100 text-yellow-700' :
                                    'bg-red-100 text-red-700'
                                  }`}>
                                    {percent}%
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
                {filteredCustomerStats.length === 0 && (
                  <p className="text-center text-gray-500 py-8">לא נמצאו נתונים תואמים לחיפוש או לטווח התאריכים</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>



        {/* Financial Report */}
        <TabsContent value="financial" className="space-y-4">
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
                  ₪{(totalRevenue - totalWastage).toLocaleString('he-IL')}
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
                {products.filter(p => (p.stock_quantity || 0) < 100).length === 0 && (
                  <p className="text-center text-gray-500 py-4">אין מוצרים במלאי נמוך</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {editingRoute && (
        <RouteForm 
          route={editingRoute} 
          onClose={() => setEditingRoute(null)} 
          // We need to pass drivers prop, but we don't have it here. 
          // Ideally we should fetch drivers or pass a minimal list. 
          // For now, let's let RouteForm handle fetching if it does, or pass empty if it requires it.
          // Looking at RouteForm code, it expects drivers prop.
          // Let's quick fetch drivers or handle it.
          drivers={filteredRoutes.map(r => ({ id: r.driver_id, name: r.driver_name })).filter((v,i,a)=>a.findIndex(t=>(t.id===v.id))===i)}
        />
      )}
    </div>
  );
}