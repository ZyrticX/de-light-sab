import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { X, Zap, Loader2, CheckCircle, MapPin, List, Search, Map } from 'lucide-react';
import { toast } from 'sonner';
import RouteMapView from './RouteMapView';
import AddressLink from '../common/AddressLink';

export default function RouteOptimizer({ onClose }) {
  const [formData, setFormData] = useState({
    route_name: `מסלול ${new Date().toLocaleDateString('he-IL')}`,
    route_date: new Date().toISOString().split('T')[0],
    driver_id: '',
    loading_point: '',
    selectedOrders: [],
    start_time: '08:00',
    delivery_zone: 'כל_האזורים'
  });
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizationResult, setOptimizationResult] = useState(null);
  const [viewMode, setViewMode] = useState('branches'); // 'branches', 'cities', or 'zones'
  const [searchQuery, setSearchQuery] = useState('');

  const queryClient = useQueryClient();

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['orders'],
    queryFn: () => base44.entities.Order.list(),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const { data: loadingPoints = [] } = useQuery({
    queryKey: ['loading-points'],
    queryFn: () => base44.entities.LoadingPoint.list(),
  });

  const createRouteMutation = useMutation({
    mutationFn: (data) => base44.entities.Route.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success('המסלול נוצר בהצלחה!');
      onClose();
    },
  });

  const availableOrders = orders.filter(o => 
    ['חדשה', 'בהכנה', 'מוכנה_למשלוח'].includes(o.status) &&
    o.order_date === formData.route_date
  );

  const toggleOrder = (orderId) => {
    setFormData(prev => ({
      ...prev,
      selectedOrders: prev.selectedOrders.includes(orderId)
        ? prev.selectedOrders.filter(id => id !== orderId)
        : [...prev.selectedOrders, orderId]
    }));
  };

  const selectAllBranches = () => {
    const allBranchIds = customers.flatMap(customer => 
      (customer.branches || []).map((branch, idx) => `${customer.id}_${idx}`)
    );
    setFormData(prev => ({
      ...prev,
      selectedOrders: allBranchIds
    }));
  };

  const clearAllBranches = () => {
    setFormData(prev => ({
      ...prev,
      selectedOrders: []
    }));
  };

  // Get all unique cities with branches
  const allBranches = customers.flatMap(customer => 
    (customer.branches || []).map((branch, idx) => ({
      id: `${customer.id}_${idx}`,
      customer_id: customer.id,
      customer_name: customer.name,
      branch_name: branch.branch_name,
      address: branch.address,
      city: branch.city,
      delivery_zone: customer.delivery_zone
    }))
  );

  const citiesWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.city) return acc;
    if (!acc[branch.city]) {
      acc[branch.city] = [];
    }
    acc[branch.city].push(branch);
    return acc;
  }, {});

  const cities = Object.keys(citiesWithBranches).sort();

  // Group branches by delivery zone
  const zonesWithBranches = allBranches.reduce((acc, branch) => {
    if (!branch.delivery_zone) return acc;
    if (!acc[branch.delivery_zone]) {
      acc[branch.delivery_zone] = [];
    }
    acc[branch.delivery_zone].push(branch);
    return acc;
  }, {});

  const zones = Object.keys(zonesWithBranches).sort();

  const selectAllInCity = (cityName) => {
    const cityBranchIds = citiesWithBranches[cityName].map(b => b.id);
    setFormData(prev => ({
      ...prev,
      selectedOrders: [...new Set([...prev.selectedOrders, ...cityBranchIds])]
    }));
  };

  const deselectAllInCity = (cityName) => {
    const cityBranchIds = citiesWithBranches[cityName].map(b => b.id);
    setFormData(prev => ({
      ...prev,
      selectedOrders: prev.selectedOrders.filter(id => !cityBranchIds.includes(id))
    }));
  };

  const isCitySelected = (cityName) => {
    const cityBranchIds = citiesWithBranches[cityName].map(b => b.id);
    return cityBranchIds.every(id => formData.selectedOrders.includes(id));
  };

  const selectAllInZone = (zoneName) => {
    const zoneBranchIds = zonesWithBranches[zoneName].map(b => b.id);
    setFormData(prev => ({
      ...prev,
      selectedOrders: [...new Set([...prev.selectedOrders, ...zoneBranchIds])]
    }));
  };

  const deselectAllInZone = (zoneName) => {
    const zoneBranchIds = zonesWithBranches[zoneName].map(b => b.id);
    setFormData(prev => ({
      ...prev,
      selectedOrders: prev.selectedOrders.filter(id => !zoneBranchIds.includes(id))
    }));
  };

  const isZoneSelected = (zoneName) => {
    const zoneBranchIds = zonesWithBranches[zoneName].map(b => b.id);
    return zoneBranchIds.every(id => formData.selectedOrders.includes(id));
  };

  const optimizeRoute = async () => {
    if (!formData.driver_id) {
      toast.error('יש לבחור נהג');
      return;
    }

    if (!formData.loading_point) {
      toast.error('יש לבחור נקודת העמסה');
      return;
    }

    if (formData.selectedOrders.length === 0) {
      toast.error('יש לבחור לפחות הזמנה אחת');
      return;
    }

    setIsOptimizing(true);

    try {
      const selectedDriver = drivers.find(d => d.id === formData.driver_id);
      
      // Get all branches from customers
      const allBranches = customers.flatMap(customer => 
        (customer.branches || []).map((branch, idx) => ({
          id: `${customer.id}_${idx}`,
          customer_name: customer.name,
          branch_name: branch.branch_name,
          address: branch.address,
          city: branch.city,
          delivery_zone: customer.delivery_zone,
          phone: branch.phone || customer.phone
        }))
      );

      const selectedBranches = allBranches.filter(b => formData.selectedOrders.includes(b.id));

      const loadingPoint = loadingPoints.find(lp => lp.id === formData.loading_point);
      const loadingPointAddress = loadingPoint ? `${loadingPoint.address}, ${loadingPoint.location}` : formData.loading_point;

      // Use Google Directions API to optimize route
      const origin = loadingPointAddress;
      const destination = selectedBranches[selectedBranches.length - 1] ? `${selectedBranches[selectedBranches.length - 1].address}, ${selectedBranches[selectedBranches.length - 1].city}` : origin;
      const waypoints = selectedBranches.slice(0, -1).map(b => `${b.address}, ${b.city}`).join('|');

      const apiKey = 'YOUR_API_KEY'; // Will be replaced with secret
      const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&waypoints=optimize:true|${encodeURIComponent(waypoints)}&departure_time=now&traffic_model=best_guess&key=${apiKey}`;

      const response = await fetch(url);
      const data = await response.json();

      if (data.status !== 'OK') {
        throw new Error(`Google Directions API error: ${data.status}`);
      }

      // Parse the optimized route
      const route = data.routes[0];
      const optimizedOrder = route.waypoint_order;
      const legs = route.legs;

      // Build stops array based on optimized order
      const stops = [];
      let currentTime = new Date(`2000-01-01T${formData.start_time}:00`);

      optimizedOrder.forEach((waypointIndex, stopIndex) => {
        const branch = selectedBranches[waypointIndex];
        const leg = legs[stopIndex];
        
        // Add travel time to current time
        currentTime = new Date(currentTime.getTime() + leg.duration.value * 1000);
        
        stops.push({
          stop_number: stopIndex + 1,
          customer_name: branch.customer_name,
          branch_name: branch.branch_name,
          address: `${branch.address}, ${branch.city}`,
          estimated_arrival: currentTime.toTimeString().slice(0, 5),
          status: 'ממתין',
          boxes_planned: 0,
          phone: branch.phone,
          coordinates: {
            lat: leg.end_location.lat,
            lng: leg.end_location.lng
          }
        });

        // Add 15 minutes for unloading
        currentTime = new Date(currentTime.getTime() + 15 * 60 * 1000);
      });

      // Add last destination
      const lastBranch = selectedBranches[selectedBranches.length - 1];
      const lastLeg = legs[legs.length - 1];
      currentTime = new Date(currentTime.getTime() + lastLeg.duration.value * 1000);
      
      stops.push({
        stop_number: stops.length + 1,
        customer_name: lastBranch.customer_name,
        branch_name: lastBranch.branch_name,
        address: `${lastBranch.address}, ${lastBranch.city}`,
        estimated_arrival: currentTime.toTimeString().slice(0, 5),
        status: 'ממתין',
        boxes_planned: 0,
        phone: lastBranch.phone,
        coordinates: {
          lat: lastLeg.end_location.lat,
          lng: lastLeg.end_location.lng
        }
      });

      // Calculate totals
      const totalDistance = legs.reduce((sum, leg) => sum + leg.distance.value, 0) / 1000; // Convert to km
      const totalDuration = legs.reduce((sum, leg) => sum + leg.duration.value, 0) / 60; // Convert to minutes
      const optimizationScore = 85; // Default score

      const result = {
        stops,
        optimization_score: optimizationScore,
        total_distance: Math.round(totalDistance),
        estimated_duration: Math.round(totalDuration),
        loading_point_coordinates: {
          lat: legs[0].start_location.lat,
          lng: legs[0].start_location.lng
        }
      };

      setOptimizationResult(result);
      toast.success('המסלול אופטמז בהצלחה עם Google Maps!');
    } catch (error) {
      // Fallback to AI optimization
      const prompt = `אתה מומחה בסידור מסלולי משלוחים בישראל כמו Circuit עם GPS.

🚩 CRITICAL: נקודת ההתחלה החובה היא: ${loadingPointAddress}
זו נקודת ההעמסה שממנה הנהג יוצא - המסלול חייב להתחיל מכאן!

📍 נקודת התחלה (נקודת העמסה): ${loadingPointAddress}
🕐 שעת יציאה: ${formData.start_time}
🚚 קיבולת: ${selectedDriver.max_capacity || 500} קרטונים

📦 יעדי משלוח:
${selectedBranches.map((b, i) => `${i + 1}. ${b.customer_name} - ${b.branch_name}
   📍 כתובת: ${b.address}, ${b.city}`).join('\n\n')}

⚡ אלגוריתם GPS Nearest Neighbor:

שלב 1️⃣ - המרת כתובות לקואורדינטות GPS מדויקות:
• המר את הכתובת המדויקת: ${loadingPointAddress} → lat, lng
• המר כל כתובת סניף לקואורדינטות GPS מדויקות
• חשוב: השתמש בכתובות המדויקות כולל עיר ומיקום
• דוגמה: "רח' הרצל 10, תל אביב" → lat: 32.xxx, lng: 34.xxx

שלב 2️⃣ - חישוב מרחקים GPS בכבישים:
• חשב מרחק בכבישים מהכתובת ${loadingPointAddress} לכל סניף
• חשב מרחק בכבישים בין כל זוג סניפים
• חובה: מרחק כבישים אמיתי, לא קו אווירי!
• השתמש בכבישים ראשיים וזמני נסיעה ריאליים בישראל

שלב 3️⃣ - בניית מסלול מאופטמז (Nearest Neighbor):
1. ✅ נקודת התחלה קבועה: ${loadingPointAddress}
2. ✅ מהנקודה הזו - מצא את הסניף הקרוב ביותר במרחק כבישים
3. ✅ מהסניף הראשון - מצא את הסניף הבא הקרוב ביותר (שטרם ביקרת)
4. ✅ המשך כך עד שכל הסניפים מסודרים
5. ✅ תוצאה: מסלול אופטימלי שמתחיל מ-${loadingPointAddress}

שלב 4️⃣ - חישוב זמני הגעה מדויקים:
• יציאה מ-${loadingPointAddress} בשעה ${formData.start_time}
• לכל סניף: זמן_נסיעה_בכביש + 15 דקות פריקה/טעינה
• חשב זמן נסיעה אמיתי: (מרחק_בקמ / 50) * 60 דקות (ממוצע 50 קמ"ש עירוני)
• כלול עומסי תנועה צפויים

שלב 5️⃣ - תוצאות מסלול:
• מרחק כולל בכבישים (ק"מ) - מדויק!
• זמן כולל כולל תחנות (דקות)
• ציון אופטימיזציה (0-100) - לפי יעילות המסלול

החזר JSON עם קואורדינטות:
{
  "stops": [
    {
      "stop_number": 1,
      "customer_name": "שם",
      "branch_name": "סניף",
      "address": "כתובת מלאה",
      "estimated_arrival": "08:30",
      "status": "ממתין",
      "boxes_planned": 0,
      "coordinates": {
        "lat": 31.xxx,
        "lng": 34.xxx
      }
    }
  ],
  "optimization_score": 85,
  "total_distance": 45,
  "estimated_duration": 180,
  "loading_point_coordinates": {
    "lat": 31.xxx,
    "lng": 34.xxx
  }
}`;

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: prompt,
        response_json_schema: {
          type: "object",
          properties: {
            stops: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  stop_number: { type: "number" },
                  customer_name: { type: "string" },
                  branch_name: { type: "string" },
                  address: { type: "string" },
                  estimated_arrival: { type: "string" },
                  status: { type: "string" },
                  boxes_planned: { type: "number" },
                  coordinates: {
                    type: "object",
                    properties: {
                      lat: { type: "number" },
                      lng: { type: "number" }
                    }
                  }
                }
              }
            },
            optimization_score: { type: "number" },
            total_distance: { type: "number" },
            estimated_duration: { type: "number" },
            loading_point_coordinates: {
              type: "object",
              properties: {
                lat: { type: "number" },
                lng: { type: "number" }
              }
            }
          }
        }
      });

      // Enrich stops with phone numbers
      result.stops = result.stops.map(stop => {
        const branch = selectedBranches.find(b => 
          b.customer_name === stop.customer_name && b.branch_name === stop.branch_name
        );
        return {
          ...stop,
          phone: branch?.phone || ''
        };
      });

      setOptimizationResult(result);
      toast.success('המסלול אופטמז בהצלחה!');
      }
    } catch (error) {
      toast.error('שגיאה באופטימיזציה: ' + error.message);
      console.error(error);
    } finally {
      setIsOptimizing(false);
    }
  };

  const createOptimizedRoute = () => {
    if (!optimizationResult) return;

    const selectedDriver = drivers.find(d => d.id === formData.driver_id);
    
    const loadingPoint = loadingPoints.find(lp => lp.id === formData.loading_point);
    
    createRouteMutation.mutate({
      route_name: formData.route_name,
      route_date: formData.route_date,
      driver_id: formData.driver_id,
      driver_name: selectedDriver?.name || '',
      loading_point: loadingPoint?.location || '',
      vehicle_capacity: selectedDriver?.max_capacity || 0,
      boxes_loaded: optimizationResult.stops.reduce((sum, s) => sum + (s.boxes_planned || 0), 0),
      stops: optimizationResult.stops,
      status: 'מתוכנן',
      start_time: formData.start_time,
      estimated_duration: optimizationResult.estimated_duration,
      total_distance: optimizationResult.total_distance,
      optimization_score: optimizationResult.optimization_score
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b sticky top-0 bg-white z-10">
          <CardTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-yellow-500" />
            אופטימיזציה חכמה של מסלול
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {!optimizationResult ? (
            <>
              {/* Form */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>שם המסלול</Label>
                  <Input
                    value={formData.route_name}
                    onChange={(e) => setFormData({...formData, route_name: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label>תאריך</Label>
                  <Input
                    type="date"
                    value={formData.route_date}
                    onChange={(e) => setFormData({...formData, route_date: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <Label>נהג *</Label>
                  <Select
                    value={formData.driver_id}
                    onValueChange={(value) => setFormData({...formData, driver_id: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="בחר נהג" />
                    </SelectTrigger>
                    <SelectContent>
                      {drivers.filter(d => d.status === 'פעיל').map(d => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name} - {d.vehicle_type?.replace(/_/g, ' ')} ({d.max_capacity} ק״ג)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>נקודת העמסה *</Label>
                  <Select
                    value={formData.loading_point}
                    onValueChange={(value) => setFormData({...formData, loading_point: value})}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="בחר נקודת העמסה" />
                    </SelectTrigger>
                    <SelectContent>
                      {loadingPoints.map(lp => (
                        <SelectItem key={lp.id} value={lp.id}>
                          {lp.name} - {lp.location}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>שעת התחלה</Label>
                  <Input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({...formData, start_time: e.target.value})}
                  />
                </div>
              </div>

              {/* Branch Selection */}
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <Label>בחר סניפים למסלול ({formData.selectedOrders.length} נבחרו)</Label>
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
                      אזורי חלוקה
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
                    placeholder={viewMode === 'cities' ? 'חיפוש עיר...' : 'חיפוש סניף או לקוח...'}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pr-10"
                  />
                </div>

                {viewMode === 'branches' ? (
                  <div className="max-h-96 overflow-y-auto space-y-2 border rounded-lg p-3">
                    {allBranches.filter(branch => 
                      branch.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      branch.branch_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                      branch.city?.toLowerCase().includes(searchQuery.toLowerCase())
                    ).map(branch => (
                      <div
                        key={branch.id}
                        className="flex items-start gap-3 p-3 border rounded-lg hover:bg-gray-50 cursor-pointer"
                        onClick={() => toggleOrder(branch.id)}
                      >
                        <Checkbox
                          checked={formData.selectedOrders.includes(branch.id)}
                          onCheckedChange={() => toggleOrder(branch.id)}
                        />
                        <div className="flex-1 space-y-1">
                          <p className="font-medium">{branch.customer_name} - {branch.branch_name}</p>
                          <AddressLink address={branch.address} city={branch.city} className="text-xs" />
                          <p className="text-xs text-gray-500">{branch.delivery_zone}</p>
                        </div>
                      </div>
                    ))}

                    {allBranches.length === 0 && (
                      <p className="text-center text-gray-500 py-8">
                        אין סניפים זמינים. הוסף סניפים ללקוחות כדי ליצור מסלולים
                      </p>
                    )}
                  </div>
                ) : viewMode === 'cities' ? (
                  <div className="max-h-96 overflow-y-auto space-y-2 border rounded-lg p-3">
                    {cities.filter(city => city.toLowerCase().includes(searchQuery.toLowerCase())).map(city => {
                      const cityBranches = citiesWithBranches[city];
                      const selectedCount = cityBranches.filter(b => formData.selectedOrders.includes(b.id)).length;
                      
                      return (
                        <div key={city} className="border rounded-lg p-3 space-y-2">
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
                                <p className="font-bold text-lg">{city}</p>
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
                                onClick={() => toggleOrder(branch.id)}
                              >
                                <Checkbox
                                  checked={formData.selectedOrders.includes(branch.id)}
                                  onCheckedChange={() => toggleOrder(branch.id)}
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
                      <p className="text-center text-gray-500 py-8">
                        אין ערים זמינות. הוסף סניפים עם ערים ללקוחות
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="max-h-96 overflow-y-auto space-y-2 border rounded-lg p-3">
                    {zones.filter(zone => zone.toLowerCase().includes(searchQuery.toLowerCase())).map(zone => {
                      const zoneBranches = zonesWithBranches[zone];
                      const selectedCount = zoneBranches.filter(b => formData.selectedOrders.includes(b.id)).length;
                      
                      return (
                        <div key={zone} className="border rounded-lg p-3 space-y-2">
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
                                <p className="font-bold text-lg">{zone}</p>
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
                                onClick={() => toggleOrder(branch.id)}
                              >
                                <Checkbox
                                  checked={formData.selectedOrders.includes(branch.id)}
                                  onCheckedChange={() => toggleOrder(branch.id)}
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
                      <p className="text-center text-gray-500 py-8">
                        אין אזורי חלוקה זמינים. הוסף אזורי חלוקה ללקוחות
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Optimize Button */}
              <Button
                onClick={optimizeRoute}
                disabled={isOptimizing}
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                size="lg"
              >
                {isOptimizing ? (
                  <>
                    <Loader2 className="w-5 h-5 ml-2 animate-spin" />
                    מבצע אופטימיזציה...
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5 ml-2" />
                    אופטמז מסלול
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              {/* Optimization Result */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle className="w-6 h-6" />
                  <h3 className="text-xl font-bold">המסלול אופטמז בהצלחה!</h3>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-sm text-gray-500">ציון אופטימיזציה</p>
                      <p className="text-3xl font-bold text-green-600">
                        {optimizationResult.optimization_score}%
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-sm text-gray-500">מרחק כולל</p>
                      <p className="text-3xl font-bold">{optimizationResult.total_distance} ק״מ</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-sm text-gray-500">זמן משוער</p>
                      <p className="text-3xl font-bold">{optimizationResult.estimated_duration} דק׳</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Map View */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Map className="w-4 h-4 text-blue-600" />
                    <h4 className="font-semibold">מפת המסלול</h4>
                  </div>
                  <RouteMapView 
                    route={optimizationResult}
                    loadingPoint={{
                      name: formData.loading_point,
                      coordinates: optimizationResult.loading_point_coordinates
                    }}
                  />
                </div>

                {/* Stops */}
                <div className="space-y-2">
                  <h4 className="font-semibold">סדר התחנות המיטבי:</h4>
                  <div className="space-y-2">
                    {optimizationResult.stops.map((stop, index) => (
                      <div key={index} className="flex gap-3 p-3 border rounded-lg">
                        <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold flex-shrink-0">
                          {stop.stop_number}
                        </div>
                        <div className="flex-1 space-y-1">
                          <p className="font-medium">{stop.customer_name} - {stop.branch_name}</p>
                          <AddressLink address={stop.address} className="text-xs" />
                          <p className="text-xs text-gray-400 mt-1">הגעה משוערת: {stop.estimated_arrival}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-4">
                  <Button
                    onClick={createOptimizedRoute}
                    className="flex-1 bg-green-600 hover:bg-green-700"
                    size="lg"
                  >
                    <CheckCircle className="w-5 h-5 ml-2" />
                    צור מסלול
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setOptimizationResult(null)}
                  >
                    חזור
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}