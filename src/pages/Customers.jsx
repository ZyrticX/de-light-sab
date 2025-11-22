import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Edit, Users, MapPin, Phone, Building2, Trash2, Grid3x3, List, BarChart3, Map } from 'lucide-react';
import CustomerForm from '../components/customers/CustomerForm';
import AddressLink from '../components/common/AddressLink';
import { toast } from 'sonner';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

export default function Customers() {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [viewMode, setViewMode] = useState('customers'); // 'customers', 'cities', 'regions', 'stats', 'map'
  const [selectedCity, setSelectedCity] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [dateFilter, setDateFilter] = useState('');
  const queryClient = useQueryClient();

  const { data: customers = [], isLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list('-created_date'),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['orders', dateFilter],
    queryFn: () => base44.entities.Order.list('-delivery_date'),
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

  // Get all unique cities and regions
  const allCities = new Set();
  const allRegions = new Set();
  customers.forEach(customer => {
    if (customer.city) allCities.add(customer.city);
    if (customer.region) allRegions.add(customer.region);
    customer.branches?.forEach(branch => {
      if (branch.city) allCities.add(branch.city);
      if (branch.region) allRegions.add(branch.region);
    });
  });
  const cities = Array.from(allCities).sort();
  const regions = Array.from(allRegions).sort((a, b) => {
    const order = ["דרום", "שפלה", "מרכז", "גוש דן", "פתח תקווה", "שרון", "צפון", "לא ידוע"];
    return order.indexOf(a) - order.indexOf(b);
  });

  // Get all branches for a specific city
  const getBranchesForCity = (cityName) => {
    const branches = [];
    customers.forEach(customer => {
      if (customer.city === cityName) {
        branches.push({
          customerName: customer.name,
          branchName: 'משרד ראשי',
          address: customer.address,
          city: customer.city,
          region: customer.region,
          phone: customer.phone,
          contactPerson: customer.contact_person
        });
      }
      customer.branches?.forEach(branch => {
        if (branch.city === cityName) {
          branches.push({
            customerName: customer.name,
            branchName: branch.branch_name,
            address: branch.address,
            city: branch.city,
            region: branch.region,
            phone: branch.phone,
            contactPerson: branch.contact_person
          });
        }
      });
    });
    return branches;
  };

  // Get all branches for a specific region
  const getBranchesForRegion = (regionName) => {
    const branches = [];
    customers.forEach(customer => {
      if (customer.region === regionName) {
        branches.push({
          customerName: customer.name,
          branchName: 'משרד ראשי',
          address: customer.address,
          city: customer.city,
          region: customer.region,
          phone: customer.phone,
          contactPerson: customer.contact_person
        });
      }
      customer.branches?.forEach(branch => {
        if (branch.region === regionName) {
          branches.push({
            customerName: customer.name,
            branchName: branch.branch_name,
            address: branch.address,
            city: branch.city,
            region: branch.region,
            phone: branch.phone,
            contactPerson: branch.contact_person
          });
        }
      });
    });
    return branches;
  };

  // Calculate statistics by region/city
  const getStatsByRegion = () => {
    const stats = {};
    const filteredOrders = dateFilter 
      ? orders.filter(o => o.delivery_date === dateFilter)
      : orders;

    regions.forEach(region => {
      const regionOrders = filteredOrders.filter(o => {
        const customer = customers.find(c => c.id === o.customer_id);
        return customer?.region === region || 
               customer?.branches?.some(b => b.region === region);
      });

      stats[region] = {
        orders: regionOrders.length,
        boxes: regionOrders.reduce((sum, o) => sum + (o.boxes_ordered || 0), 0),
        weight: regionOrders.reduce((sum, o) => sum + (o.total_weight || 0), 0),
        branches: getBranchesForRegion(region).length
      };
    });
    return stats;
  };

  const getStatsByCity = () => {
    const stats = {};
    const filteredOrders = dateFilter 
      ? orders.filter(o => o.delivery_date === dateFilter)
      : orders;

    cities.forEach(city => {
      const cityOrders = filteredOrders.filter(o => o.branch_city === city);
      stats[city] = {
        orders: cityOrders.length,
        boxes: cityOrders.reduce((sum, o) => sum + (o.boxes_ordered || 0), 0),
        weight: cityOrders.reduce((sum, o) => sum + (o.total_weight || 0), 0),
        branches: getBranchesForCity(city).length
      };
    });
    return stats;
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

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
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
          size="sm"
          onClick={() => {
            setViewMode('customers');
            setSelectedCity(null);
            setSelectedRegion(null);
          }}
        >
          <Users className="w-4 h-4 ml-2" />
          לקוחות
        </Button>
        <Button
          variant={viewMode === 'regions' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setViewMode('regions')}
        >
          <Grid3x3 className="w-4 h-4 ml-2" />
          אזורים
        </Button>
        <Button
          variant={viewMode === 'cities' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setViewMode('cities')}
        >
          <MapPin className="w-4 h-4 ml-2" />
          ערים
        </Button>
        <Button
          variant={viewMode === 'stats' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setViewMode('stats')}
        >
          <BarChart3 className="w-4 h-4 ml-2" />
          סטטיסטיקה
        </Button>
        <Button
          variant={viewMode === 'map' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setViewMode('map')}
        >
          <Map className="w-4 h-4 ml-2" />
          מפה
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

      {/* Regions View */}
      {viewMode === 'regions' && !selectedRegion && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {regions
            .filter(region => region.toLowerCase().includes(search.toLowerCase()))
            .map((region) => {
              const branchCount = getBranchesForRegion(region).length;
              const regionColors = {
                'דרום': 'from-orange-100 to-orange-200 text-orange-700',
                'שפלה': 'from-yellow-100 to-yellow-200 text-yellow-700',
                'מרכז': 'from-blue-100 to-blue-200 text-blue-700',
                'גוש דן': 'from-purple-100 to-purple-200 text-purple-700',
                'פתח תקווה': 'from-pink-100 to-pink-200 text-pink-700',
                'שרון': 'from-green-100 to-green-200 text-green-700',
                'צפון': 'from-teal-100 to-teal-200 text-teal-700',
                'לא ידוע': 'from-gray-100 to-gray-200 text-gray-700',
              };
              return (
                <Card 
                  key={region} 
                  className="hover:shadow-lg transition-shadow cursor-pointer"
                  onClick={() => setSelectedRegion(region)}
                >
                  <CardContent className="p-5 text-center">
                    <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${regionColors[region] || 'from-gray-100 to-gray-200'} mx-auto mb-3 flex items-center justify-center`}>
                      <Grid3x3 className="w-6 h-6" />
                    </div>
                    <h3 className="font-bold text-lg">{region}</h3>
                    <p className="text-sm text-gray-500 mt-1">{branchCount} סניפים</p>
                  </CardContent>
                </Card>
              );
            })}
        </div>
      )}

      {/* Branches in Selected Region */}
      {viewMode === 'regions' && selectedRegion && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              onClick={() => setSelectedRegion(null)}
            >
              ← חזור לאזורים
            </Button>
            <h2 className="text-2xl font-bold">{selectedRegion}</h2>
            <Badge className="bg-green-100 text-green-700">
              {getBranchesForRegion(selectedRegion).length} סניפים
            </Badge>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {getBranchesForRegion(selectedRegion).map((branch, idx) => (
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
                    <div className="flex items-center gap-2 text-gray-600">
                      <MapPin className="w-4 h-4" />
                      <span>{branch.city}</span>
                    </div>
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

      {/* Statistics View */}
      {viewMode === 'stats' && (
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              placeholder="סנן לפי תאריך"
              className="max-w-xs"
            />
            {dateFilter && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDateFilter('')}
              >
                נקה סינון
              </Button>
            )}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>סטטיסטיקה לפי אזורים</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-right p-3 font-semibold">אזור</th>
                      <th className="text-right p-3 font-semibold">סניפים</th>
                      <th className="text-right p-3 font-semibold">הזמנות</th>
                      <th className="text-right p-3 font-semibold">קרטונים</th>
                      <th className="text-right p-3 font-semibold">משקל (ק״ג)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {regions.map((region) => {
                      const stats = getStatsByRegion()[region];
                      return (
                        <tr key={region} className="border-t hover:bg-gray-50">
                          <td className="p-3 font-medium">{region}</td>
                          <td className="p-3">{stats.branches}</td>
                          <td className="p-3">{stats.orders}</td>
                          <td className="p-3">{stats.boxes}</td>
                          <td className="p-3">{stats.weight}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>סטטיסטיקה לפי ערים</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="text-right p-3 font-semibold">עיר</th>
                      <th className="text-right p-3 font-semibold">סניפים</th>
                      <th className="text-right p-3 font-semibold">הזמנות</th>
                      <th className="text-right p-3 font-semibold">קרטונים</th>
                      <th className="text-right p-3 font-semibold">משקל (ק״ג)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cities.slice(0, 15).map((city) => {
                      const stats = getStatsByCity()[city];
                      return (
                        <tr key={city} className="border-t hover:bg-gray-50">
                          <td className="p-3 font-medium">{city}</td>
                          <td className="p-3">{stats.branches}</td>
                          <td className="p-3">{stats.orders}</td>
                          <td className="p-3">{stats.boxes}</td>
                          <td className="p-3">{stats.weight}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Map View */}
      {viewMode === 'map' && (
        <Card>
          <CardContent className="p-0">
            <div className="h-[600px] w-full rounded-lg overflow-hidden">
              <MapContainer
                center={[31.5, 34.9]}
                zoom={8}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {customers.map((customer, idx) => {
                  if (!customer.address || !customer.city) return null;
                  // For demo purposes, using approximate coordinates
                  const lat = 31.5 + (Math.random() * 2);
                  const lng = 34.5 + (Math.random() * 1);
                  return (
                    <Marker key={idx} position={[lat, lng]}>
                      <Popup>
                        <div className="text-sm">
                          <p className="font-bold">{customer.name}</p>
                          <p className="text-gray-600">{customer.city}</p>
                          <p className="text-xs text-gray-500">{customer.address}</p>
                          {customer.branches && (
                            <p className="text-xs text-blue-600 mt-1">
                              {customer.branches.length} סניפים
                            </p>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}
              </MapContainer>
            </div>
          </CardContent>
        </Card>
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