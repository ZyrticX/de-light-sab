import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  MapPin, Truck, Clock, Route as RouteIcon, Zap,
  ExternalLink, CheckCircle, AlertCircle, Navigation, Edit, Trash2, GripVertical
} from 'lucide-react';
import { toast } from 'sonner';
import EditableRouteMap from '../components/routes/EditableRouteMap';

import NearestNeighborOptimizer from '../components/routes/NearestNeighborOptimizer';
import ExcelImportModal from '../components/routes/ExcelImportModal';
import RouteForm from '../components/routes/RouteForm';
import CityAutocomplete from '../components/common/CityAutocomplete';
import { useOccupiedBranches, isBranchOccupied } from '../components/routes/useOccupiedBranches';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, List, Package } from 'lucide-react';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import BranchProductSelector from '../components/routes/BranchProductSelector';

export default function RoutePlanning() {
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingRoute, setEditingRoute] = useState(null);
  
  // Shared State for Route Building
  const [driverId, setDriverId] = useState('');
  const [originLocation, setOriginLocation] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedBranches, setSelectedBranches] = useState([]);
  // branchProducts holds items array per branch: { branchId: [{ product_id, product_name, quantity }] }
  const [branchProducts, setBranchProducts] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('branches');

  // Check if selected date is historical (before today)
  const isHistoricalMode = React.useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const selected = new Date(selectedDate);
    selected.setHours(0, 0, 0, 0);
    return selected < today;
  }, [selectedDate]);

  const { occupiedBranches } = useOccupiedBranches(isHistoricalMode ? null : selectedDate);
  const queryClient = useQueryClient();

  const { data: routes = [], isLoading } = useQuery({
    queryKey: ['routes'],
    queryFn: () => base44.entities.Route.list('-created_date'),
  });

  // Keep selectedRoute in sync with routes data
  React.useEffect(() => {
    if (selectedRoute && routes.length > 0) {
      const updatedRoute = routes.find(r => r.id === selectedRoute.id);
      if (updatedRoute && JSON.stringify(updatedRoute) !== JSON.stringify(selectedRoute)) {
        setSelectedRoute(updatedRoute);
      }
    }
  }, [routes, selectedRoute]);

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const { data: dailyOrders = [] } = useQuery({
    queryKey: ['orders', selectedDate],
    queryFn: () => base44.entities.Order.filter({ order_date: selectedDate }),
    enabled: !!selectedDate
  });

  // Fetch products for selection
  const { data: products = [] } = useQuery({
    queryKey: ['products'],
    queryFn: () => base44.entities.Product.list(),
  });

  // Get only active products
  const activeProducts = React.useMemo(() => 
    products.filter(p => p.is_active !== false), 
    [products]
  );

  // Effect to populate products from orders
  React.useEffect(() => {
    if (dailyOrders && dailyOrders.length > 0) {
      const orderProducts = {};
      dailyOrders.forEach(order => {
        if (order.branch_id && order.items && Array.isArray(order.items)) {
          orderProducts[order.branch_id] = order.items.map(item => ({
            product_id: item.product_id,
            product_name: item.product_name,
            quantity: item.quantity || 0
          }));
        }
      });
      setBranchProducts(prev => ({ ...prev, ...orderProducts }));
    }
  }, [dailyOrders]);

  // Helper to calculate total boxes from branchProducts
  const getBranchTotalBoxes = (branchId) => {
    const items = branchProducts[branchId] || [];
    return items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  };

  // Handle product change for a branch
  const handleBranchProductsChange = (branchId, items) => {
    setBranchProducts(prev => ({
      ...prev,
      [branchId]: items
    }));
  };

  // Derived Data
  const ordersMap = React.useMemo(() => {
    const map = {};
    dailyOrders.forEach(order => {
      if (order.branch_id) map[order.branch_id] = order;
    });
    return map;
  }, [dailyOrders]);

  const allBranches = customers.flatMap(customer => 
    (customer.branches || []).map((branch, idx) => ({
      id: `${customer.id}_${idx}`,
      customer_name: customer.name,
      branch_name: branch.branch_name,
      address: branch.address,
      city: branch.city,
      region: branch.region || customer.region || "לא ידוע",
      // In historical mode, no branch is occupied
      isOccupied: isHistoricalMode ? false : isBranchOccupied(occupiedBranches, `${customer.id}_${idx}`, customer.name, branch.branch_name)
    }))
  ).filter(b => b.address && b.city);

  const citiesWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.city) return acc;
    if (!acc[branch.city]) acc[branch.city] = [];
    acc[branch.city].push(branch);
    return acc;
  }, {});
  
  const cities = Object.keys(citiesWithBranches).sort();

  // Helper Functions
  const toggleBranch = (branchId, isOccupied) => {
    if (isOccupied) {
      toast.error('סניף זה כבר משויך למסלול פעיל');
      return;
    }
    setSelectedBranches(prev =>
      prev.includes(branchId) ? prev.filter(id => id !== branchId) : [...prev, branchId]
    );
  };

  const selectAllInCity = (cityName) => {
    // Only select branches that are not occupied
    const cityBranchIds = citiesWithBranches[cityName]
      .filter(b => !b.isOccupied)
      .map(b => b.id);
    setSelectedBranches(prev => [...new Set([...prev, ...cityBranchIds])]);
  };

  const deselectAllInCity = (cityName) => {
    const cityBranchIds = citiesWithBranches[cityName].map(b => b.id);
    setSelectedBranches(prev => prev.filter(id => !cityBranchIds.includes(id)));
  };

  const isCitySelected = (cityName) => {
    // Only check non-occupied branches
    const availableBranchIds = citiesWithBranches[cityName]
      .filter(b => !b.isOccupied)
      .map(b => b.id);
    // If no available branches, return false
    if (availableBranchIds.length === 0) return false;
    return availableBranchIds.every(id => selectedBranches.includes(id));
  };

  const visibleRoutes = routes.filter(r => r.status !== 'הושלם' && r.status !== 'אושר');

  const deleteRouteMutation = useMutation({
    mutationFn: (id) => base44.entities.Route.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      queryClient.invalidateQueries({ queryKey: ['routes-for-occupied'] });
      // Clear selected route if it was deleted
      if (selectedRoute) {
        setSelectedRoute(null);
      }
      toast.success('המסלול נמחק בהצלחה');
    },
    onError: (error) => {
      console.error('Error deleting route:', error);
      toast.error('שגיאה במחיקת המסלול: ' + (error.message || 'נסה שוב'));
    }
  });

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

  const saveRouteStops = async (routeId, newStops) => {
    await base44.entities.Route.update(routeId, { stops: newStops });

    const mapDataResults = await base44.entities.RouteMapData.filter({ route_id: routeId });
    if (mapDataResults[0]) {
      await base44.entities.RouteMapData.update(mapDataResults[0].id, { stops: newStops });
    }

    queryClient.invalidateQueries({ queryKey: ['routes'] });
    queryClient.invalidateQueries({ queryKey: ['routeMapData', routeId] });
  };

  const handleStopsDragEnd = async (result) => {
    if (!result.destination) return;
    if (!selectedRoute?.stops?.length) return;

    const items = Array.from(selectedRoute.stops);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);

    const updatedStops = items.map((s, i) => ({ ...s, stop_number: i + 1 }));

    setSelectedRoute(prev => ({ ...prev, stops: updatedStops }));

    try {
      await saveRouteStops(selectedRoute.id, updatedStops);
      toast.success('סדר התחנות עודכן');
    } catch (error) {
      console.error('Error saving stops reorder:', error);
      toast.error('שגיאה בעדכון סדר התחנות');
    }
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
          <h1 className="text-3xl font-bold text-gray-900">תכנון מסלולים חכם</h1>
          <p className="text-gray-500 mt-1">{routes.length} מסלולים במערכת</p>
        </div>
      </div>

      {/* Route Builder Form */}
      <Card className="bg-white border-blue-100 shadow-sm">
        <CardHeader className="pb-3 border-b border-blue-50 bg-blue-50/30">
          <CardTitle className="flex items-center gap-2 text-blue-700 text-lg">
            <RouteIcon className="w-5 h-5" />
            בניית מסלול חדש
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>נהג *</Label>
              <Select value={driverId} onValueChange={setDriverId}>
                <SelectTrigger>
                  <SelectValue placeholder="בחר נהג" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.filter(d => d.status === 'פעיל').map(d => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name} - {d.vehicle_type?.replace(/_/g, ' ')}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>תאריך</Label>
              <Input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              />
              {isHistoricalMode && (
                <div className="flex items-center gap-1 text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded">
                  <AlertCircle className="w-3 h-3" />
                  <span>מצב הזנת היסטוריה - סניפים תפוסים יהיו זמינים</span>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>נקודת התחלה *</Label>
              <CityAutocomplete
                value={originLocation}
                onChange={setOriginLocation}
                placeholder="הקלד עיר התחלה..."
              />
            </div>
          </div>

          <div className="space-y-3 border rounded-xl p-4 bg-slate-50/50">
            <div className="flex justify-between items-center flex-wrap gap-2">
              <Label className="text-base font-semibold">בחירת סניפים למסלול ({selectedBranches.length} נבחרו)</Label>
              <div className="flex gap-2 flex-wrap items-center">
                <ExcelImportModal 
                  allBranches={allBranches}
                  selectedDate={selectedDate}
                  onImportComplete={() => {
                    queryClient.invalidateQueries({ queryKey: ['orders', selectedDate] });
                  }}
                />
                <div className="relative w-64">
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder="חיפוש סניף, לקוח או עיר..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pr-10 h-9"
                  />
                </div>
                <div className="flex border rounded-lg bg-white p-1 gap-1">
                  <Button
                    type="button"
                    variant={viewMode === 'branches' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('branches')}
                    className="h-7"
                  >
                    <List className="w-3 h-3 ml-1" />
                    סניפים
                  </Button>
                  <Button
                    type="button"
                    variant={viewMode === 'cities' ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('cities')}
                    className="h-7"
                  >
                    <MapPin className="w-3 h-3 ml-1" />
                    ערים
                  </Button>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedBranches([]);
                    setBranchProducts({});
                  }}
                  className="h-9"
                >
                  נקה הכל
                </Button>
              </div>
            </div>

            <div className="h-64 overflow-y-auto border rounded-lg bg-white p-2">
              {viewMode === 'branches' ? (
                 <div className="space-y-1">
                   {allBranches.filter(branch => 
                     branch.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                     branch.branch_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                     branch.city?.toLowerCase().includes(searchQuery.toLowerCase())
                   ).map(branch => (
                     <div
                       key={branch.id}
                       className={`flex items-center gap-3 p-2 rounded-md transition-colors ${
                         branch.isOccupied 
                           ? 'bg-red-50 opacity-60' 
                           : 'hover:bg-slate-50'
                       }`}
                     >
                       <Checkbox
                         checked={selectedBranches.includes(branch.id)}
                         onCheckedChange={() => toggleBranch(branch.id, branch.isOccupied)}
                         disabled={branch.isOccupied}
                       />
                       <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2 items-center cursor-pointer"
                            onClick={() => !branch.isOccupied && toggleBranch(branch.id, branch.isOccupied)}>
                         <div className="font-medium text-sm">
                           {branch.customer_name}
                           <span className="text-slate-400 mx-1">-</span>
                           {branch.branch_name}
                         </div>
                         <div className="text-sm text-slate-500 flex items-center gap-1">
                           <MapPin className="w-3 h-3" />
                           {branch.city}, {branch.address}
                         </div>
                        <div className="flex items-center gap-2 justify-end flex-wrap">
                          {ordersMap[branch.id] && (
                            <div className="flex flex-col items-end gap-1">
                              <Badge variant="secondary" className="bg-green-100 text-green-800 hover:bg-green-100">
                                <Package className="w-3 h-3 ml-1" />
                                {ordersMap[branch.id].boxes_ordered} קרטונים
                              </Badge>
                              {ordersMap[branch.id].items?.length > 0 && (
                                <div className="flex gap-1 flex-wrap justify-end">
                                  {ordersMap[branch.id].items.map((item, idx) => (
                                    <Badge 
                                      key={idx} 
                                      variant="outline" 
                                      className="text-xs bg-purple-50 text-purple-700 border-purple-200"
                                    >
                                      {item.product_name}: {item.quantity}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                          {branch.isOccupied && (
                            <Badge variant="outline" className="border-red-200 text-red-600 bg-red-50">
                              <AlertCircle className="w-3 h-3 ml-1" />
                              במסלול
                            </Badge>
                          )}
                        </div>
                       </div>
                       {selectedBranches.includes(branch.id) && !branch.isOccupied && (
                         <div className="min-w-48">
                           <BranchProductSelector
                             branchId={branch.id}
                             products={activeProducts}
                             selectedProducts={branchProducts[branch.id] || []}
                             onChange={handleBranchProductsChange}
                           />
                         </div>
                       )}
                     </div>
                   ))}
                 </div>
              ) : (
                <div className="space-y-4">
                  {cities.filter(city => city.toLowerCase().includes(searchQuery.toLowerCase())).map(city => {
                    const cityBranches = citiesWithBranches[city];
                    const selectedCount = cityBranches.filter(b => selectedBranches.includes(b.id)).length;
                    return (
                      <div key={city} className="space-y-2">
                        <div className="flex items-center gap-2 sticky top-0 bg-slate-50 p-2 rounded border z-10">
                          <Checkbox
                            checked={isCitySelected(city)}
                            onCheckedChange={(checked) => checked ? selectAllInCity(city) : deselectAllInCity(city)}
                          />
                          <span className="font-bold text-slate-700">{city}</span>
                          <Badge variant="outline" className="bg-white">
                            {selectedCount} / {cityBranches.length}
                          </Badge>
                        </div>
                        <div className="pr-6 space-y-1">
                          {cityBranches.map(branch => (
                             <div key={branch.id} className="flex items-center gap-2 p-1.5 text-sm hover:bg-slate-50 rounded">
                               <Checkbox
                                 checked={selectedBranches.includes(branch.id)}
                                 onCheckedChange={() => toggleBranch(branch.id, branch.isOccupied)}
                                 disabled={branch.isOccupied}
                               />
                               <span className={branch.isOccupied ? 'text-slate-400' : ''}>
                                 {branch.customer_name} - {branch.branch_name}
                               </span>
                             </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-4 pt-4 border-t">
            <div className="flex-1">
              <NearestNeighborOptimizer
                driverId={driverId}
                originLocation={originLocation}
                selectedDate={selectedDate}
                selectedBranches={selectedBranches}
                branchProducts={branchProducts}
                allBranches={allBranches}
                ordersMap={ordersMap}
                drivers={drivers}
              />
            </div>
          </div>
        </CardContent>
      </Card>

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
                  {routes
                    .filter(r => r.route_date === new Date().toISOString().split('T')[0])
                    .reduce((sum, r) => sum + (r.stops?.length || 0), 0)}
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
                    variant="outline"
                    className="bg-blue-50 text-blue-600 hover:bg-blue-100 border-blue-200"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingRoute(route);
                      setShowForm(true);
                    }}
                  >
                    <Edit className="w-3 h-3" />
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
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-blue-600" />
                    מפת המסלול - {selectedRoute.route_name}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <EditableRouteMap
                    stops={selectedRoute.stops || []}
                    onReorder={(newStops) => {
                      setSelectedRoute(prev => ({ ...prev, stops: newStops }));
                    }}
                    onSave={async (newStops) => {
                      try {
                        await saveRouteStops(selectedRoute.id, newStops);
                        toast.success('סדר התחנות נשמר בהצלחה');
                      } catch (error) {
                        console.error('Error saving stops:', error);
                        toast.error('שגיאה בשמירת סדר התחנות');
                      }
                    }}
                    routeId={selectedRoute.id}
                  />
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader>
                  <CardTitle>תחנות במסלול</CardTitle>
                </CardHeader>
                <CardContent>
                  <DragDropContext onDragEnd={handleStopsDragEnd}>
                    <Droppable droppableId="route-details-stops">
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`space-y-3 ${snapshot.isDraggingOver ? 'bg-blue-50/50 rounded-lg p-2' : ''}`}
                        >
                          {(selectedRoute.stops || []).map((stop, index) => {
                            const StatusIcon = stopStatusIcons[stop.status] || Clock;
                            const stopNumber = stop.stop_number || index + 1;
                            const draggableId = String(stop._uid || stop.branch_id || `stop-${index}-${stop.customer_name}`);

                            return (
                              <Draggable key={draggableId} draggableId={draggableId} index={index}>
                                {(provided, snapshot) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    className={snapshot.isDragging ? 'z-50' : ''}
                                  >
                                    <div className={`flex gap-3 p-3 border rounded-lg bg-background ${snapshot.isDragging ? 'shadow-lg ring-2 ring-primary/30' : ''}`}>
                                      <div className="flex flex-col items-center">
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${
                                          stop.status === 'נמסר' ? 'bg-green-500' :
                                          stop.status === 'תקלה' ? 'bg-red-500' :
                                          stop.status === 'בדרך' ? 'bg-blue-500' :
                                          'bg-gray-400'
                                        }`}>
                                          {stopNumber}
                                        </div>
                                        {index < (selectedRoute.stops?.length || 0) - 1 && (
                                          <div className="w-0.5 h-8 bg-gray-300 my-1" />
                                        )}
                                      </div>

                                      <div className="flex-1">
                                        <div className="flex justify-between items-start">
                                          <div>
                                            <p className="font-medium">{stop.customer_name}</p>
                                            {stop.branch_name && (
                                              <p className="text-sm text-blue-600">{stop.branch_name}</p>
                                            )}
                                            <p className="text-sm text-gray-500">{stop.address}</p>
                                            {stop.boxes_planned > 0 && (
                                              <p className="text-xs text-gray-500 mt-1">
                                                📦 {stop.boxes_planned} קרטונים
                                              </p>
                                            )}
                                            {stop.estimated_arrival && (
                                              <p className="text-xs text-gray-400 mt-1">
                                                <Clock className="w-3 h-3 inline ml-1" />
                                                {stop.estimated_arrival}
                                              </p>
                                            )}
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <div className="flex items-center gap-1">
                                              <StatusIcon className={`w-4 h-4 ${
                                                stop.status === 'נמסר' ? 'text-green-500' :
                                                stop.status === 'תקלה' ? 'text-red-500' :
                                                stop.status === 'בדרך' ? 'text-blue-500' :
                                                'text-gray-400'
                                              }`} />
                                              <span className="text-xs">{stop.status}</span>
                                            </div>
                                            <div
                                              {...provided.dragHandleProps}
                                              className="cursor-grab active:cursor-grabbing p-1 rounded-md hover:bg-muted"
                                              aria-label="גרור להזזת תחנה"
                                              title="גרור להזזת תחנה"
                                            >
                                              <GripVertical className="w-4 h-4 text-muted-foreground" />
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                )}
                              </Draggable>
                            );
                          })}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </DragDropContext>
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