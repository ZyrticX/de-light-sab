import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Brain, Loader2, MapPin, Clock, Route, List, Search, Package, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import ManualRouteBuilder from './ManualRouteBuilder';
import CityAutocomplete from '../common/CityAutocomplete';
import { useOccupiedBranches, isBranchOccupied } from './useOccupiedBranches';


export default function SmartVRPButton() {
  const [open, setOpen] = useState(false);
  const [driverId, setDriverId] = useState('');
  const [originLocation, setOriginLocation] = useState('');
  const [destinationLocation, setDestinationLocation] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [branchBoxQuantities, setBranchBoxQuantities] = useState({});
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('branches');
  const [result, setResult] = useState(null);
  const [showManualBuilder, setShowManualBuilder] = useState(false);
  const [manualBuilderData, setManualBuilderData] = useState(null);

  const { occupiedBranches, isLoading: occupiedLoading } = useOccupiedBranches();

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

  useEffect(() => {
    if (dailyOrders && dailyOrders.length > 0) {
      const orderQuantities = {};
      dailyOrders.forEach(order => {
        if (order.branch_id && order.boxes_ordered) {
          orderQuantities[order.branch_id] = order.boxes_ordered;
        }
      });
      setBranchBoxQuantities(prev => ({
        ...prev,
        ...orderQuantities
      }));
    }
  }, [dailyOrders]);

  const ordersMap = useMemo(() => {
    const map = {};
    dailyOrders.forEach(order => {
      if (order.branch_id) {
        map[order.branch_id] = order;
      }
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
      isOccupied: isBranchOccupied(occupiedBranches, `${customer.id}_${idx}`, customer.name, branch.branch_name)
    }))
  ).filter(b => b.address && b.city);

  const citiesWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.city) return acc;
    if (!acc[branch.city]) {
      acc[branch.city] = [];
    }
    acc[branch.city].push(branch);
    return acc;
  }, {});

  const cities = Object.keys(citiesWithBranches).sort();

  const selectAllInCity = (cityName) => {
    const cityBranchIds = citiesWithBranches[cityName].map(b => b.id);
    setSelectedBranches(prev => [...new Set([...prev, ...cityBranchIds])]);
  };

  const deselectAllInCity = (cityName) => {
    const cityBranchIds = citiesWithBranches[cityName].map(b => b.id);
    setSelectedBranches(prev => prev.filter(id => !cityBranchIds.includes(id)));
  };

  const isCitySelected = (cityName) => {
    const cityBranchIds = citiesWithBranches[cityName].map(b => b.id);
    return cityBranchIds.every(id => selectedBranches.includes(id));
  };

  const optimizeMutation = useMutation({
    mutationFn: async ({ driver_id, origin_location, selected_date, selected_branches_with_boxes }) => {
      const response = await base44.functions.invoke('smartRouteOptimizer', {
        driver_id,
        origin_location,
        selected_date,
        selected_branches_with_boxes
      });
      return response.data;
    },
    onSuccess: (data) => {
      if (data.success) {
        setResult({
          ...data.summary,
          stops: data.route?.stops || []
        });
        setOpen(false);
        toast.success('המסלול החכם נוצר בהצלחה!');
        window.location.reload();
      } else {
        const errorMsg = data.details || data.error || 'שגיאה באופטימיזציה';
        console.error('Smart VRP Error:', data);
        toast.error(errorMsg, { duration: 10000 });
      }
    },
    onError: (error) => {
      const errorDetails = error.response?.data?.details || error.response?.data?.error || error.message;
      console.error('Smart VRP Error:', error.response?.data || error);
      toast.error('שגיאה: ' + errorDetails, { duration: 10000 });
    }
  });

  const toggleBranch = (branchId, isOccupied) => {
    if (isOccupied) {
      toast.error('סניף זה כבר משויך למסלול פעיל');
      return;
    }
    setSelectedBranches(prev =>
      prev.includes(branchId)
        ? prev.filter(id => id !== branchId)
        : [...prev, branchId]
    );
  };

  const handleOptimize = () => {
    if (!driverId) {
      toast.error('יש לבחור נהג');
      return;
    }
    if (!originLocation) {
      toast.error('יש להזין כתובת התחלה');
      return;
    }
    if (selectedBranches.length < 2) {
      toast.error('יש לבחור לפחות 2 סניפים');
      return;
    }

    const selected_branches_with_boxes = selectedBranches.map(branchId => ({
      branch_id: branchId,
      boxes_planned: branchBoxQuantities[branchId] || 0
    }));

    optimizeMutation.mutate({
      driver_id: driverId,
      origin_location: originLocation,
      destination_location: destinationLocation,
      selected_date: selectedDate,
      selected_branches_with_boxes
    });
  };

  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
          setBranchBoxQuantities({});
          setResult(null);
        }}
        className="bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700"
      >
        <Brain className="w-4 h-4 ml-2" />
        אופטימיזציה חכמה (Smart VRP)
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-green-600" />
              אופטימיזציה חכמה - Google Cloud VRP
            </DialogTitle>
          </DialogHeader>

          {!result ? (
            <div className="space-y-4">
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
                <Label>נקודת התחלה *</Label>
                <CityAutocomplete
                  value={originLocation}
                  onChange={setOriginLocation}
                  placeholder="הקלד עיר התחלה..."
                />
              </div>

              <div className="space-y-2">
                <Label>נקודת סיום</Label>
                <CityAutocomplete
                  value={destinationLocation}
                  onChange={setDestinationLocation}
                  placeholder="הקלד עיר סיום (ברירת מחדל: נקודת התחלה)"
                />
              </div>

              <div className="space-y-2">
                <Label>תאריך</Label>
                <Input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center flex-wrap gap-2">
                  <Label>בחר סניפים ({selectedBranches.length} נבחרו)</Label>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      type="button"
                      variant={viewMode === 'branches' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('branches')}
                    >
                      <List className="w-4 h-4 ml-1" />
                      סניפים
                    </Button>
                    <Button
                      type="button"
                      variant={viewMode === 'cities' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('cities')}
                    >
                      <MapPin className="w-4 h-4 ml-1" />
                      ערים
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedBranches(allBranches.map(b => b.id))}
                    >
                      בחר הכל
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setSelectedBranches([]);
                        setBranchBoxQuantities({});
                      }}
                    >
                      נקה הכל
                    </Button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder={viewMode === 'cities' ? 'חיפוש עיר...' : 'חיפוש סניף או לקוח...'}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pr-10"
                  />
                </div>

                {viewMode === 'branches' ? (
                  <div className="max-h-60 overflow-y-auto space-y-2 border rounded-lg p-3">
                    {allBranches.filter(branch => 
                      branch.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      branch.branch_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      branch.city?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      branch.address?.toLowerCase().includes(searchQuery.toLowerCase())
                    ).map(branch => (
                      <div
                        key={branch.id}
                        className={`flex items-start gap-2 p-2 border rounded-lg ${
                          branch.isOccupied 
                            ? 'bg-red-50 border-red-200 opacity-60' 
                            : 'hover:bg-gray-50'
                        }`}
                      >
                        <Checkbox
                          checked={selectedBranches.includes(branch.id)}
                          onCheckedChange={() => toggleBranch(branch.id, branch.isOccupied)}
                          className="mt-1"
                          disabled={branch.isOccupied}
                        />
                        <div 
                          className={`flex-1 space-y-1 ${branch.isOccupied ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                          onClick={() => !branch.isOccupied && toggleBranch(branch.id, branch.isOccupied)}
                        >
                          <div className="flex items-center gap-2">
                            <p className={`font-medium text-sm ${branch.isOccupied ? 'text-gray-400' : ''}`}>
                              {branch.customer_name} - {branch.branch_name}
                            </p>
                            {ordersMap[branch.id] && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                                <Package className="w-3 h-3" />
                                הזמנה: {ordersMap[branch.id].boxes_ordered}
                              </span>
                            )}
                            {branch.isOccupied && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">
                                <AlertCircle className="w-3 h-3" />
                                במסלול פעיל
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500">{branch.address}, {branch.city}</p>
                        </div>
                        {selectedBranches.includes(branch.id) && !branch.isOccupied && (
                          <div className="flex items-center gap-1">
                            <Package className="w-4 h-4 text-gray-400" />
                            <Input
                              type="number"
                              min="0"
                              placeholder="0"
                              value={branchBoxQuantities[branch.id] || ''}
                              onChange={(e) => setBranchBoxQuantities({
                                ...branchBoxQuantities,
                                [branch.id]: parseInt(e.target.value) || 0
                              })}
                              className="w-20 h-8 text-sm"
                              onClick={(e) => e.stopPropagation()}
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-2 border rounded-lg p-3">
                    {cities.filter(city => city.toLowerCase().includes(searchQuery.toLowerCase())).map(city => {
                      const cityBranches = citiesWithBranches[city];
                      const selectedCount = cityBranches.filter(b => selectedBranches.includes(b.id)).length;
                      
                      return (
                        <div key={city} className="border rounded-lg p-2 space-y-2">
                          <div className="flex items-center gap-3">
                            <Checkbox
                              checked={isCitySelected(city)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  selectAllInCity(city);
                                } else {
                                  deselectAllInCity(city);
                                }
                              }}
                            />
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-blue-600" />
                                <p className="font-bold">{city}</p>
                                <span className="text-sm text-gray-500">
                                  ({selectedCount}/{cityBranches.length} נבחרו)
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="mr-7 space-y-1">
                            {cityBranches.map(branch => (
                              <div
                                key={branch.id}
                                className={`flex items-start gap-2 p-2 border rounded-lg ${
                                  branch.isOccupied 
                                    ? 'bg-red-50 border-red-200 opacity-60' 
                                    : 'hover:bg-gray-50'
                                }`}
                              >
                                <Checkbox
                                  checked={selectedBranches.includes(branch.id)}
                                  onCheckedChange={() => toggleBranch(branch.id, branch.isOccupied)}
                                  className="mt-1"
                                  disabled={branch.isOccupied}
                                />
                                <div 
                                  className={`flex-1 space-y-1 ${branch.isOccupied ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                                  onClick={() => !branch.isOccupied && toggleBranch(branch.id, branch.isOccupied)}
                                >
                                  <div className="flex items-center gap-2">
                                    <p className={`font-medium text-sm ${branch.isOccupied ? 'text-gray-400' : ''}`}>
                                      {branch.customer_name} - {branch.branch_name}
                                    </p>
                                    {ordersMap[branch.id] && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                                        <Package className="w-3 h-3" />
                                        {ordersMap[branch.id].boxes_ordered}
                                      </span>
                                    )}
                                    {branch.isOccupied && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full">
                                        <AlertCircle className="w-3 h-3" />
                                        במסלול
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs text-gray-500">{branch.address}</p>
                                </div>
                                {selectedBranches.includes(branch.id) && !branch.isOccupied && (
                                  <div className="flex items-center gap-1">
                                    <Package className="w-4 h-4 text-gray-400" />
                                    <Input
                                      type="number"
                                      min="0"
                                      placeholder="0"
                                      value={branchBoxQuantities[branch.id] || ''}
                                      onChange={(e) => setBranchBoxQuantities({
                                        ...branchBoxQuantities,
                                        [branch.id]: parseInt(e.target.value) || 0
                                      })}
                                      className="w-20 h-8 text-sm"
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <Button
                onClick={handleOptimize}
                disabled={optimizeMutation.isPending}
                className="w-full bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700"
              >
                {optimizeMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                    מבצע אופטימיזציה חכמה...
                  </>
                ) : (
                  <>
                    <Brain className="w-4 h-4 ml-2" />
                    הפעל Smart VRP
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-green-100 border border-green-300 rounded-lg p-3 text-center">
                <p className="text-green-800 font-semibold">✅ המסלול החכם נוצר בהצלחה!</p>
                <p className="text-sm text-green-700 mt-1">המסלול נשמר במערכת ומוכן לשימוש</p>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4 text-center">
                    <Route className="w-6 h-6 text-green-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">מרחק כולל</p>
                    <p className="text-2xl font-bold">{result.total_distance_km} ק״מ</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <Clock className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">זמן נסיעה</p>
                    <p className="text-2xl font-bold">{result.total_duration_minutes} דק׳</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4 text-center">
                    <MapPin className="w-6 h-6 text-teal-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">תחנות</p>
                    <p className="text-2xl font-bold">{result.stops_count}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-green-600" />
                  סדר התחנות האופטימלי:
                </h4>
                <div className="bg-gradient-to-br from-green-50 to-teal-50 border border-green-200 rounded-lg p-3">
                  <div className="max-h-80 overflow-y-auto space-y-2">
                    {result.stops?.map((stop, index) => (
                      <div key={index} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-gray-200 shadow-sm">
                        <div className="flex flex-col items-center gap-1">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${
                            index === 0 ? 'bg-green-600' : 
                            index === result.stops.length - 1 ? 'bg-red-600' : 
                            'bg-teal-600'
                          }`}>
                            {index + 1}
                          </div>
                          {index < result.stops.length - 1 && (
                            <div className="w-0.5 h-8 bg-teal-300" />
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">{stop.customer_name}</p>
                          <p className="text-sm text-gray-600">{stop.branch_name}</p>
                          <p className="text-xs text-gray-500 mt-1">{stop.address}</p>
                          {stop.boxes_planned > 0 && (
                            <div className="flex items-center gap-1 mt-1">
                              <Package className="w-3 h-3 text-orange-600" />
                              <span className="text-xs text-orange-600 font-medium">
                                {stop.boxes_planned} קרטונים
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    // פתיחה בבנייה ידנית עם התחנות שנוצרו
                    const stopsForManual = result.stops?.map(stop => ({
                      id: stop.branch_id || `${stop.customer_id}_${stop.stop_number}`,
                      customer_id: stop.customer_id,
                      customer_name: stop.customer_name,
                      branch_name: stop.branch_name,
                      address: stop.address,
                      city: stop.city || '',
                      boxes: stop.boxes_planned || 0,
                      order_id: stop.order_id,
                      lat: 31.5 + Math.random() * 0.5,
                      lng: 34.8 + Math.random() * 0.5,
                    })) || [];
                    
                    setManualBuilderData({
                      stops: stopsForManual,
                      routeName: `מסלול ${selectedDate}`,
                      driverId: driverId,
                    });
                    setOpen(false);
                    setShowManualBuilder(true);
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  ערוך בבנייה ידנית
                </Button>
                <Button
                  onClick={() => {
                    setResult(null);
                    setOpen(false);
                    window.location.reload();
                  }}
                  className="flex-1"
                >
                  סגור וחזור למסלולים
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {showManualBuilder && manualBuilderData && (
        <ManualRouteBuilder
          onClose={() => {
            setShowManualBuilder(false);
            setManualBuilderData(null);
            setResult(null);
            window.location.reload();
          }}
          initialStops={manualBuilderData.stops}
          initialRouteName={manualBuilderData.routeName}
          initialDriverId={manualBuilderData.driverId}
        />
      )}
    </>
  );
}