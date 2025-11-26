import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { X, Calendar, Package, DollarSign, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import DriverWorkCalendar from './DriverWorkCalendar';

export default function DriverPaymentCard({ driver, onClose }) {
  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  
  const [periodStart, setPeriodStart] = useState(firstDayOfMonth.toISOString().split('T')[0]);
  const [periodEnd, setPeriodEnd] = useState(today.toISOString().split('T')[0]);
  const queryClient = useQueryClient();

  const { data: routes = [] } = useQuery({
    queryKey: ['routes'],
    queryFn: () => base44.entities.Route.list(),
  });

  const { data: workLogs = [] } = useQuery({
    queryKey: ['driver-work-logs', driver.id],
    queryFn: () => base44.entities.DriverWorkLog.filter({ driver_id: driver.id }, '-date'),
  });

  const createPaymentMutation = useMutation({
    mutationFn: (data) => base44.entities.DriverPayment.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['driver-payments'] });
      toast.success('התשלום נוצר בהצלחה');
      onClose();
    },
  });

  const driverRoutes = routes.filter(r => 
    r.driver_id === driver.id &&
    r.route_date >= periodStart &&
    r.route_date <= periodEnd &&
    r.status === 'הושלם'
  );

  const workedDaysInPeriod = workLogs.filter(log => 
    log.status === 'עבד' &&
    log.date >= periodStart &&
    log.date <= periodEnd
  ).length;

  const stats = {
    daysWorked: workedDaysInPeriod,
    routesCompleted: driverRoutes.length,
    totalBoxes: driverRoutes.reduce((sum, r) => sum + (r.boxes_delivered || 0), 0),
    totalCash: driverRoutes.reduce((sum, r) => sum + (r.cash_collected || 0), 0)
  };

  const [formData, setFormData] = useState({
    driver_id: driver.id,
    driver_name: driver.name,
    period_start: periodStart,
    period_end: periodEnd,
    days_worked: stats.daysWorked,
    routes_completed: stats.routesCompleted,
    total_boxes_delivered: stats.totalBoxes,
    base_salary: driver.daily_rate || 0,
    bonuses: 0,
    deductions: 0,
    total_payment: (driver.daily_rate || 0) * stats.daysWorked,
    payment_status: 'ממתין',
    notes: ''
  });

  // עדכון ימי עבודה בלבד
  React.useEffect(() => {
    setFormData(prev => ({ 
      ...prev, 
      days_worked: stats.daysWorked
    }));
  }, [stats.daysWorked]);

  // חישוב תשלום סופי = שכר יומי × ימי עבודה + בונוסים - ניכויים
  React.useEffect(() => {
    const total = (formData.base_salary || 0) * stats.daysWorked + (formData.bonuses || 0) - (formData.deductions || 0);
    setFormData(prev => ({ ...prev, total_payment: total }));
  }, [formData.base_salary, formData.bonuses, formData.deductions, stats.daysWorked]);

  const handleSubmit = (e) => {
    e.preventDefault();
    createPaymentMutation.mutate({
      ...formData,
      period_start: periodStart,
      period_end: periodEnd,
      days_worked: stats.daysWorked,
      routes_completed: stats.routesCompleted,
      total_boxes_delivered: stats.totalBoxes
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="w-full max-w-6xl py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Work Calendar */}
          <DriverWorkCalendar driver={driver} />

          {/* Payment Card */}
          <Card className="max-h-[90vh] overflow-y-auto">
        <CardHeader className="flex flex-row items-center justify-between border-b sticky top-0 bg-white z-10">
          <div>
            <CardTitle>כרטיס נהג - {driver.name}</CardTitle>
            <p className="text-sm text-gray-500 mt-1">{driver.phone}</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        
        <CardContent className="pt-6 space-y-6">
          {/* Period Selection */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>תחילת תקופה</Label>
              <Input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>סוף תקופה</Label>
              <Input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="bg-blue-50">
              <CardContent className="p-4 text-center">
                <Calendar className="w-6 h-6 text-blue-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-blue-600">{stats.daysWorked}</p>
                <p className="text-xs text-gray-600">ימי עבודה</p>
              </CardContent>
            </Card>
            
            <Card className="bg-green-50">
              <CardContent className="p-4 text-center">
                <TrendingUp className="w-6 h-6 text-green-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-green-600">{stats.routesCompleted}</p>
                <p className="text-xs text-gray-600">מסלולים</p>
              </CardContent>
            </Card>
            
            <Card className="bg-purple-50">
              <CardContent className="p-4 text-center">
                <Package className="w-6 h-6 text-purple-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-purple-600">{stats.totalBoxes}</p>
                <p className="text-xs text-gray-600">קרטונים</p>
              </CardContent>
            </Card>
            
            <Card className="bg-orange-50">
              <CardContent className="p-4 text-center">
                <DollarSign className="w-6 h-6 text-orange-600 mx-auto mb-2" />
                <p className="text-2xl font-bold text-orange-600">₪{stats.totalCash.toLocaleString()}</p>
                <p className="text-xs text-gray-600">כסף שנגבה</p>
              </CardContent>
            </Card>
          </div>

          {/* Routes List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">מסלולים בתקופה</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {driverRoutes.map((route) => (
                  <div key={route.id} className="flex justify-between items-center p-2 border rounded text-sm">
                    <div>
                      <p className="font-medium">{route.route_name}</p>
                      <p className="text-xs text-gray-500">{route.route_date}</p>
                    </div>
                    <div className="text-left">
                      <p className="font-medium">{route.boxes_delivered || 0} קרטונים</p>
                      <p className="text-xs text-gray-500">₪{route.cash_collected || 0}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Payment Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>שכר יומי</Label>
                <Input
                  type="number"
                  value={formData.base_salary}
                  onChange={(e) => setFormData({...formData, base_salary: parseFloat(e.target.value) || 0})}
                />
              </div>

              <div className="space-y-2">
                <Label>בונוסים</Label>
                <Input
                  type="number"
                  value={formData.bonuses}
                  onChange={(e) => setFormData({...formData, bonuses: parseFloat(e.target.value)})}
                />
              </div>

              <div className="space-y-2">
                <Label>ניכויים</Label>
                <Input
                  type="number"
                  value={formData.deductions}
                  onChange={(e) => setFormData({...formData, deductions: parseFloat(e.target.value)})}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>סטטוס תשלום</Label>
              <Select
                value={formData.payment_status}
                onValueChange={(value) => setFormData({...formData, payment_status: value})}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ממתין">ממתין</SelectItem>
                  <SelectItem value="שולם">שולם</SelectItem>
                  <SelectItem value="חלקי">חלקי</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>הערות</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({...formData, notes: e.target.value})}
                rows={3}
              />
            </div>

            <div className="bg-green-50 border-2 border-green-200 p-4 rounded-lg">
              <div className="flex justify-between items-center">
                <div>
                  <span className="text-lg font-medium">תשלום סופי:</span>
                  <p className="text-xs text-gray-500">
                    ₪{formData.base_salary} × {stats.daysWorked} ימים + ₪{formData.bonuses || 0} - ₪{formData.deductions || 0}
                  </p>
                </div>
                <span className="text-3xl font-bold text-green-600">
                  ₪{formData.total_payment?.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <Button type="submit" className="flex-1 bg-green-600 hover:bg-green-700">
                צור תשלום
              </Button>
              <Button type="button" variant="outline" onClick={onClose}>
                ביטול
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
        </div>
      </div>
    </div>
  );
}