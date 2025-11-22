import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Zap, Loader2, MapPin, Clock, Route, List, Search } from 'lucide-react';
import { toast } from 'sonner';

// פונקציית מיון זהה לשרת
const REGION_ORDER = ["דרום","שפלה","מרכז","גוש דן","פתח תקווה","שרון","צפון","לא ידוע"];
const regionIndex = r => {
  const i = REGION_ORDER.indexOf(r?.trim());
  return i >= 0 ? i : REGION_ORDER.length - 1;
};
const sortBranches = arr => {
  return [...arr].sort((a, b) => {
    const rA = regionIndex(a.region);
    const rB = regionIndex(b.region);
    if (rA !== rB) return rA - rB;
    return (a.city || "").localeCompare(b.city || "");
  });
};

export default function DynamicOptimizeButton() {
  const [open, setOpen] = useState(false);
  const [driverId, setDriverId] = useState('');
  const [originLocation, setOriginLocation] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedBranches, setSelectedBranches] = useState([]);
  const [viewMode, setViewMode] = useState('branches');
  const [searchQuery, setSearchQuery] = useState('');
  const [result, setResult] = useState(null);

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const allBranches = customers.flatMap(customer => 
    (customer.branches || []).map((branch, idx) => ({
      id: `${customer.id}_${idx}`,
      customer_name: customer.name,
      branch_name: branch.branch_name,
      address: branch.address,
      city: branch.city,
      region: branch.region || customer.region || "לא ידוע",
      delivery_zone: customer.delivery_zone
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

  const zonesWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.delivery_zone) return acc;
    if (!acc[branch.delivery_zone]) {
      acc[branch.delivery_zone] = [];
    }
    acc[branch.delivery_zone].push(branch);
    return acc;
  }, {});

  const zones = Object.keys(zonesWithBranches).sort();

  const networksWithBranches = allBranches.reduce((acc, branch) => {
    const network = branch.customer_name;
    if (!network) return acc;
    if (!acc[network]) {
      acc[network] = [];
    }
    acc[network].push(branch);
    return acc;
  }, {});

  const networks = Object.keys(networksWithBranches).sort();

  const optimizeMutation = useMutation({
    mutationFn: async ({ driver_id, origin_location, selected_date, selected_branches }) => {
      // Call Google Directions API
      const destination = `${selected_branches[selected_branches.length - 1].address}, ${selected_branches[selected_branches.length - 1].city}`;
      const waypoints = selected_branches.slice(0, -1).map(b => `${b.address}, ${b.city}`);
      
      const response = await base44.functions.invoke('optimizeRouteWithGoogle', {
        origin: origin_location,
        destination,
        waypoints,
        route_name: `מסלול - ${drivers.find(d => d.id === driver_id)?.name} - ${selected_date}`
      });

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to optimize route');
      }

      const apiResult = response.data.route_result;
      const driver = drivers.find(d => d.id === driver_id);

      // Build stops
      const stops = [];
      let currentTime = new Date(`2000-01-01T08:00:00`);

      apiResult.legs.forEach((leg, index) => {
        const branch = selected_branches.find(b => 
          leg.end_address.includes(b.city) || leg.end_address.includes(b.address)
        ) || selected_branches[index];

        currentTime = new Date(currentTime.getTime() + leg.duration_traffic_minutes * 60 * 1000);

        stops.push({
          stop_number: leg.stop_number,
          customer_name: branch.customer_name,
          branch_name: branch.branch_name,
          address: leg.end_address,
          estimated_arrival: currentTime.toTimeString().slice(0, 5),
          status: 'ממתין',
          boxes_planned: 0,
          phone: branch.phone,
          distance_km: leg.distance_km,
          duration_traffic_minutes: leg.duration_traffic_minutes
        });

        currentTime = new Date(currentTime.getTime() + 15 * 60 * 1000);
      });

      // Save route to database
      await base44.entities.Route.create({
        route_name: `מסלול - ${driver?.name} - ${selected_date}`,
        route_date: selected_date,
        driver_id,
        driver_name: driver?.name || '',
        loading_point: origin_location,
        vehicle_capacity: driver?.max_capacity || 0,
        stops,
        status: 'מתוכנן',
        start_time: '08:00',
        estimated_duration: apiResult.total_duration_traffic_minutes,
        total_distance: apiResult.total_distance_km,
        optimization_score: 95
      });

      return {
        total_distance_km: apiResult.total_distance_km,
        total_duration_minutes: apiResult.total_duration_traffic_minutes,
        stops_count: stops.length,
        stops
      };
    },
    onSuccess: (data) => {
      setResult(data);
      toast.success('המסלול נוצר ונשמר בהצלחה!');
    },
    onError: (error) => {
      toast.error('שגיאה: ' + error.message);
    }
  });

  const toggleBranch = (branchId) => {
    setSelectedBranches(prev =>
      prev.includes(branchId)
        ? prev.filter(id => id !== branchId)
        : [...prev, branchId]
    );
  };

  const selectAllBranches = () => {
    setSelectedBranches(allBranches.map(b => b.id));
  };

  const clearAllBranches = () => {
    setSelectedBranches([]);
  };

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

  const selectAllInZone = (zoneName) => {
    const zoneBranchIds = zonesWithBranches[zoneName].map(b => b.id);
    setSelectedBranches(prev => [...new Set([...prev, ...zoneBranchIds])]);
  };

  const deselectAllInZone = (zoneName) => {
    const zoneBranchIds = zonesWithBranches[zoneName].map(b => b.id);
    setSelectedBranches(prev => prev.filter(id => !zoneBranchIds.includes(id)));
  };

  const isZoneSelected = (zoneName) => {
    const zoneBranchIds = zonesWithBranches[zoneName].map(b => b.id);
    return zoneBranchIds.every(id => selectedBranches.includes(id));
  };

  const selectAllInNetwork = (networkName) => {
    const networkBranchIds = networksWithBranches[networkName].map(b => b.id);
    setSelectedBranches(prev => [...new Set([...prev, ...networkBranchIds])]);
  };

  const deselectAllInNetwork = (networkName) => {
    const networkBranchIds = networksWithBranches[networkName].map(b => b.id);
    setSelectedBranches(prev => prev.filter(id => !networkBranchIds.includes(id)));
  };

  const isNetworkSelected = (networkName) => {
    const networkBranchIds = networksWithBranches[networkName].map(b => b.id);
    return networkBranchIds.every(id => selectedBranches.includes(id));
  };

  const handleOptimize = () => {
    if (!driverId) {
      toast.error('יש לבחור נהג');
      return;
    }

    if (selectedBranches.length < 2) {
      toast.error('יש לבחור לפחות 2 סניפים');
      return;
    }

    const selectedBranchesData = allBranches.filter(b => selectedBranches.includes(b.id));

    optimizeMutation.mutate({
      driver_id: driverId,
      origin_location: originLocation || undefined,
      selected_date: selectedDate,
      selected_branches: selectedBranchesData
    });
  };

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
      >
        <Zap className="w-4 h-4 ml-2" />
        אופטמז מסלול דינמי
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Zap className="w-5 h-5 text-purple-600" />
              אופטימיזציה דינמית של מסלול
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
                <Input
                  placeholder="הזן כתובת התחלה"
                  value={originLocation}
                  onChange={(e) => setOriginLocation(e.target.value)}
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
                <div className="flex justify-between items-center">
                  <Label>בחר סניפים ({selectedBranches.length} נבחרו)</Label>
                  <div className="flex gap-2">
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
                      variant={viewMode === 'zones' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('zones')}
                    >
                      <MapPin className="w-4 h-4 ml-1" />
                      אזורים
                    </Button>
                    <Button
                      type="button"
                      variant={viewMode === 'networks' ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setViewMode('networks')}
                    >
                      <List className="w-4 h-4 ml-1" />
                      רשתות
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={selectAllBranches}
                    >
                      בחר הכל
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={clearAllBranches}
                    >
                      נקה הכל
                    </Button>
                  </div>
                </div>

                <div className="relative">
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    placeholder={
                      viewMode === 'cities' ? 'חיפוש עיר...' : 
                      viewMode === 'zones' ? 'חיפוש אזור...' : 
                      viewMode === 'networks' ? 'חיפוש רשת...' :
                      'חיפוש סניף או לקוח...'
                    }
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
                      branch.city?.toLowerCase().includes(searchQuery.toLowerCase())
                    ).map(branch => (
                      <div
                        key={branch.id}
                        className="flex items-start gap-3 p-2 border rounded-lg hover:bg-gray-50 cursor-pointer"
                        onClick={() => toggleBranch(branch.id)}
                      >
                        <Checkbox
                          checked={selectedBranches.includes(branch.id)}
                          onCheckedChange={() => toggleBranch(branch.id)}
                        />
                        <div className="flex-1 space-y-1">
                          <p className="font-medium text-sm">{branch.customer_name} - {branch.branch_name}</p>
                          <p className="text-xs text-gray-500">{branch.address}, {branch.city}</p>
                        </div>
                      </div>
                    ))}
                    {allBranches.length === 0 && (
                      <p className="text-center text-gray-500 py-8 text-sm">
                        אין סניפים זמינים
                      </p>
                    )}
                  </div>
                ) : viewMode === 'cities' ? (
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
                                className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer text-sm"
                                onClick={() => toggleBranch(branch.id)}
                              >
                                <Checkbox
                                  checked={selectedBranches.includes(branch.id)}
                                  onCheckedChange={() => toggleBranch(branch.id)}
                                />
                                <span className="text-gray-700">
                                  {branch.customer_name} - {branch.branch_name}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {cities.length === 0 && (
                      <p className="text-center text-gray-500 py-8 text-sm">
                        אין ערים זמינות
                      </p>
                    )}
                  </div>
                ) : viewMode === 'zones' ? (
                  <div className="max-h-60 overflow-y-auto space-y-2 border rounded-lg p-3">
                    {zones.filter(zone => zone.toLowerCase().includes(searchQuery.toLowerCase())).map(zone => {
                      const zoneBranches = zonesWithBranches[zone];
                      const selectedCount = zoneBranches.filter(b => selectedBranches.includes(b.id)).length;
                      
                      return (
                        <div key={zone} className="border rounded-lg p-2 space-y-2">
                          <div className="flex items-center gap-3">
                            <Checkbox
                              checked={isZoneSelected(zone)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  selectAllInZone(zone);
                                } else {
                                  deselectAllInZone(zone);
                                }
                              }}
                            />
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-green-600" />
                                <p className="font-bold">{zone}</p>
                                <span className="text-sm text-gray-500">
                                  ({selectedCount}/{zoneBranches.length} נבחרו)
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="mr-7 space-y-1">
                            {zoneBranches.map(branch => (
                              <div
                                key={branch.id}
                                className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer text-sm"
                                onClick={() => toggleBranch(branch.id)}
                              >
                                <Checkbox
                                  checked={selectedBranches.includes(branch.id)}
                                  onCheckedChange={() => toggleBranch(branch.id)}
                                />
                                <span className="text-gray-700">
                                  {branch.customer_name} - {branch.branch_name} ({branch.city})
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {zones.length === 0 && (
                      <p className="text-center text-gray-500 py-8 text-sm">
                        אין אזורי חלוקה זמינים
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto space-y-2 border rounded-lg p-3">
                    {networks.filter(network => network.toLowerCase().includes(searchQuery.toLowerCase())).map(network => {
                      const networkBranches = networksWithBranches[network];
                      const selectedCount = networkBranches.filter(b => selectedBranches.includes(b.id)).length;
                      
                      return (
                        <div key={network} className="border rounded-lg p-2 space-y-2">
                          <div className="flex items-center gap-3">
                            <Checkbox
                              checked={isNetworkSelected(network)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  selectAllInNetwork(network);
                                } else {
                                  deselectAllInNetwork(network);
                                }
                              }}
                            />
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <List className="w-4 h-4 text-purple-600" />
                                <p className="font-bold">{network}</p>
                                <span className="text-sm text-gray-500">
                                  ({selectedCount}/{networkBranches.length} סניפים)
                                </span>
                              </div>
                            </div>
                          </div>
                          
                          <div className="mr-7 space-y-1">
                            {networkBranches.map(branch => (
                              <div
                                key={branch.id}
                                className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer text-sm"
                                onClick={() => toggleBranch(branch.id)}
                              >
                                <Checkbox
                                  checked={selectedBranches.includes(branch.id)}
                                  onCheckedChange={() => toggleBranch(branch.id)}
                                />
                                <span className="text-gray-700">
                                  {branch.branch_name} - {branch.city}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {networks.length === 0 && (
                      <p className="text-center text-gray-500 py-8 text-sm">
                        אין רשתות זמינות
                      </p>
                    )}
                  </div>
                )}
              </div>

              <Button
                onClick={handleOptimize}
                disabled={optimizeMutation.isPending}
                className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
              >
                {optimizeMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                    מבצע אופטימיזציה...
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 ml-2" />
                    אופטמז מסלול
                  </>
                )}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="bg-green-100 border border-green-300 rounded-lg p-3 text-center">
                <p className="text-green-800 font-semibold">✅ המסלול נוצר בהצלחה!</p>
                <p className="text-sm text-green-700 mt-1">המסלול נשמר במערכת ומוכן לשימוש</p>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4 text-center">
                    <Route className="w-6 h-6 text-purple-600 mx-auto mb-2" />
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
                    <MapPin className="w-6 h-6 text-green-600 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">תחנות</p>
                    <p className="text-2xl font-bold">{result.stops_count}</p>
                  </CardContent>
                </Card>
              </div>

              <div className="space-y-2">
                <h4 className="font-semibold flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-purple-600" />
                  סדר התחנות האופטימלי:
                </h4>
                <div className="bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-200 rounded-lg p-3">
                  <div className="max-h-80 overflow-y-auto space-y-2">
                    {result.stops && result.stops.map((stop, index) => (
                      <div key={index} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-gray-200 shadow-sm">
                        <div className="flex flex-col items-center gap-1">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white ${
                            index === 0 ? 'bg-green-600' : 
                            index === result.stops.length - 1 ? 'bg-red-600' : 
                            'bg-purple-600'
                          }`}>
                            {index + 1}
                          </div>
                          {index < result.stops.length - 1 && (
                            <div className="w-0.5 h-8 bg-purple-300" />
                          )}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-start justify-between">
                            <div>
                              <p className="font-semibold text-gray-900">{stop.customer_name}</p>
                              <p className="text-sm text-gray-600">{stop.branch_name}</p>
                              <p className="text-xs text-gray-500 mt-1">{stop.address}</p>
                            </div>
                            <div className="text-left">
                              {index === 0 && (
                                <span className="inline-block px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full font-medium">
                                  נקודת התחלה
                                </span>
                              )}
                              {index === result.stops.length - 1 && (
                                <span className="inline-block px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full font-medium">
                                  תחנה אחרונה
                                </span>
                              )}
                            </div>
                          </div>
                          {stop.distance_km && (
                            <div className="flex gap-4 mt-2 text-xs text-gray-500">
                              <span>📍 {stop.distance_km} ק״מ</span>
                              <span>⏱️ {stop.duration_traffic_minutes} דק׳</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <Button
                onClick={() => {
                  setResult(null);
                  setOpen(false);
                  window.location.reload();
                }}
                className="w-full"
              >
                סגור וחזור למסלולים
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}