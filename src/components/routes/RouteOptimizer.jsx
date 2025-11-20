import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { X, Zap, Loader2, CheckCircle, MapPin, List, Search } from 'lucide-react';
import { toast } from 'sonner';

export default function RouteOptimizer({ onClose }) {
  const [formData, setFormData] = useState({
    route_name: `מסלול ${new Date().toLocaleDateString('he-IL')}`,
    route_date: new Date().toISOString().split('T')[0],
    driver_id: '',
    loading_point: '',
    selectedOrders: [],
    start_time: '08:00'
  });
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [optimizationResult, setOptimizationResult] = useState(null);
  const [viewMode, setViewMode] = useState('branches'); // 'branches' or 'cities'
  const [searchQuery, setSearchQuery] = useState('');
  const [useWazeOptimization, setUseWazeOptimization] = useState(false);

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
      const loadingPointAddress = loadingPoint ? `${loadingPoint.address}` : formData.loading_point;

      // Call AI to optimize route
      const prompt = useWazeOptimization 
        ? `אתה מומחה בסידור מסלולי משלוחים בישראל כמו Circuit ו-Google Maps.
חשוב מאוד: השתמש ב-Google Maps/Waze בזמן אמת עם נתוני כבישים מדויקים בישראל!

📍 נקודת יציאה: ${loadingPointAddress}
🕐 שעת יציאה: ${formData.start_time}
📅 תאריך: ${formData.route_date}
🚚 קיבולת: ${selectedDriver.max_capacity || 500} קרטונים

📦 יעדי משלוח בישראל:
${selectedBranches.map((b, i) => `${i + 1}. ${b.customer_name} - ${b.branch_name}
   📍 ${b.address}, ${b.city}`).join('\n\n')}

⚡ אלגוריתם אופטימיזציה מתקדם:

שלב 1️⃣ - חישוב מטריצת מרחקים (CRITICAL):
• השתמש ב-Google Maps Directions API עם כבישי ישראל
• חשב מרחק אמיתי בכבישים (לא אווירי!) בין:
  ✓ ${loadingPointAddress} → כל סניף
  ✓ כל סניף → כל סניף אחר
• חשב זמן נסיעה אמיתי (כולל פקקים בשעה ${formData.start_time})
• דוגמה: מ-${loadingPointAddress} לקריית גת = כ-X ק"מ, לרווחה = Y ק"מ
• קריית גת → רווחה = Z ק"מ (בכבישים, לא במפה!)

שלב 2️⃣ - Nearest Neighbor עם מרחקים אמיתיים:
1. התחל מ: ${loadingPointAddress}
2. לכל צעד, מצא את היעד הקרוב ביותר שטרם ביקרת
3. "קרוב ביותר" = מרחק בכבישים (ק"מ) + זמן נסיעה (דק׳)
4. דוגמה: אם מצפון → מנשה=20ק"מ, קריית גת=50ק"מ, רווחה=35ק"מ
   אז הסדר: מצפון→מנשה→רווחה→קריית גת

שלב 3️⃣ - חישוב זמני הגעה:
• התחל ${formData.start_time}
• לכל סניף הוסף:
  ✓ זמן נסיעה אמיתי (Google Maps)
  ✓ 15 דקות פריקה
• דוגמה: 08:00 + 45 דק׳ נסיעה + 15 דק׳ פריקה = 09:00

שלב 4️⃣ - תוצאות:
• מרחק כולל (בכבישים, לא אווירי!)
• זמן כולל (נסיעה + פריקות)
• ציון אופטימיזציה (על בסיס יעילות המסלול)

החזר JSON:
{
  "stops": [
    {
      "stop_number": 1,
      "customer_name": "שם",
      "branch_name": "סניף",
      "address": "כתובת",
      "estimated_arrival": "08:30",
      "status": "ממתין",
      "boxes_planned": 0
    }
  ],
  "optimization_score": 85,
  "total_distance": 45,
  "estimated_duration": 180
}`
        : `אתה מומחה בסידור מסלולי משלוחים בישראל כמו Circuit.

📍 נקודת יציאה: ${loadingPointAddress}
🕐 שעת יציאה: ${formData.start_time}
🚚 קיבולת: ${selectedDriver.max_capacity || 500} קרטונים

📦 יעדי משלוח:
${selectedBranches.map((b, i) => `${i + 1}. ${b.customer_name} - ${b.branch_name}
   📍 ${b.address}, ${b.city}`).join('\n\n')}

⚡ אלגוריתם Nearest Neighbor המשופר:

שלב 1️⃣ - חישוב מרחקים גיאוגרפיים:
• חשב מרחק (ק"מ) בין כל זוג כתובות בישראל
• השתמש במרחקי כבישים משוערים (לא קו אווירי!)
• לדוגמה: 
  - מצפון למנשה = 15 ק"מ
  - מנשה לרווחה = 25 ק"מ  
  - מנשה לקריית גת = 45 ק"מ
  - רווחה לקריית גת = 22 ק"מ

שלב 2️⃣ - בניית המסלול (Nearest Neighbor):
1. התחל מ-${loadingPointAddress}
2. בחר תמיד את הסניף הקרוב ביותר שטרם ביקרת
3. המרחק = מרחק בכבישים (לא אווירי)
4. דוגמה: ${loadingPointAddress}→הקרוב→הקרוב לו→...

שלב 3️⃣ - זמני הגעה:
• התחל ${formData.start_time}
• הוסף לכל סניף: זמן_נסיעה + 15 דקות פריקה
• העריך זמן נסיעה לפי מרחק (60 קמ״ש ממוצע)

שלב 4️⃣ - תוצאות:
• מרחק כולל (ק"מ)
• זמן כולל (דקות)
• ציון (0-100)

החזר JSON:
{
  "stops": [
    {
      "stop_number": 1,
      "customer_name": "שם",
      "branch_name": "סניף",
      "address": "כתובת",
      "estimated_arrival": "08:30",
      "status": "ממתין",
      "boxes_planned": 0
    }
  ],
  "optimization_score": 85,
  "total_distance": 45,
  "estimated_duration": 180
}`;

      const result = await base44.integrations.Core.InvokeLLM({
        prompt: prompt,
        add_context_from_internet: useWazeOptimization,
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
                  boxes_planned: { type: "number" }
                }
              }
            },
            optimization_score: { type: "number" },
            total_distance: { type: "number" },
            estimated_duration: { type: "number" }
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
    } catch (error) {
      toast.error('שגיאה באופטימיזציה');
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
                        <div className="flex-1">
                          <p className="font-medium">{branch.customer_name} - {branch.branch_name}</p>
                          <p className="text-sm text-gray-500">
                            {branch.address}, {branch.city} • {branch.delivery_zone}
                          </p>
                        </div>
                      </div>
                    ))}

                    {allBranches.length === 0 && (
                      <p className="text-center text-gray-500 py-8">
                        אין סניפים זמינים. הוסף סניפים ללקוחות כדי ליצור מסלולים
                      </p>
                    )}
                  </div>
                ) : (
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
                )}
              </div>

              {/* Waze Optimization Toggle */}
              <div className="flex items-center gap-3 p-4 border rounded-lg bg-blue-50">
                <Checkbox
                  id="waze-optimization"
                  checked={useWazeOptimization}
                  onCheckedChange={setUseWazeOptimization}
                />
                <Label htmlFor="waze-optimization" className="flex-1 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-blue-600" />
                    <span className="font-medium">אופטימיזציה חכמה עם Waze</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    חישוב מסלול מדויק לפי תנאי תנועה בזמן אמת, פקקים, וזמני נסיעה אמיתיים
                  </p>
                </Label>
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
                    {useWazeOptimization ? 'מחשב מסלול עם Waze...' : 'מבצע אופטימיזציה...'}
                  </>
                ) : (
                  <>
                    <Zap className="w-5 h-5 ml-2" />
                    {useWazeOptimization ? 'אופטמז מסלול עם Waze' : 'אופטמז מסלול'}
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

                {/* Stops */}
                <div className="space-y-2">
                  <h4 className="font-semibold">סדר התחנות המיטבי:</h4>
                  <div className="space-y-2">
                    {optimizationResult.stops.map((stop, index) => (
                      <div key={index} className="flex gap-3 p-3 border rounded-lg">
                        <div className="w-8 h-8 rounded-full bg-blue-500 text-white flex items-center justify-center font-bold flex-shrink-0">
                          {stop.stop_number}
                        </div>
                        <div className="flex-1">
                          <p className="font-medium">{stop.customer_name} - {stop.branch_name}</p>
                          <p className="text-sm text-gray-500">{stop.address}</p>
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