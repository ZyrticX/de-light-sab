import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Edit, Truck, Phone, MapPin, Trash2 } from 'lucide-react';
import DriverForm from '../components/drivers/DriverForm';
import AddressLink from '../components/common/AddressLink';
import { toast } from 'sonner';

export default function Drivers() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingDriver, setEditingDriver] = useState(null);
  const queryClient = useQueryClient();

  const { data: drivers = [], isLoading } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list('-created_date'),
  });

  const deleteDriverMutation = useMutation({
    mutationFn: (id) => base44.entities.Driver.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['drivers'] });
      toast.success('הנהג נמחק בהצלחה');
    },
  });

  const filteredDrivers = drivers.filter(d =>
    d.name?.toLowerCase().includes(search.toLowerCase()) ||
    d.phone?.includes(search) ||
    d.vehicle_number?.includes(search)
  );

  const statusColors = {
    'פעיל': 'bg-green-100 text-green-700',
    'בחופש': 'bg-yellow-100 text-yellow-700',
    'לא_זמין': 'bg-red-100 text-red-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ניהול נהגים</h1>
          <p className="text-gray-500 mt-1">{drivers.length} נהגים במערכת</p>
        </div>
        <Button
          onClick={() => {
            setEditingDriver(null);
            setShowForm(true);
          }}
          className="bg-green-600 hover:bg-green-700"
        >
          <Plus className="w-4 h-4 ml-2" />
          הוסף נהג
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <Input
          placeholder="חיפוש נהגים..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pr-10"
        />
      </div>

      {showForm && (
        <DriverForm
          driver={editingDriver}
          onClose={() => {
            setShowForm(false);
            setEditingDriver(null);
          }}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredDrivers.map((driver) => (
          <Card key={driver.id} className="hover:shadow-lg transition-shadow">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-gradient-to-br from-blue-100 to-cyan-100 p-3 rounded-xl">
                    <Truck className="w-6 h-6 text-blue-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-gray-900">{driver.name}</h3>
                    <Badge className={statusColors[driver.status]}>
                      {driver.status}
                    </Badge>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex items-center gap-2 text-gray-600">
                  <Phone className="w-4 h-4" />
                  <span>{driver.phone}</span>
                </div>
                {driver.loading_point && (
                  <div className="flex items-start gap-2 text-gray-600">
                    <AddressLink address={driver.loading_point} className="text-sm" />
                  </div>
                )}
                {driver.delivery_zone && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <MapPin className="w-4 h-4" />
                    <span>{driver.delivery_zone}</span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">סוג רכב:</span>
                  <span className="font-medium">{driver.vehicle_type?.replace(/_/g, ' ')}</span>
                </div>
                {driver.vehicle_number && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">מספר רכב:</span>
                    <span className="font-medium">{driver.vehicle_number}</span>
                  </div>
                )}
                {driver.max_capacity && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">קיבולת:</span>
                    <span className="font-medium">{driver.max_capacity} ק״ג</span>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setEditingDriver(driver);
                    setShowForm(true);
                  }}
                >
                  <Edit className="w-3 h-3 ml-1" />
                  ערוך
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (confirm('למחוק את הנהג?')) {
                      deleteDriverMutation.mutate(driver.id);
                    }
                  }}
                >
                  <Trash2 className="w-3 h-3" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredDrivers.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <Truck className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">לא נמצאו נהגים</p>
        </div>
      )}
    </div>
  );
}