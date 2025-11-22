import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Edit, Users, MapPin, Phone, Building2, Trash2, Grid3x3, List } from 'lucide-react';
import CustomerForm from '../components/customers/CustomerForm';
import AddressLink from '../components/common/AddressLink';
import { toast } from 'sonner';

export default function Customers() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [viewMode, setViewMode] = useState('customers'); // 'customers' or 'cities'
  const [selectedCity, setSelectedCity] = useState(null);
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

  // Get all unique cities
  const allCities = new Set();
  customers.forEach(customer => {
    if (customer.city) allCities.add(customer.city);
    customer.branches?.forEach(branch => {
      if (branch.city) allCities.add(branch.city);
    });
  });
  const cities = Array.from(allCities).sort();

  // Get all branches for a specific city
  const getBranchesForCity = (cityName) => {
    const branches = [];
    customers.forEach(customer => {
      // Add customer's main location if matches
      if (customer.city === cityName) {
        branches.push({
          customerName: customer.name,
          branchName: 'משרד ראשי',
          address: customer.address,
          city: customer.city,
          phone: customer.phone,
          contactPerson: customer.contact_person
        });
      }
      // Add branches if city matches
      customer.branches?.forEach(branch => {
        if (branch.city === cityName) {
          branches.push({
            customerName: customer.name,
            branchName: branch.branch_name,
            address: branch.address,
            city: branch.city,
            phone: branch.phone,
            contactPerson: branch.contact_person
          });
        }
      });
    });
    return branches;
  };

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

      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <Input
            placeholder="חיפוש..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pr-10"
          />
        </div>
        <Button
          variant={viewMode === 'customers' ? 'default' : 'outline'}
          onClick={() => {
            setViewMode('customers');
            setSelectedCity(null);
          }}
        >
          <Users className="w-4 h-4 ml-2" />
          לקוחות
        </Button>
        <Button
          variant={viewMode === 'cities' ? 'default' : 'outline'}
          onClick={() => setViewMode('cities')}
        >
          <MapPin className="w-4 h-4 ml-2" />
          ערים
        </Button>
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

      {/* Cities View */}
      {viewMode === 'cities' && !selectedCity && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {cities
            .filter(city => city.toLowerCase().includes(search.toLowerCase()))
            .map((city) => {
              const branchCount = getBranchesForCity(city).length;
              return (
                <Card 
                  key={city} 
                  className="hover:shadow-lg transition-shadow cursor-pointer"
                  onClick={() => setSelectedCity(city)}
                >
                  <CardContent className="p-5 text-center">
                    <MapPin className="w-8 h-8 text-green-600 mx-auto mb-3" />
                    <h3 className="font-bold text-lg">{city}</h3>
                    <p className="text-sm text-gray-500 mt-1">{branchCount} סניפים</p>
                  </CardContent>
                </Card>
              );
            })}
        </div>
      )}

      {/* Branches in Selected City */}
      {viewMode === 'cities' && selectedCity && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setSelectedCity(null)}
            >
              ← חזור לערים
            </Button>
            <h2 className="text-2xl font-bold">{selectedCity}</h2>
            <Badge className="bg-green-100 text-green-700">
              {getBranchesForCity(selectedCity).length} סניפים
            </Badge>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {getBranchesForCity(selectedCity).map((branch, idx) => (
              <Card key={idx} className="hover:shadow-lg transition-shadow">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="bg-gradient-to-br from-blue-100 to-blue-200 p-3 rounded-xl">
                      <Building2 className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-gray-900">{branch.customerName}</h3>
                      <p className="text-sm text-gray-600">{branch.branchName}</p>
                    </div>
                  </div>
                  
                  <div className="space-y-2 text-sm">
                    <div className="flex items-start gap-2">
                      <AddressLink address={branch.address} city={branch.city} className="text-sm" />
                    </div>
                    {branch.phone && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Phone className="w-4 h-4" />
                        <span>{branch.phone}</span>
                      </div>
                    )}
                    {branch.contactPerson && (
                      <div className="flex items-center gap-2 text-gray-600">
                        <Users className="w-4 h-4" />
                        <span>{branch.contactPerson}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Customers View */}
      {viewMode === 'customers' && (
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
                <div className="flex items-start gap-2">
                  <AddressLink address={customer.address} city={customer.city} className="text-sm" />
                </div>
              </div>

              {customer.branches && customer.branches.length > 0 && (
                <div className="pt-3 border-t">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-green-600" />
                      <span className="text-sm font-semibold text-gray-700">סניפים</span>
                    </div>
                    <Badge variant="outline" className="text-xs">
                      {customer.branches.length}
                    </Badge>
                  </div>
                  <div className="space-y-1.5">
                    {customer.branches.slice(0, 3).map((branch, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs bg-gray-50 p-2 rounded-lg">
                        <div className="flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900">{branch.branch_name}</span>
                            {branch.delivery_zone && (
                              <Badge className="text-[10px] px-1.5 py-0 h-4 bg-blue-100 text-blue-700">
                                {branch.delivery_zone}
                              </Badge>
                            )}
                          </div>
                          <div className="text-gray-600">{branch.city}</div>
                        </div>
                      </div>
                    ))}
                    {customer.branches.length > 3 && (
                      <div className="text-xs text-gray-500 text-center pt-1">
                        + {customer.branches.length - 3} סניפים נוספים
                      </div>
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
      )}

      {filteredCustomers.length === 0 && !isLoading && viewMode === 'customers' && (
        <div className="text-center py-12">
          <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">לא נמצאו לקוחות</p>
        </div>
      )}
    </div>
  );
}