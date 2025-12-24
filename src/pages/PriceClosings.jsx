import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Plus, Trash2, Edit, DollarSign, Calendar, Search, 
  TrendingUp, Package, Users, BarChart3, ChevronDown, ChevronLeft,
  Building2, CheckCircle2, XCircle, Copy
} from 'lucide-react';
import { toast } from 'sonner';
import PriceClosingForm from '../components/purchases/PriceClosingForm';
import CopyPriceClosingsModal from '../components/purchases/CopyPriceClosingsModal';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

// Format date to Israeli format DD/MM/YY
const formatDate = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: '2-digit' });
};

// Format date range
const formatDateRange = (from, to) => {
  if (!from || !to) return '';
  const fromDate = new Date(from);
  const toDate = new Date(to);
  const fromStr = fromDate.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' });
  const toStr = toDate.toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit' });
  return `${fromStr} - ${toStr}`;
};

export default function PriceClosings() {
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedSuppliers, setExpandedSuppliers] = useState({});
  const [expandedPeriods, setExpandedPeriods] = useState({});
  const [copyModalOpen, setCopyModalOpen] = useState(false);
  const [copySourceSupplier, setCopySourceSupplier] = useState('');
  const [closingsToCopy, setClosingsToCopy] = useState([]);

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

  // Group price closings by supplier, then by period
  const groupedBySupplier = useMemo(() => {
    const filtered = priceClosings.filter(pc => {
      if (!searchQuery) return true;
      return pc.supplier_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pc.product_name?.toLowerCase().includes(searchQuery.toLowerCase());
    });

    const grouped = {};
    filtered.forEach(pc => {
      const supplier = pc.supplier_name || 'לא ידוע';
      if (!grouped[supplier]) {
        grouped[supplier] = {
          name: supplier,
          closings: [],
          periods: {},
          minDate: pc.from_date,
          maxDate: pc.to_date,
          activeCount: 0
        };
      }
      grouped[supplier].closings.push(pc);
      
      // Track date range
      if (pc.from_date < grouped[supplier].minDate) grouped[supplier].minDate = pc.from_date;
      if (pc.to_date > grouped[supplier].maxDate) grouped[supplier].maxDate = pc.to_date;
      
      // Check if active
      const today = new Date().toISOString().split('T')[0];
      if (pc.from_date <= today && pc.to_date >= today) {
        grouped[supplier].activeCount++;
      }
      
      // Group by period (from_date - to_date)
      const periodKey = `${pc.from_date}_${pc.to_date}`;
      if (!grouped[supplier].periods[periodKey]) {
        grouped[supplier].periods[periodKey] = {
          from_date: pc.from_date,
          to_date: pc.to_date,
          items: []
        };
      }
      grouped[supplier].periods[periodKey].items.push(pc);
    });

    // Sort periods within each supplier by date (newest first)
    Object.values(grouped).forEach(supplier => {
      supplier.periodsList = Object.values(supplier.periods).sort((a, b) => 
        b.from_date.localeCompare(a.from_date)
      );
    });

    return Object.values(grouped).sort((a, b) => a.name.localeCompare(b.name, 'he'));
  }, [priceClosings, searchQuery]);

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

  const toggleSupplier = (supplierName) => {
    setExpandedSuppliers(prev => ({
      ...prev,
      [supplierName]: !prev[supplierName]
    }));
  };

  const togglePeriod = (periodKey) => {
    setExpandedPeriods(prev => ({
      ...prev,
      [periodKey]: !prev[periodKey]
    }));
  };

  const isActive = (fromDate, toDate) => {
    const today = new Date().toISOString().split('T')[0];
    return fromDate <= today && toDate >= today;
  };

  const handleCopyPeriod = (supplier, period) => {
    setCopySourceSupplier(supplier.name);
    setClosingsToCopy(period.items);
    setCopyModalOpen(true);
  };

  const handleCopySupplier = (supplier) => {
    setCopySourceSupplier(supplier.name);
    setClosingsToCopy(supplier.closings);
    setCopyModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-foreground">סגירות מחירים ודוחות רכש</h1>
          <p className="text-muted-foreground">{priceClosings.length} סגירות מחיר | {purchases.length} רכישות</p>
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

      <CopyPriceClosingsModal
        isOpen={copyModalOpen}
        onClose={() => setCopyModalOpen(false)}
        sourceSupplier={copySourceSupplier}
        closingsToCopy={closingsToCopy}
      />

      <Tabs defaultValue="closings" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="closings">סגירות מחירים</TabsTrigger>
          <TabsTrigger value="suppliers">רכש לפי ספק</TabsTrigger>
          <TabsTrigger value="analysis">ניתוח רכישות</TabsTrigger>
        </TabsList>

        {/* Price Closings Tab - Grouped by Supplier */}
        <TabsContent value="closings" className="space-y-4">
          {/* Search */}
          <Card>
            <CardContent className="p-4">
              <div className="relative max-w-md">
                <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                <Input
                  placeholder="חיפוש לפי ספק או מוצר..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pr-10"
                />
              </div>
            </CardContent>
          </Card>

          {/* Grouped by Supplier */}
          <div className="space-y-3">
            {groupedBySupplier.map(supplier => (
              <Card key={supplier.name} className="overflow-hidden">
                <Collapsible 
                  open={expandedSuppliers[supplier.name]} 
                  onOpenChange={() => toggleSupplier(supplier.name)}
                >
                  <CollapsibleTrigger asChild>
                    <div className="flex items-center justify-between p-4 cursor-pointer hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="bg-green-100 dark:bg-green-900/30 p-2 rounded-lg">
                          <Building2 className="w-5 h-5 text-green-600" />
                        </div>
                        <div>
                          <h3 className="font-bold text-lg">{supplier.name}</h3>
                          <div className="flex items-center gap-3 text-sm text-muted-foreground">
                            <span>{supplier.closings.length} סגירות מחיר</span>
                            <span>•</span>
                            <span>{formatDateRange(supplier.minDate, supplier.maxDate)}</span>
                            {supplier.activeCount > 0 && (
                              <>
                                <span>•</span>
                                <span className="text-green-600 font-medium flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {supplier.activeCount} פעילות
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCopySupplier(supplier);
                          }}
                        >
                          <Copy className="w-4 h-4 ml-1" />
                          העתק לספק אחר
                        </Button>
                        {expandedSuppliers[supplier.name] ? 
                          <ChevronDown className="w-5 h-5 text-muted-foreground" /> : 
                          <ChevronLeft className="w-5 h-5 text-muted-foreground" />
                        }
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  
                  <CollapsibleContent>
                    <div className="border-t border-border">
                      {supplier.periodsList.map((period, periodIndex) => {
                        const periodKey = `${supplier.name}_${period.from_date}_${period.to_date}`;
                        const periodActive = isActive(period.from_date, period.to_date);
                        
                        return (
                          <div key={periodKey} className={periodIndex > 0 ? 'border-t border-border/50' : ''}>
                            <Collapsible
                              open={expandedPeriods[periodKey] !== false}
                              onOpenChange={() => togglePeriod(periodKey)}
                            >
                              <CollapsibleTrigger asChild>
                                <div className={`flex items-center justify-between px-6 py-3 cursor-pointer hover:bg-muted/30 transition-colors ${periodActive ? 'bg-green-50 dark:bg-green-900/10' : 'bg-muted/20'}`}>
                                  <div className="flex items-center gap-2">
                                    <Calendar className="w-4 h-4 text-muted-foreground" />
                                    <span className="font-medium">{formatDateRange(period.from_date, period.to_date)}</span>
                                    <span className="text-sm text-muted-foreground">({period.items.length} מוצרים)</span>
                                    {periodActive && (
                                      <span className="text-xs bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-400 px-2 py-0.5 rounded-full">
                                        פעיל
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      className="h-7 w-7"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleCopyPeriod(supplier, period);
                                      }}
                                      title="העתק תקופה לספק אחר"
                                    >
                                      <Copy className="w-3 h-3" />
                                    </Button>
                                    {expandedPeriods[periodKey] !== false ? 
                                      <ChevronDown className="w-4 h-4 text-muted-foreground" /> : 
                                      <ChevronLeft className="w-4 h-4 text-muted-foreground" />
                                    }
                                  </div>
                                </div>
                              </CollapsibleTrigger>
                              
                              <CollapsibleContent>
                                <div className="px-4 pb-4">
                                  <Table>
                                    <TableHeader>
                                      <TableRow>
                                        <TableHead className="text-right">מוצר</TableHead>
                                        <TableHead className="text-right">מחיר ליחידה</TableHead>
                                        <TableHead className="text-right">יחידה</TableHead>
                                        <TableHead className="text-right">סוג</TableHead>
                                        <TableHead className="text-right">סטטוס</TableHead>
                                        <TableHead className="text-center w-24">פעולות</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {period.items.map(pc => (
                                        <TableRow key={pc.id}>
                                          <TableCell className="font-medium">{pc.product_name}</TableCell>
                                          <TableCell className="text-green-600 font-bold">
                                            ₪{pc.price_per_unit?.toLocaleString('he-IL')}
                                          </TableCell>
                                          <TableCell className="text-muted-foreground">{pc.unit}</TableCell>
                                          <TableCell className="text-muted-foreground">{pc.closing_type}</TableCell>
                                          <TableCell>
                                            {isActive(pc.from_date, pc.to_date) ? (
                                              <span className="flex items-center gap-1 text-green-600">
                                                <CheckCircle2 className="w-4 h-4" />
                                                פעיל
                                              </span>
                                            ) : (
                                              <span className="flex items-center gap-1 text-muted-foreground">
                                                <XCircle className="w-4 h-4" />
                                                לא פעיל
                                              </span>
                                            )}
                                          </TableCell>
                                          <TableCell>
                                            <div className="flex justify-center gap-1">
                                              <Button
                                                size="icon"
                                                variant="ghost"
                                                className="h-8 w-8"
                                                onClick={() => { setEditingItem(pc); setShowForm(true); }}
                                              >
                                                <Edit className="w-4 h-4" />
                                              </Button>
                                              <Button
                                                size="icon"
                                                variant="ghost"
                                                className="h-8 w-8 text-destructive hover:text-destructive"
                                                onClick={() => {
                                                  if (confirm('למחוק את סגירת המחיר?')) {
                                                    deleteMutation.mutate(pc.id);
                                                  }
                                                }}
                                              >
                                                <Trash2 className="w-4 h-4" />
                                              </Button>
                                            </div>
                                          </TableCell>
                                        </TableRow>
                                      ))}
                                    </TableBody>
                                  </Table>
                                </div>
                              </CollapsibleContent>
                            </Collapsible>
                          </div>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            ))}

            {groupedBySupplier.length === 0 && (
              <div className="text-center py-12">
                <DollarSign className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
                <p className="text-muted-foreground">אין סגירות מחיר להצגה</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Suppliers Tab */}
        <TabsContent value="suppliers" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/30 border-blue-200 dark:border-blue-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Users className="w-8 h-8 text-blue-600" />
                  <div>
                    <p className="text-sm text-blue-700 dark:text-blue-300">ספקים פעילים</p>
                    <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">{supplierStats.length}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/30 border-green-200 dark:border-green-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-8 h-8 text-green-600" />
                  <div>
                    <p className="text-sm text-green-700 dark:text-green-300">סה״כ רכישות</p>
                    <p className="text-2xl font-bold text-green-900 dark:text-green-100">
                      ₪{supplierStats.reduce((s, x) => s + x.totalAmount, 0).toLocaleString('he-IL')}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/30 border-purple-200 dark:border-purple-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <Package className="w-8 h-8 text-purple-600" />
                  <div>
                    <p className="text-sm text-purple-700 dark:text-purple-300">סה״כ כמות</p>
                    <p className="text-2xl font-bold text-purple-900 dark:text-purple-100">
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
                      <p className="text-xs text-muted-foreground">{supplier.purchaseCount} רכישות</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {Object.entries(supplier.products).slice(0, 8).map(([productName, data]) => (
                      <div key={productName} className="bg-muted/50 p-2 rounded text-sm">
                        <p className="font-medium truncate">{productName}</p>
                        <p className="text-muted-foreground">{data.quantity} יח׳ | ₪{data.total.toLocaleString()}</p>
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
                  <p className="text-center text-muted-foreground py-12">אין נתונים</p>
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
                    .filter(pc => isActive(pc.from_date, pc.to_date))
                    .map(pc => (
                      <div key={pc.id} className="flex justify-between items-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                        <div>
                          <p className="font-medium">{pc.product_name}</p>
                          <p className="text-sm text-muted-foreground">{pc.supplier_name}</p>
                        </div>
                        <div className="text-left">
                          <p className="font-bold text-green-600">₪{pc.price_per_unit}/{pc.unit}</p>
                          <p className="text-xs text-muted-foreground">{formatDateRange(pc.from_date, pc.to_date)}</p>
                        </div>
                      </div>
                    ))}
                  {priceClosings.filter(pc => isActive(pc.from_date, pc.to_date)).length === 0 && (
                    <p className="text-center text-muted-foreground py-8">אין סגירות מחיר פעילות</p>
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
