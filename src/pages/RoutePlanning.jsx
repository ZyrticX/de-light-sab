import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  MapPin, Truck, Clock, Route as RouteIcon, Zap, 
  ExternalLink, CheckCircle, AlertCircle, Navigation, Edit, Trash2, Map, List 
} from 'lucide-react';
import { toast } from 'sonner';
import RouteMap from '../components/routes/RouteMap';
import EditableRouteMap from '../components/routes/EditableRouteMap';
import DynamicOptimizeButton from '../components/routes/DynamicOptimizeButton';
import SmartVRPButton from '../components/routes/SmartVRPButton';
import RouteForm from '../components/routes/RouteForm';

export default function RoutePlanning() {
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingRoute, setEditingRoute] = useState(null);
  const [isEditingStops, setIsEditingStops] = useState(false);
  const queryClient = useQueryClient();

  const { data: routes = [], isLoading } = useQuery({
    queryKey: ['routes'],
    queryFn: () => base44.entities.Route.list('-created_date'),
  });

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const visibleRoutes = routes.filter(r => r.status !== 'הושלם' && r.status !== 'אושר');

  const deleteRouteMutation = useMutation({
    mutationFn: (id) => base44.entities.Route.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success('המסלול נמחק בהצלחה');
    },
  });

  const updateRouteStopsMutation = useMutation({
    mutationFn: ({ routeId, stops }) => base44.entities.Route.update(routeId, { stops }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success('סדר התחנות עודכן בהצלחה');
      setIsEditingStops(false);
    },
    onError: (error) => {
      toast.error('שגיאה בעדכון: ' + error.message);
    },
  });

  const handleSaveStopsOrder = (newStops) => {
    if (selectedRoute) {
      updateRouteStopsMutation.mutate({ routeId: selectedRoute.id, stops: newStops });
      // Update selected route locally for immediate feedback
      setSelectedRoute({ ...selectedRoute, stops: newStops });
    }
  };

  const sendRouteToDriver = (route) => {
    if (!route.stops || route.stops.length === 0) {
      toast.error('אין תחנות במסלול');
      return;
    }

    const driver = drivers.find(d => d.id === route.driver_id);
    const phone = driver?.phone?.replace(/[^\d]/g, '');
    
    if (!phone) {
      toast.error('אין מספר טלפון לנהג');
      return;
    }

    // Sort stops by stop_number if available, otherwise use array order
    const sortedStops = [...route.stops].sort((a, b) => 
      (a.stop_number || 0) - (b.stop_number || 0)
    );

    let message = `🚚 *סידור קו - ${route.route_name}*\n\n`;
    message += `📍 *נקודת יציאה:* ${route.loading_point?.replace(/_/g, ' ')}\n`;
    message += `⏰ *שעת יציאה:* ${route.start_time}\n`;
    message += `📦 *קרטונים:* ${route.boxes_loaded || 0}\n\n`;
    message += `*תחנות (${sortedStops.length}):*\n\n`;
    
    sortedStops.forEach((stop, index) => {
      message += `${index + 1}. *${stop.customer_name}*\n`;
      if (stop.branch_name) message += `   סניף: ${stop.branch_name}\n`;
      message += `   📍 ${stop.address}\n`;
      if (stop.phone) message += `   📞 ${stop.phone}\n`;
      if (stop.boxes_planned) message += `   📦 ${stop.boxes_planned} קרטונים\n`;
      if (stop.estimated_arrival) message += `   ⏰ ${stop.estimated_arrival}\n`;
      message += `\n`;
    });

    const whatsappUrl = `https://wa.me/972${phone}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');
    toast.success('נפתח בווצאפ');
  };

  const statusColors = {
    'מתוכנן': 'bg-blue-100 text-blue-700',
    'פעיל': 'bg-green-100 text-green-700',
    'הושלם': 'bg-gray-100 text-gray-700',
    'בוטל': 'bg-red-100 text-red-700',
  };

  const stopStatusIcons = {
    'ממתין': Clock,
    'בדרך': Navigation,
    'נמסר': CheckCircle,
    'תקלה': AlertCircle,
    'דילוג': AlertCircle,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">תכנון מסלולים</h1>
          <p className="text-gray-500 mt-1">{routes.length} מסלולים במערכת</p>
        </div>
        <div className="flex gap-2">
              <DynamicOptimizeButton />
              <SmartVRPButton />
            </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-blue-100 p-2 rounded-lg">
                <RouteIcon className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">מסלולים היום</p>
                <p className="text-2xl font-bold">
                  {routes.filter(r => r.route_date === new Date().toISOString().split('T')[0]).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-green-100 p-2 rounded-lg">
                <Truck className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">נהגים פעילים</p>
                <p className="text-2xl font-bold">
                  {routes.filter(r => r.status === 'פעיל').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-purple-100 p-2 rounded-lg">
                <MapPin className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">תחנות היום</p>
                <p className="text-2xl font-bold">
                  {routes.reduce((sum, r) => sum + (r.stops?.length || 0), 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="bg-orange-100 p-2 rounded-lg">
                <Clock className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">זמן משוער ממוצע</p>
                <p className="text-2xl font-bold">
                  {Math.round(routes.reduce((sum, r) => sum + (r.estimated_duration || 0), 0) / (routes.length || 1))} דק׳
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Routes List */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <h2 className="text-xl font-bold">רשימת מסלולים</h2>
          {visibleRoutes.map((route) => (
            <Card 
              key={route.id} 
              className={`hover:shadow-lg transition-all cursor-pointer ${
                selectedRoute?.id === route.id ? 'ring-2 ring-blue-500' : ''
              }`}
              onClick={() => setSelectedRoute(route)}
            >
              <CardContent className="p-5 space-y-4">
                {/* Header */}
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-lg">{route.route_name}</h3>
                    <div className="flex items-center gap-2 mt-1 text-sm text-gray-500">
                      <Truck className="w-4 h-4" />
                      <span>{route.driver_name}</span>
                      <span>•</span>
                      <span>{route.route_date}</span>
                    </div>
                  </div>
                  <Badge className={statusColors[route.status]}>
                    {route.status}
                  </Badge>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                  <div className="bg-gray-50 p-2 rounded-lg">
                    <p className="text-gray-500 text-xs">תחנות</p>
                    <p className="font-bold">{route.stops?.length || 0}</p>
                  </div>
                  <div className="bg-gray-50 p-2 rounded-lg">
                    <p className="text-gray-500 text-xs">זמן משוער</p>
                    <p className="font-bold">{route.estimated_duration || 0} דק׳</p>
                  </div>
                  <div className="bg-blue-50 p-2 rounded-lg">
                    <p className="text-blue-600 text-xs">קרטונים הועמסו</p>
                    <p className="font-bold text-blue-700">{route.boxes_loaded || 0}</p>
                  </div>
                  <div className="bg-green-50 p-2 rounded-lg">
                    <p className="text-green-600 text-xs">קרטונים חולקו</p>
                    <p className="font-bold text-green-700">
                      {route.stops?.reduce((sum, stop) => sum + (stop.boxes_delivered || 0), 0) || 0}
                    </p>
                  </div>
                </div>

                {/* Optimization Score */}
                {route.optimization_score && (
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-yellow-500" />
                    <div className="flex-1 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-yellow-400 to-green-500 h-2 rounded-full"
                        style={{ width: `${route.optimization_score}%` }}
                      />
                    </div>
                    <span className="text-sm font-medium">{route.optimization_score}%</span>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2 pt-2 border-t">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingRoute(route);
                      setShowForm(true);
                    }}
                  >
                    <Edit className="w-3 h-3 ml-1" />
                    ערוך
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      sendRouteToDriver(route);
                    }}
                  >
                    <ExternalLink className="w-3 h-3 ml-1" />
                    שלח בווצאפ
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm('למחוק את המסלול?')) {
                        deleteRouteMutation.mutate(route.id);
                      }
                    }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}

          {visibleRoutes.length === 0 && (
            <div className="text-center py-12">
              <RouteIcon className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500">אין מסלולים פעילים. צור מסלול חדש עם האופטימיזציה החכמה</p>
            </div>
          )}
        </div>

        {showForm && (
          <RouteForm
            route={editingRoute}
            onClose={() => {
              setShowForm(false);
              setEditingRoute(null);
            }}
            drivers={drivers}
          />
        )}

        {/* Route Details */}
        {!showForm && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">פרטי מסלול</h2>
          {selectedRoute ? (
            <>
              <Tabs defaultValue="view" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-4">
                  <TabsTrigger value="view" className="flex items-center gap-2">
                    <Map className="w-4 h-4" />
                    צפייה במפה
                  </TabsTrigger>
                  <TabsTrigger value="edit" className="flex items-center gap-2">
                    <Edit className="w-4 h-4" />
                    עריכת סדר תחנות
                  </TabsTrigger>
                </TabsList>
                
                <TabsContent value="view">
                  <RouteMap route={selectedRoute} />
                </TabsContent>
                
                <TabsContent value="edit">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Edit className="w-5 h-5 text-blue-600" />
                        עריכת סדר תחנות במפה
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <EditableRouteMap
                        stops={selectedRoute.stops || []}
                        onReorder={(newStops) => setSelectedRoute({ ...selectedRoute, stops: newStops })}
                        onSave={handleSaveStopsOrder}
                        routeId={selectedRoute.id}
                      />
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
              
              <Card>
                <CardHeader>
                  <CardTitle>תחנות במסלול</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {selectedRoute.stops?.map((stop, index) => {
                      const StatusIcon = stopStatusIcons[stop.status] || Clock;
                      return (
                        <div key={index} className="flex gap-3 p-3 border rounded-lg">
                          <div className="flex flex-col items-center">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${
                              stop.status === 'נמסר' ? 'bg-green-500' :
                              stop.status === 'תקלה' ? 'bg-red-500' :
                              stop.status === 'בדרך' ? 'bg-blue-500' :
                              'bg-gray-400'
                            }`}>
                              {index + 1}
                            </div>
                            {index < (selectedRoute.stops?.length || 0) - 1 && (
                              <div className="w-0.5 h-8 bg-gray-300 my-1" />
                            )}
                          </div>
                          <div className="flex-1">
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-medium">{stop.customer_name}</p>
                                <p className="text-sm text-gray-500">{stop.address}</p>
                                {stop.estimated_arrival && (
                                  <p className="text-xs text-gray-400 mt-1">
                                    <Clock className="w-3 h-3 inline ml-1" />
                                    {stop.estimated_arrival}
                                  </p>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <StatusIcon className={`w-4 h-4 ${
                                  stop.status === 'נמסר' ? 'text-green-500' :
                                  stop.status === 'תקלה' ? 'text-red-500' :
                                  stop.status === 'בדרך' ? 'text-blue-500' :
                                  'text-gray-400'
                                }`} />
                                <span className="text-xs">{stop.status}</span>
                              </div>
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
                <MapPin className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">בחר מסלול לצפייה בפרטים</p>
              </CardContent>
            </Card>
          )}
          </div>
          )}
          </div>
          </div>
          );
          }