import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Edit, Users, MapPin, Phone, Building2, Trash2 } from 'lucide-react';
import CustomerForm from '../components/customers/CustomerForm';
import { toast } from 'sonner';

export default function Customers() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const queryClient = useQueryClient();

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list('-created_date'),
  });

  const deleteCustomerMutation = useMutation({
    mutationFn: (id) => base44.entities.Customer.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('הלקוח נמחק בהצלחה');
    },
  });

  const filteredCustomers = customers.filter(c =>
    c.name?.toLowerCase().includes(search.toLowerCase()) ||
    c.city?.includes(search) ||
    c.phone?.includes(search)
  );

  const statusColors = {
    'פעיל': 'bg-green-100 text-green-700',
    'לא_פעיל': 'bg-gray-100 text-gray-700',
    'הקפאה': 'bg-red-100 text-red-700',
  };

  const typeColors = {
    'רשת': 'bg-purple-100 text-purple-700',
    'סניף': 'bg-blue-100 text-blue-700',
    'לקוח_פרטי': 'bg-orange-100 text-orange-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ניהול לקוחות</h1>
          <p className="text-gray-500 mt-1">{customers.length} לקוחות במערכת</p>
        </div>
        <Button
          onClick={() => {
            setEditingCustomer(null);
            setShowForm(true);
          }}
          className="bg-green-600 hover:bg-green-700"
        >
          <Plus className="w-4 h-4 ml-2" />
          הוסף לקוח
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
        <Input
          placeholder="חיפוש לקוחות..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pr-10"
        />
      </div>

      {showForm && (
        <CustomerForm
          customer={editingCustomer}
          onClose={() => {
            setShowForm(false);
            setEditingCustomer(null);
          }}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.map((customer) => (
          <Card key={customer.id} className="hover:shadow-lg transition-shadow">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="bg-gradient-to-br from-green-100 to-emerald-100 p-3 rounded-xl">
                    <Users className="w-6 h-6 text-green-600" />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg text-gray-900">{customer.name}</h3>
                    <div className="flex gap-2 mt-1">
                      <Badge className={typeColors[customer.type]}>
                        {customer.type?.replace(/_/g, ' ')}
                      </Badge>
                      <Badge className={statusColors[customer.status]}>
                        {customer.status}
                      </Badge>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-sm">
                {customer.contact_person && (
                  <div className="flex items-center gap-2 text-gray-600">
                    <Users className="w-4 h-4" />
                    <span>{customer.contact_person}</span>
                  </div>
                )}
                <div className="flex items-center gap-2 text-gray-600">
                  <Phone className="w-4 h-4" />
                  <span>{customer.phone}</span>
                </div>
                <div className="flex items-center gap-2 text-gray-600">
                  <MapPin className="w-4 h-4" />
                  <span>{customer.address}, {customer.city}</span>
                </div>
              </div>

              {customer.delivery_zone && (
                <div className="pt-3 border-t">
                  <span className="text-xs text-gray-500">אזור חלוקה: </span>
                  <span className="text-sm font-medium">{customer.delivery_zone}</span>
                </div>
              )}

              {customer.branches && customer.branches.length > 0 && (
                <div className="pt-3 border-t">
                  <div className="flex items-center gap-2 text-sm font-medium mb-2">
                    <Building2 className="w-4 h-4 text-gray-500" />
                    <span>סניפים ({customer.branches.length})</span>
                  </div>
                  <div className="space-y-2">
                    {customer.branches.slice(0, 2).map((branch, idx) => (
                      <div key={idx} className="text-xs bg-white p-2 rounded border">
                        <p className="font-medium text-gray-700">{branch.branch_name}</p>
                        <p className="text-gray-500">{branch.address}</p>
                      </div>
                    ))}
                    {customer.branches.length > 2 && (
                      <p className="text-xs text-gray-500">ועוד {customer.branches.length - 2} סניפים...</p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setEditingCustomer(customer);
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
                    if (confirm('למחוק את הלקוח?')) {
                      deleteCustomerMutation.mutate(customer.id);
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

      {filteredCustomers.length === 0 && !isLoading && (
        <div className="text-center py-12">
          <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">לא נמצאו לקוחות</p>
        </div>
      )}
    </div>
  );
}