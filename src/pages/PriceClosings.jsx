import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Plus, Trash2, Edit, DollarSign, Calendar, Search, 
  TrendingUp, Package, Users, BarChart3, Copy 
} from 'lucide-react';
import { toast } from 'sonner';
import PriceClosingForm from '../components/purchases/PriceClosingForm';
import CopyPriceClosingsModal from '../components/purchases/CopyPriceClosingsModal';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

export default function PriceClosings() {
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copySource, setCopySource] = useState({ closings: [], supplierName: '' });

  const queryClient = useQueryClient();

  const { data: priceClosings = [] } = useQuery({
    queryKey: ['price-closings'],
    queryFn: () => base44.entities.PriceClosing.list('-created_date'),
  });

  const { data: purchases = [] } = useQuery({
    queryKey: ['purchases'],
    queryFn: () => base44.entities.Purchase.list('-created_date'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => base44.entities.PriceClosing.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['price-closings'] });
      toast.success('סגירת המחיר נמחקה');
    },
  });

  // Filter price closings
  const filteredClosings = useMemo(() => {
    return priceClosings.filter(pc => {
      const matchesSearch = !searchQuery || 
        pc.supplier_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pc.product_name?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesDateFrom = !dateFrom || pc.from_date >= dateFrom;
      const matchesDateTo = !dateTo || pc.to_date <= dateTo;
      
      return matchesSearch && matchesDateFrom && matchesDateTo;
    });
  }, [priceClosings, searchQuery, dateFrom, dateTo]);

  // Calculate purchase stats by supplier
  const supplierStats = useMemo(() => {
    const stats = {};
    purchases.forEach(purchase => {
      const supplier = purchase.supplier_name || 'לא ידוע';
      if (!stats[supplier]) {
        stats[supplier] = {
          name: supplier,
          totalAmount: 0,
          totalQuantity: 0,
          purchaseCount: 0,
          products: {}
        };
      }
      stats[supplier].totalAmount += purchase.total_amount || 0;
      stats[supplier].purchaseCount++;
      
      (purchase.items || []).forEach(item => {
        stats[supplier].totalQuantity += item.quantity || 0;
        const productName = item.product_name || 'לא ידוע';
        if (!stats[supplier].products[productName]) {
          stats[supplier].products[productName] = { quantity: 0, total: 0 };
        }
        stats[supplier].products[productName].quantity += item.quantity || 0;
        stats[supplier].products[productName].total += item.total || 0;
      });
    });
    return Object.values(stats).sort((a, b) => b.totalAmount - a.totalAmount);
  }, [purchases]);

  // Chart data for suppliers
  const supplierChartData = supplierStats.slice(0, 8).map(s => ({
    name: s.name.length > 15 ? s.name.substring(0, 15) + '...' : s.name,
    fullName: s.name,
    סכום: s.totalAmount,
    רכישות: s.purchaseCount
  }));

  const closingTypeColors = {
    'יומי': 'bg-blue-100 text-blue-700',
    'שבועי': 'bg-green-100 text-green-700',
    'חודשי': 'bg-purple-100 text-purple-700',
    'קבוע': 'bg-orange-100 text-orange-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">סגירות מחירים ודוחות רכש</h1>
          <p className="text-gray-500">{priceClosings.length} סגירות מחיר | {purchases.length} רכישות</p>
        </div>
        <Button onClick={() => { setEditingItem(null); setShowForm(true); }} className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 ml-2" />
          סגירת מחיר חדשה
        </Button>
      </div>

      {showForm && (
        <PriceClosingForm 
          priceClosing={editingItem} 
          onClose={() => { setShowForm(false); setEditingItem(null); }} 
        />
      )}

      {copyModalOpen && (
        <CopyPriceClosingsModal
          isOpen={copyModalOpen}
          onClose={() => setCopyModalOpen(false)}
          sourceClosings={copySource.closings}
          sourceSupplierName={copySource.supplierName}
        />
      )}

      <Tabs defaultValue="closings" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="closings">סגירות מחירים</TabsTrigger>
          <TabsTrigger value="suppliers">רכש לפי ספק</TabsTrigger>
          <TabsTrigger value="analysis">ניתוח רכישות</TabsTrigger>
        </TabsList>

        {/* Price Closings Tab */}
        <TabsContent value="closings" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardContent className="p-4">
              <div className="flex flex-wrap gap-4 items-end">
                <div className="flex-1 min-w-[200px]">
                  <div className="relative">
                    <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <Input
                      placeholder="חיפוש לפי ספק או מוצר..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pr-10"
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-500" />
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="w-36"
                    placeholder="מתאריך"
                  />
                  <span>-</span>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="w-36"
                    placeholder="עד תאריך"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Price Closings List */}
          <div className="grid gap-3">
            {filteredClosings.map(pc => (
              <Card key={pc.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div className="flex gap-4 flex-1">
                      <div className="bg-green-100 p-3 rounded-lg">
                        <DollarSign className="w-6 h-6 text-green-600" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="font-bold text-lg">{pc.supplier_name}</h3>
                          <Badge className={closingTypeColors[pc.closing_type]}>
                            {pc.closing_type}
                          </Badge>
                        </div>
                        <p className="text-gray-600">{pc.product_name}</p>
                        <div className="flex gap-4 mt-2 text-sm text-gray-500">
                          <span>📅 {pc.from_date} - {pc.to_date}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <div className="text-left">
                        <p className="text-xl font-bold text-green-600">
                          ₪{pc.price_per_unit?.toLocaleString('he-IL')} / {pc.unit}
                        </p>
                        {pc.price_per_box > 0 && (
                          <p className="text-sm text-gray-500">
                            ₪{pc.price_per_box?.toLocaleString('he-IL')} / קרטון
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-blue-600 border-blue-200 hover:bg-blue-50"
                          onClick={() => {
                            const supplierClosings = priceClosings.filter(c => c.supplier_name === pc.supplier_name);
                            setCopySource({ closings: supplierClosings, supplierName: pc.supplier_name });
                            setCopyModalOpen(true);
                          }}
                          title="העתק לספק אחר"
                        >
                          <Copy className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => { setEditingItem(pc); setShowForm(true); }}
                        >
                          <Edit className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            if (confirm('למחוק את סגירת המחיר?')) {
                              deleteMutation.mutate(pc.id);
                            }
                          }}
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                  {pc.notes && (
                    <p className="mt-2 text-sm text-gray-500 bg-gray-50 p-2 rounded">
                      💬 {pc.notes}
                    </p>
                  )}
                </CardContent>
              </Card>
            ))}

            {filteredClosings.length === 0 && (
              <div className="text-center py-12">
                <DollarSign className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">אין סגירות מחיר להצגה</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Suppliers Tab */}
        <TabsContent value="suppliers" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Users className="w-8 h-8 text-blue-600" />
                  <div>
                    <p className="text-sm text-blue-700">ספקים פעילים</p>
                    <p className="text-2xl font-bold text-blue-900">{supplierStats.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-8 h-8 text-green-600" />
                  <div>
                    <p className="text-sm text-green-700">סה״כ רכישות</p>
                    <p className="text-2xl font-bold text-green-900">
                      ₪{supplierStats.reduce((s, x) => s + x.totalAmount, 0).toLocaleString('he-IL')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Package className="w-8 h-8 text-purple-600" />
                  <div>
                    <p className="text-sm text-purple-700">סה״כ כמות</p>
                    <p className="text-2xl font-bold text-purple-900">
                      {supplierStats.reduce((s, x) => s + x.totalQuantity, 0).toLocaleString('he-IL')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Supplier Chart */}
          {supplierChartData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  רכישות לפי ספק
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={supplierChartData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis type="number" tickFormatter={(v) => `₪${v.toLocaleString()}`} />
                    <YAxis dataKey="name" type="category" width={120} />
                    <Tooltip 
                      formatter={(value, name) => [
                        name === 'סכום' ? `₪${value.toLocaleString()}` : value,
                        name
                      ]}
                    />
                    <Bar dataKey="סכום" fill="#22c55e" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Supplier Details */}
          <div className="grid gap-4">
            {supplierStats.map((supplier, index) => (
              <Card key={supplier.name}>
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-center">
                    <CardTitle className="flex items-center gap-2">
                      <div 
                        className="w-4 h-4 rounded-full" 
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      {supplier.name}
                    </CardTitle>
                    <div className="text-left">
                      <p className="text-xl font-bold text-green-600">
                        ₪{supplier.totalAmount.toLocaleString('he-IL')}
                      </p>
                      <p className="text-xs text-gray-500">{supplier.purchaseCount} רכישות</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {Object.entries(supplier.products).slice(0, 8).map(([productName, data]) => (
                      <div key={productName} className="bg-gray-50 p-2 rounded text-sm">
                        <p className="font-medium truncate">{productName}</p>
                        <p className="text-gray-500">{data.quantity} יח׳ | ₪{data.total.toLocaleString()}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Analysis Tab */}
        <TabsContent value="analysis" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>התפלגות רכישות לפי ספק</CardTitle>
              </CardHeader>
              <CardContent>
                {supplierStats.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={supplierStats.slice(0, 6)}
                        dataKey="totalAmount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={100}
                        label={({ name, percent }) => `${name.substring(0, 10)}${name.length > 10 ? '...' : ''} (${(percent * 100).toFixed(0)}%)`}
                      >
                        {supplierStats.slice(0, 6).map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `₪${value.toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-center text-gray-500 py-12">אין נתונים</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>סיכום סגירות מחיר פעילות</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-[300px] overflow-y-auto">
                  {priceClosings
                    .filter(pc => {
                      const today = new Date().toISOString().split('T')[0];
                      return pc.from_date <= today && pc.to_date >= today;
                    })
                    .map(pc => (
                      <div key={pc.id} className="flex justify-between items-center p-3 bg-green-50 rounded-lg border border-green-200">
                        <div>
                          <p className="font-medium">{pc.product_name}</p>
                          <p className="text-sm text-gray-500">{pc.supplier_name}</p>
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-green-600">₪{pc.price_per_unit}/{pc.unit}</p>
                          <Badge className={closingTypeColors[pc.closing_type]} variant="outline">
                            {pc.closing_type}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  {priceClosings.filter(pc => {
                    const today = new Date().toISOString().split('T')[0];
                    return pc.from_date <= today && pc.to_date >= today;
                  }).length === 0 && (
                    <p className="text-center text-gray-500 py-8">אין סגירות מחיר פעילות היום</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}