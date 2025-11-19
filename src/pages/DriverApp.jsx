import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Navigation, MapPin, Phone, Clock, CheckCircle, 
  AlertCircle, ExternalLink, Package, Truck 
} from 'lucide-react';
import { toast } from 'sonner';

export default function DriverApp() {
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    // Get current user
    base44.auth.me().then(user => {
      setCurrentUser(user);
    }).catch(() => {
      // If user not logged in, they can still use the app
    });
  }, []);

  const { data: routes = [] } = useQuery({
    queryKey: ['active-routes'],
    queryFn: () => base44.entities.Route.list('-created_date'),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const updateStopMutation = useMutation({
    mutationFn: async ({ routeId, stopIndex, updates }) => {
      const route = routes.find(r => r.id === routeId);
      const updatedStops = [...route.stops];
      updatedStops[stopIndex] = { ...updatedStops[stopIndex], ...updates };
      
      return base44.entities.Route.update(routeId, {
        stops: updatedStops
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['active-routes'] });
      toast.success('הסטטוס עודכן בהצלחה');
    },
  });

  const updateRouteStatusMutation = useMutation({
    mutationFn: ({ routeId, status }) => {
      return base44.entities.Route.update(routeId, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['active-routes'] });
      toast.success('סטטוס המסלול עודכן');
    },
  });

  // Filter routes for today and active
  const todayRoutes = routes.filter(r => 
    r.route_date === new Date().toISOString().split('T')[0] &&
    ['מתוכנן', 'פעיל'].includes(r.status)
  );

  const activeRoute = selectedRoute || todayRoutes[0];

  const updateStopStatus = (stopIndex, status, notes = '') => {
    if (!activeRoute) return;

    const now = new Date();
    updateStopMutation.mutate({
      routeId: activeRoute.id,
      stopIndex,
      updates: {
        status,
        delivery_time: now.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }),
        notes
      }
    });
  };

  const startRoute = () => {
    if (!activeRoute) return;
    updateRouteStatusMutation.mutate({
      routeId: activeRoute.id,
      status: 'פעיל'
    });
    
    // Update first stop to "בדרך"
    if (activeRoute.stops?.length > 0) {
      updateStopStatus(0, 'בדרך');
    }
  };

  const completeRoute = () => {
    if (!activeRoute) return;
    updateRouteStatusMutation.mutate({
      routeId: activeRoute.id,
      status: 'הושלם'
    });
  };

  const openInWaze = (address) => {
    const wazeUrl = `https://waze.com/ul?q=${encodeURIComponent(address)}`;
    window.open(wazeUrl, '_blank');
  };

  const callCustomer = (phone) => {
    window.location.href = `tel:${phone}`;
  };

  const currentStopIndex = activeRoute?.stops?.findIndex(s => 
    ['ממתין', 'בדרך'].includes(s.status)
  ) || 0;

  const currentStop = activeRoute?.stops?.[currentStopIndex];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-green-50">
      {/* Mobile-First Header */}
      <div className="bg-gradient-to-r from-blue-600 to-green-600 text-white p-4 shadow-lg">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            <div className="bg-white/20 p-2 rounded-lg">
              <Truck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold">אפליקציית נהג</h1>
              <p className="text-sm text-blue-100">
                {currentUser?.full_name || 'שלום נהג'}
              </p>
            </div>
          </div>

          {/* Route Selector */}
          {todayRoutes.length > 1 && (
            <Select
              value={activeRoute?.id || ''}
              onValueChange={(value) => setSelectedRoute(routes.find(r => r.id === value))}
            >
              <SelectTrigger className="bg-white/20 text-white border-white/30">
                <SelectValue placeholder="בחר מסלול" />
              </SelectTrigger>
              <SelectContent>
                {todayRoutes.map(r => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.route_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {activeRoute ? (
          <>
            {/* Route Info Card */}
            <Card>
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <div>
                    <h2 className="font-bold text-lg">{activeRoute.route_name}</h2>
                    <p className="text-sm text-gray-500">{activeRoute.route_date}</p>
                  </div>
                  <Badge className={
                    activeRoute.status === 'פעיל' ? 'bg-green-100 text-green-700' : 
                    'bg-blue-100 text-blue-700'
                  }>
                    {activeRoute.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-3 gap-3 text-sm">
                  <div className="bg-blue-50 p-2 rounded-lg text-center">
                    <p className="text-xs text-gray-500">תחנות</p>
                    <p className="font-bold text-blue-600">
                      {activeRoute.stops?.filter(s => s.status === 'נמסר').length || 0}/{activeRoute.stops?.length || 0}
                    </p>
                  </div>
                  <div className="bg-green-50 p-2 rounded-lg text-center">
                    <p className="text-xs text-gray-500">זמן</p>
                    <p className="font-bold text-green-600">{activeRoute.estimated_duration || 0} דק׳</p>
                  </div>
                  <div className="bg-purple-50 p-2 rounded-lg text-center">
                    <p className="text-xs text-gray-500">משקל</p>
                    <p className="font-bold text-purple-600">{activeRoute.total_weight || 0} ק״ג</p>
                  </div>
                </div>

                {activeRoute.status === 'מתוכנן' && (
                  <Button 
                    onClick={startRoute}
                    className="w-full mt-3 bg-green-600 hover:bg-green-700"
                  >
                    <Navigation className="w-4 h-4 ml-2" />
                    התחל מסלול
                  </Button>
                )}

                {activeRoute.status === 'פעיל' && (
                  <Button 
                    onClick={completeRoute}
                    variant="outline"
                    className="w-full mt-3"
                  >
                    <CheckCircle className="w-4 h-4 ml-2" />
                    סיים מסלול
                  </Button>
                )}
              </CardContent>
            </Card>

            {/* Current Stop */}
            {currentStop && activeRoute.status === 'פעיל' && (
              <Card className="border-2 border-blue-500">
                <CardHeader className="bg-blue-50">
                  <CardTitle className="flex items-center gap-2 text-blue-900">
                    <MapPin className="w-5 h-5" />
                    תחנה נוכחית - #{currentStopIndex + 1}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-4 space-y-4">
                  <div>
                    <h3 className="font-bold text-lg">{currentStop.customer_name}</h3>
                    {currentStop.branch_name && (
                      <p className="text-sm font-medium text-blue-600">סניף: {currentStop.branch_name}</p>
                    )}
                    <p className="text-gray-600">{currentStop.address}</p>
                    {currentStop.boxes_planned && (
                      <p className="text-sm text-gray-500 mt-1">קרטונים: {currentStop.boxes_planned}</p>
                    )}
                    {currentStop.estimated_arrival && (
                      <div className="flex items-center gap-2 text-sm text-gray-500 mt-1">
                        <Clock className="w-4 h-4" />
                        <span>הגעה משוערת: {currentStop.estimated_arrival}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button
                      onClick={() => openInWaze(currentStop.address)}
                      className="flex-1 bg-blue-500 hover:bg-blue-600"
                    >
                      <ExternalLink className="w-4 h-4 ml-1" />
                      נווט
                    </Button>
                    <Button
                      onClick={() => callCustomer('050-0000000')}
                      variant="outline"
                      className="flex-1"
                    >
                      <Phone className="w-4 h-4 ml-1" />
                      התקשר
                    </Button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      onClick={() => updateStopStatus(currentStopIndex, 'נמסר')}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <CheckCircle className="w-4 h-4 ml-1" />
                      נמסר
                    </Button>
                    <Button
                      onClick={() => {
                        const notes = prompt('פרט את הבעיה:');
                        if (notes) updateStopStatus(currentStopIndex, 'תקלה', notes);
                      }}
                      variant="destructive"
                    >
                      <AlertCircle className="w-4 h-4 ml-1" />
                      תקלה
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* All Stops */}
            <Card>
              <CardHeader>
                <CardTitle>כל התחנות</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                <div className="space-y-3">
                  {activeRoute.stops?.map((stop, index) => {
                    const isCurrent = index === currentStopIndex;
                    const statusConfig = {
                      'נמסר': { color: 'bg-green-500', icon: CheckCircle },
                      'תקלה': { color: 'bg-red-500', icon: AlertCircle },
                      'בדרך': { color: 'bg-blue-500', icon: Navigation },
                      'ממתין': { color: 'bg-gray-400', icon: Clock },
                    };
                    const config = statusConfig[stop.status] || statusConfig['ממתין'];
                    const StatusIcon = config.icon;

                    return (
                      <div 
                        key={index}
                        className={`p-3 border rounded-lg ${isCurrent ? 'border-blue-500 bg-blue-50' : ''}`}
                      >
                        <div className="flex gap-3">
                          <div className={`w-10 h-10 rounded-full ${config.color} text-white flex items-center justify-center font-bold flex-shrink-0`}>
                            {index + 1}
                          </div>
                          <div className="flex-1">
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-medium">{stop.customer_name}</p>
                                {stop.branch_name && (
                                  <p className="text-xs font-medium text-blue-600">סניף: {stop.branch_name}</p>
                                )}
                                <p className="text-sm text-gray-500">{stop.address}</p>
                                {stop.boxes_planned && (
                                  <p className="text-xs text-gray-500">קרטונים: {stop.boxes_planned}</p>
                                )}
                              </div>
                              <div className="flex items-center gap-1 text-sm">
                                <StatusIcon className="w-4 h-4" />
                                <span>{stop.status}</span>
                              </div>
                            </div>
                            {stop.delivery_time && (
                              <p className="text-xs text-gray-400 mt-1">
                                נמסר ב-{stop.delivery_time}
                              </p>
                            )}
                            {stop.notes && (
                              <p className="text-xs text-red-600 mt-1">
                                הערה: {stop.notes}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <Card>
            <CardContent className="p-12 text-center">
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">אין מסלולים פעילים להיום</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}