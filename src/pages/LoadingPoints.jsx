import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Phone, Clock, Plus, Edit, Package, TrendingUp, Trash2 } from 'lucide-react';
import LoadingPointForm from '../components/loading/LoadingPointForm';
import AddressLink from '../components/common/AddressLink';
import { toast } from 'sonner';

export default function LoadingPoints() {
  const [showForm, setShowForm] = useState(false);
  const [editingPoint, setEditingPoint] = useState(null);
  const queryClient = useQueryClient();

  const { data: loadingPoints = [] } = useQuery({
    queryKey: ['loading-points'],
    queryFn: () => base44.entities.LoadingPoint.list(),
  });

  const deletePointMutation = useMutation({
    mutationFn: (id) => base44.entities.LoadingPoint.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['loading-points'] });
      toast.success('נקודת העמסה נמחקה בהצלחה');
    },
  });

  const { data: routes = [] } = useQuery({
    queryKey: ['routes'],
    queryFn: () => base44.entities.Route.list(),
  });

  const getTodayStats = (pointName) => {
    const today = new Date().toISOString().split('T')[0];
    const todayRoutes = routes.filter(r => 
      r.route_date === today && 
      r.loading_point === pointName
    );
    
    return {
      activeDrivers: todayRoutes.filter(r => r.status === 'פעיל').length,
      totalBoxes: todayRoutes.reduce((sum, r) => sum + (r.boxes_loaded || 0), 0),
      completedRoutes: todayRoutes.filter(r => r.status === 'הושלם').length
    };
  };

  const regionColors = {
    'צפון': 'bg-blue-100 text-blue-700',
    'מרכז': 'bg-green-100 text-green-700',
    'דרום': 'bg-orange-100 text-orange-700'
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">נקודות העמסה</h1>
          <p className="text-gray-500 mt-1">{loadingPoints.length} נקודות פעילות</p>
        </div>
        <Button onClick={() => { setEditingPoint(null); setShowForm(true); }}>
          <Plus className="w-4 h-4 ml-2" />
          נקודת העמסה חדשה
        </Button>
      </div>

      {showForm && (
        <LoadingPointForm
          point={editingPoint}
          onClose={() => { setShowForm(false); setEditingPoint(null); }}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loadingPoints.map((point) => {
          const stats = getTodayStats(point.name);
          return (
            <Card key={point.id} className="hover:shadow-lg transition-all">
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start">
                  <div className="flex items-start gap-3">
                    <div className="bg-gradient-to-br from-blue-500 to-green-500 p-3 rounded-xl">
                      <MapPin className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <CardTitle className="text-xl">{point.name}</CardTitle>
                      <Badge className={`mt-2 ${regionColors[point.region]}`}>
                        {point.location?.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => { setEditingPoint(point); setShowForm(true); }}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        if (confirm('למחוק את נקודת ההעמסה?')) {
                          deletePointMutation.mutate(point.id);
                        }
                      }}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                </div>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <div className="space-y-2 text-sm">
                  <div className="flex items-start gap-2 text-gray-600">
                    <AddressLink address={point.address} city={point.location} className="text-sm" />
                  </div>
                  {point.phone && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Phone className="w-4 h-4" />
                      <span>{point.phone}</span>
                    </div>
                  )}
                  {point.opening_hours && (
                    <div className="flex items-center gap-2 text-gray-600">
                      <Clock className="w-4 h-4" />
                      <span>{point.opening_hours}</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t">
                  <p className="text-xs text-gray-500 mb-2">פעילות היום</p>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-blue-50 p-2 rounded-lg text-center">
                      <p className="text-xs text-gray-500">נהגים</p>
                      <p className="text-lg font-bold text-blue-600">{stats.activeDrivers}</p>
                    </div>
                    <div className="bg-green-50 p-2 rounded-lg text-center">
                      <p className="text-xs text-gray-500">קרטונים</p>
                      <p className="text-lg font-bold text-green-600">{stats.totalBoxes}</p>
                    </div>
                    <div className="bg-purple-50 p-2 rounded-lg text-center">
                      <p className="text-xs text-gray-500">מסלולים</p>
                      <p className="text-lg font-bold text-purple-600">{stats.completedRoutes}</p>
                    </div>
                  </div>
                </div>

                {point.capacity && (
                  <div className="pt-3 border-t">
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-gray-500">קיבולת יומית</span>
                      <span className="font-bold">{point.capacity.toLocaleString()} קרטונים</span>
                    </div>
                    <div className="mt-2 bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-gradient-to-r from-blue-500 to-green-500 h-2 rounded-full"
                        style={{ width: `${Math.min((stats.totalBoxes / point.capacity) * 100, 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {loadingPoints.length === 0 && (
        <Card>
          <CardContent className="p-12 text-center">
            <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">אין נקודות העמסה. הוסף נקודה ראשונה</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}