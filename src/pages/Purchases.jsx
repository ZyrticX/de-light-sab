import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, ShoppingBag, Trash2, Edit, CreditCard, AlertCircle, Search, Filter, Calendar, ChevronDown, ChevronUp, DollarSign, Building2, FolderOpen, Package, BarChart3, ArrowUpDown, ArrowUp, ArrowDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import PurchaseForm from '../components/purchases/PurchaseForm';
import SupplierPaymentModal from '../components/purchases/SupplierPaymentModal';
import { toast } from 'sonner';

// Helper to format date as DD/MM
function formatDateHebrew(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}`;
}

// Helper to get ISO week number from date
function getWeekNumber(dateStr) {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  const tempDate = new Date(date.getTime());
  tempDate.setHours(0, 0, 0, 0);
  // Thursday in current week decides the year
  tempDate.setDate(tempDate.getDate() + 3 - (tempDate.getDay() + 6) % 7);
  // January 4 is always in week 1
  const week1 = new Date(tempDate.getFullYear(), 0, 4);
  // Adjust to Thursday in week 1 and count number of weeks from date to week1
  return 1 + Math.round(((tempDate.getTime() - week1.getTime()) / 86400000 - 3 + (week1.getDay() + 6) % 7) / 7);
}

// Helper to get period key from from_date and to_date
function getPeriodKey(fromDate, toDate, purchaseDate) {
  if (fromDate && toDate) {
    return `${fromDate}|${toDate}`;
  }
  // Fallback to purchase_date only
  return purchaseDate || 'unknown';
}

// Helper to get period display from from_date and to_date
function getPeriodDisplay(fromDate, toDate, purchaseDate) {
  if (fromDate && toDate) {
    return `${formatDateHebrew(fromDate)} - ${formatDateHebrew(toDate)}`;
  }
  if (purchaseDate) {
    return formatDateHebrew(purchaseDate);
  }
  return 'תאריך לא ידוע';
}

export default function Purchases() {
  const [showForm, setShowForm] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [paymentSupplier, setPaymentSupplier] = useState(null); // { name, purchases }
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [expandedSuppliers, setExpandedSuppliers] = useState({});
  const [expandedWeeks, setExpandedWeeks] = useState({});
  const [expandedPurchaseId, setExpandedPurchaseId] = useState(null);
  const [activeTab, setActiveTab] = useState('purchases');
  const [expandedProductSuppliers, setExpandedProductSuppliers] = useState({});
  const [sortOrder, setSortOrder] = useState('desc'); // 'desc' = newest first, 'asc' = oldest first
  const queryClient = useQueryClient();

  const { data: purchases = [] } = useQuery({
    queryKey: ['purchases'],
    queryFn: () => base44.entities.Purchase.list('-created_date'),
  });

  // Get unique suppliers
  const suppliers = useMemo(() => {
    return [...new Set(purchases.map(p => p.supplier_name).filter(Boolean))].sort();
  }, [purchases]);

  // Filter purchases
  const filteredPurchases = useMemo(() => {
    return purchases.filter(p => {
      const matchesSearch = !searchQuery || 
        p.supplier_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.purchase_number?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || p.payment_status === statusFilter;
      const matchesSupplier = supplierFilter === 'all' || p.supplier_name === supplierFilter;
      return matchesSearch && matchesStatus && matchesSupplier;
    });
  }, [purchases, searchQuery, statusFilter, supplierFilter]);

  // Group purchases by supplier and then by period (from_date to to_date)
  const groupedBySupplier = useMemo(() => {
    const groups = {};
    
    filteredPurchases.forEach(purchase => {
      const supplier = purchase.supplier_name || 'ספק לא ידוע';
      if (!groups[supplier]) {
        groups[supplier] = {
          name: supplier,
          purchases: [],
          totalAmount: 0,
          totalDebt: 0,
          totalPaid: 0,
          paymentsCount: 0,
          lastPaymentDate: null,
          periods: {}
        };
      }
      
      groups[supplier].purchases.push(purchase);
      groups[supplier].totalAmount += (purchase.total_amount || 0);
      groups[supplier].totalPaid += (purchase.amount_paid || 0);
      const debt = (purchase.total_amount || 0) - (purchase.amount_paid || 0);
      groups[supplier].totalDebt += (debt > 0 ? debt : 0);
      
      // Aggregate payment info from purchase payment_history
      (purchase.payment_history || []).forEach(payment => {
        groups[supplier].paymentsCount++;
        if (!groups[supplier].lastPaymentDate || payment.date > groups[supplier].lastPaymentDate) {
          groups[supplier].lastPaymentDate = payment.date;
        }
      });
      
      // Group by actual period using from_date and to_date
      const periodKey = getPeriodKey(purchase.from_date, purchase.to_date, purchase.purchase_date);
      
      if (!groups[supplier].periods[periodKey]) {
        const weekNum = getWeekNumber(purchase.from_date || purchase.purchase_date);
        groups[supplier].periods[periodKey] = {
          key: periodKey,
          dateRange: getPeriodDisplay(purchase.from_date, purchase.to_date, purchase.purchase_date),
          weekNumber: weekNum,
          fromDate: purchase.from_date || purchase.purchase_date,
          purchases: [],
          totalAmount: 0,
          totalDebt: 0
        };
      }
      
      groups[supplier].periods[periodKey].purchases.push(purchase);
      groups[supplier].periods[periodKey].totalAmount += (purchase.total_amount || 0);
      groups[supplier].periods[periodKey].totalDebt += (debt > 0 ? debt : 0);
    });
    
    // Sort periods within each supplier based on sortOrder
    Object.values(groups).forEach(supplier => {
      supplier.periodsList = Object.values(supplier.periods).sort((a, b) => {
        const dateA = a.fromDate || '';
        const dateB = b.fromDate || '';
        return sortOrder === 'desc' ? dateB.localeCompare(dateA) : dateA.localeCompare(dateB);
      });
    });
    
    // Sort suppliers by debt (highest first)
    return Object.values(groups).sort((a, b) => b.totalDebt - a.totalDebt);
  }, [filteredPurchases, sortOrder]);

  // Product summary by supplier - aggregate quantities per product
  const productSummaryBySupplier = useMemo(() => {
    const summary = {};
    
    purchases.forEach(purchase => {
      const supplier = purchase.supplier_name || 'ספק לא ידוע';
      if (!summary[supplier]) {
        summary[supplier] = {
          name: supplier,
          products: {},
          totalQuantity: 0,
          totalAmount: 0
        };
      }
      
      (purchase.items || []).forEach(item => {
        const productName = item.product_name || 'מוצר לא ידוע';
        const unit = item.unit || 'יחידה';
        const productKey = `${productName}|${unit}`;
        
        if (!summary[supplier].products[productKey]) {
          summary[supplier].products[productKey] = {
            name: productName,
            unit: unit,
            quantity: 0,
            total: 0,
            purchaseCount: 0
          };
        }
        
        summary[supplier].products[productKey].quantity += (Number(item.quantity) || 0);
        summary[supplier].products[productKey].total += (Number(item.total) || 0);
        summary[supplier].products[productKey].purchaseCount += 1;
        summary[supplier].totalQuantity += (Number(item.quantity) || 0);
        summary[supplier].totalAmount += (Number(item.total) || 0);
      });
    });
    
    // Convert products to arrays and sort
    Object.values(summary).forEach(supplier => {
      supplier.productsList = Object.values(supplier.products).sort((a, b) => b.quantity - a.quantity);
    });
    
    // Sort suppliers by total amount
    return Object.values(summary).sort((a, b) => b.totalAmount - a.totalAmount);
  }, [purchases]);

  const toggleProductSupplier = (supplierName) => {
    setExpandedProductSuppliers(prev => ({
      ...prev,
      [supplierName]: !prev[supplierName]
    }));
  };

  const deletePurchaseMutation = useMutation({
    mutationFn: (id) => base44.entities.Purchase.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      toast.success('הרכישה נמחקה בהצלחה');
    },
  });

  const statusColors = {
    'ממתין_לתשלום': 'bg-yellow-100 text-yellow-700',
    'שולם_חלקית': 'bg-orange-100 text-orange-700',
    'שולם_במלואו': 'bg-green-100 text-green-700',
  };

  // Stats calculations
  const totalDebt = purchases.reduce((sum, p) => {
    const remaining = (p.total_amount || 0) - (p.amount_paid || 0);
    return sum + (remaining > 0 ? remaining : 0);
  }, 0);
  const unpaidCount = purchases.filter(p => (p.total_amount || 0) - (p.amount_paid || 0) > 0).length;
  const totalPurchases = purchases.reduce((sum, p) => sum + (p.total_amount || 0), 0);
  const totalPaid = purchases.reduce((sum, p) => sum + (p.amount_paid || 0), 0);

  const toggleSupplier = (supplierName) => {
    setExpandedSuppliers(prev => ({
      ...prev,
      [supplierName]: !prev[supplierName]
    }));
  };

  const togglePeriod = (supplierName, periodKey) => {
    const key = `${supplierName}-${periodKey}`;
    setExpandedWeeks(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ניהול רכש</h1>
          <p className="text-gray-500 mt-1">{purchases.length} רכישות | {suppliers.length} ספקים</p>
        </div>
        <Button onClick={() => { setEditingPurchase(null); setShowForm(true); }} className="bg-green-600 hover:bg-green-700">
          <Plus className="w-4 h-4 ml-2" />
          רכישה חדשה
        </Button>
      </div>

      {showForm && (
        <PurchaseForm 
          purchase={editingPurchase} 
          onClose={() => { setShowForm(false); setEditingPurchase(null); }} 
        />
      )}

      {paymentSupplier && (
        <SupplierPaymentModal
          supplierName={paymentSupplier.name}
          purchases={paymentSupplier.purchases}
          onClose={() => {
            setPaymentSupplier(null);
            queryClient.invalidateQueries({ queryKey: ['purchases'] });
          }}
        />
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-purple-500 to-purple-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-purple-100 text-sm">סה״כ רכישות</p>
                <p className="text-2xl font-bold">₪{totalPurchases.toLocaleString()}</p>
              </div>
              <ShoppingBag className="w-8 h-8 text-purple-200" />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-500 to-green-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-green-100 text-sm">שולם</p>
                <p className="text-2xl font-bold">₪{totalPaid.toLocaleString()}</p>
              </div>
              <DollarSign className="w-8 h-8 text-green-200" />
            </div>
          </CardContent>
        </Card>

        <Card className={`border-0 ${totalDebt > 0 ? 'bg-gradient-to-br from-red-500 to-red-600 text-white' : 'bg-gradient-to-br from-gray-100 to-gray-200'}`}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-sm ${totalDebt > 0 ? 'text-red-100' : 'text-gray-500'}`}>חובות פתוחים</p>
                <p className="text-2xl font-bold">₪{totalDebt.toLocaleString()}</p>
              </div>
              <AlertCircle className={`w-8 h-8 ${totalDebt > 0 ? 'text-red-200' : 'text-gray-400'}`} />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-0">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 text-sm">ספקים פעילים</p>
                <p className="text-2xl font-bold">{suppliers.length}</p>
              </div>
              <Filter className="w-8 h-8 text-blue-200" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2 max-w-md">
          <TabsTrigger value="purchases" className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" />
            רכישות
          </TabsTrigger>
          <TabsTrigger value="products" className="flex items-center gap-2">
            <Package className="w-4 h-4" />
            סיכום מוצרים
          </TabsTrigger>
        </TabsList>

        {/* Purchases Tab */}
        <TabsContent value="purchases" className="mt-4">
      <Card className="border-slate-200">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <Input
                placeholder="חיפוש לפי ספק או מספר רכישה..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pr-10"
              />
            </div>
            <Select value={supplierFilter} onValueChange={setSupplierFilter}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="כל הספקים" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל הספקים</SelectItem>
                {suppliers.map(s => (
                  <SelectItem key={s} value={s}>{s}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="כל הסטטוסים" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">כל הסטטוסים</SelectItem>
                <SelectItem value="ממתין_לתשלום">ממתין לתשלום</SelectItem>
                <SelectItem value="שולם_חלקית">שולם חלקית</SelectItem>
                <SelectItem value="שולם_במלואו">שולם במלואו</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              onClick={() => setSortOrder(prev => prev === 'desc' ? 'asc' : 'desc')}
              className="flex items-center gap-2 whitespace-nowrap"
            >
              {sortOrder === 'desc' ? (
                <>
                  <ArrowDown className="w-4 h-4" />
                  חדש לישן
                </>
              ) : (
                <>
                  <ArrowUp className="w-4 h-4" />
                  ישן לחדש
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Grouped Purchases by Supplier */}
      <div className="space-y-4">
        {groupedBySupplier.length === 0 ? (
          <Card className="p-12 text-center">
            <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">לא נמצאו רכישות</p>
          </Card>
        ) : (
          groupedBySupplier.map((supplierGroup) => {
            const isSupplierExpanded = expandedSuppliers[supplierGroup.name];
            
            return (
              <Card key={supplierGroup.name} className={`overflow-hidden ${supplierGroup.totalDebt > 0 ? 'border-r-4 border-r-red-400' : 'border-r-4 border-r-green-400'}`}>
                {/* Supplier Header */}
                <div 
                  className="p-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors bg-gradient-to-l from-transparent to-purple-50"
                  onClick={() => toggleSupplier(supplierGroup.name)}
                >
                  <div className="bg-purple-100 p-3 rounded-xl">
                    <Building2 className="w-7 h-7 text-purple-600" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-xl">{supplierGroup.name}</h3>
                    <div className="flex items-center gap-4 text-sm text-gray-500 mt-1">
                      <span>{supplierGroup.purchases.length} רכישות</span>
                      <span>{supplierGroup.periodsList.length} תקופות</span>
                    </div>
                    {/* Payment summary */}
                    {supplierGroup.paymentsCount > 0 && (
                      <div className="flex items-center gap-2 text-xs text-green-600 mt-1">
                        <CreditCard className="w-3 h-3" />
                        <span>{supplierGroup.paymentsCount} תשלומים</span>
                        <span>|</span>
                        <span>₪{supplierGroup.totalPaid.toLocaleString()} שולם</span>
                        {supplierGroup.lastPaymentDate && (
                          <>
                            <span>|</span>
                            <span>אחרון: {formatDateHebrew(supplierGroup.lastPaymentDate)}</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="text-left flex flex-col items-end gap-1">
                    <p className="text-xl font-bold text-purple-600">
                      ₪{supplierGroup.totalAmount.toLocaleString()}
                    </p>
                    {supplierGroup.totalDebt > 0 && (
                      <p className="text-sm font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                        חוב: ₪{supplierGroup.totalDebt.toLocaleString()}
                      </p>
                    )}
                  </div>

                  {/* Payment button at supplier level */}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={(e) => { 
                      e.stopPropagation(); 
                      setPaymentSupplier({ 
                        name: supplierGroup.name, 
                        purchases: supplierGroup.purchases 
                      }); 
                    }}
                    className="text-green-600 border-green-300 hover:bg-green-50"
                  >
                    <CreditCard className="w-4 h-4 ml-1" />
                    תשלום
                  </Button>

                  <Button variant="ghost" size="sm">
                    {isSupplierExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                  </Button>
                </div>

                {/* Periods List */}
                {isSupplierExpanded && (
                  <div className="border-t bg-gray-50/50">
                    {supplierGroup.periodsList.map((period) => {
                      const periodExpandKey = `${supplierGroup.name}-${period.key}`;
                      const isPeriodExpanded = expandedWeeks[periodExpandKey];
                      
                      return (
                        <div key={period.key} className="border-b last:border-b-0">
                          {/* Period Header */}
                          <div 
                            className="px-6 py-3 flex items-center gap-3 cursor-pointer hover:bg-gray-100 transition-colors"
                            onClick={() => togglePeriod(supplierGroup.name, period.key)}
                          >
                            <FolderOpen className={`w-5 h-5 ${isPeriodExpanded ? 'text-purple-600' : 'text-gray-400'}`} />
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <Calendar className="w-4 h-4 text-gray-400" />
                                <span className="font-medium">
                                  {period.weekNumber ? `שבוע ${period.weekNumber} | ` : ''}{period.dateRange}
                                </span>
                                <Badge variant="outline" className="text-xs">
                                  {period.purchases.length} רכישות
                                </Badge>
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              <span className="text-sm font-bold text-purple-600">₪{period.totalAmount.toLocaleString()}</span>
                              {period.totalDebt > 0 && (
                                <span className="text-sm font-medium text-red-600">חוב: ₪{period.totalDebt.toLocaleString()}</span>
                              )}
                              {isPeriodExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </div>
                          </div>

                          {/* Purchases within period */}
                          {isPeriodExpanded && (
                            <div className="bg-white">
                              {period.purchases.map((purchase) => {
                                const amountPaid = purchase.amount_paid || 0;
                                const remainingDebt = (purchase.total_amount || 0) - amountPaid;
                                const isExpanded = expandedPurchaseId === purchase.id;
                                
                                return (
                                  <div key={purchase.id} className={`border-t ${remainingDebt > 0 ? 'bg-red-50/30' : 'bg-green-50/30'}`}>
                                    {/* Purchase Row */}
                                    <div 
                                      className="px-8 py-3 flex items-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors"
                                      onClick={() => setExpandedPurchaseId(isExpanded ? null : purchase.id)}
                                    >
                                      <div className="bg-gray-100 p-2 rounded-lg">
                                        <ShoppingBag className="w-4 h-4 text-gray-600" />
                                      </div>
                                      
                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <span className="text-sm text-gray-600">{purchase.purchase_date}</span>
                                          {purchase.purchase_number && (
                                            <span className="text-xs text-gray-400">מס׳ {purchase.purchase_number}</span>
                                          )}
                                          <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[purchase.payment_status]}`}>
                                            {purchase.payment_status?.replace(/_/g, ' ')}
                                          </span>
                                        </div>
                                        <span className="text-xs text-gray-400">{purchase.items?.length || 0} פריטים</span>
                                      </div>

                                      <div className="text-left">
                                        <p className="font-bold text-purple-600">
                                          ₪{(purchase.total_amount || 0).toLocaleString()}
                                        </p>
                                        {remainingDebt > 0 && (
                                          <p className="text-xs text-red-600">
                                            חוב: ₪{remainingDebt.toLocaleString()}
                                          </p>
                                        )}
                                      </div>

                                      <div className="flex items-center gap-1">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={(e) => { e.stopPropagation(); setEditingPurchase(purchase); setShowForm(true); }}
                                          className="h-8 w-8 p-0"
                                        >
                                          <Edit className="w-3 h-3" />
                                        </Button>
                                        {isExpanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                                      </div>
                                    </div>

                                    {/* Expanded Purchase Details */}
                                    {isExpanded && (
                                      <div className="px-8 pb-4 bg-white border-t">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                                          {/* Items List */}
                                          <div>
                                            <h4 className="font-semibold mb-2 text-gray-700">פריטים:</h4>
                                            <div className="bg-gray-50 rounded-lg border overflow-hidden">
                                              <table className="w-full text-sm">
                                                <thead className="bg-gray-100">
                                                  <tr>
                                                    <th className="p-2 text-right">מוצר</th>
                                                    <th className="p-2 text-center">כמות</th>
                                                    <th className="p-2 text-center">מחיר</th>
                                                    <th className="p-2 text-left">סה״כ</th>
                                                  </tr>
                                                </thead>
                                                <tbody className="divide-y">
                                                  {(purchase.items || []).map((item, idx) => (
                                                    <tr key={idx}>
                                                      <td className="p-2 font-medium">{item.product_name}</td>
                                                      <td className="p-2 text-center">{item.quantity} {item.unit}</td>
                                                      <td className="p-2 text-center">₪{item.purchase_price}</td>
                                                      <td className="p-2 text-left font-bold">₪{(item.total || 0).toLocaleString()}</td>
                                                    </tr>
                                                  ))}
                                                </tbody>
                                              </table>
                                            </div>
                                          </div>

                                          {/* Payment Info */}
                                          <div>
                                            <h4 className="font-semibold mb-2 text-gray-700">מצב תשלום:</h4>
                                            <div className="bg-gray-50 rounded-lg border p-4 space-y-3">
                                              <div className="flex justify-between">
                                                <span className="text-gray-500">סה״כ לתשלום:</span>
                                                <span className="font-bold">₪{(purchase.total_amount || 0).toLocaleString()}</span>
                                              </div>
                                              <div className="flex justify-between">
                                                <span className="text-gray-500">שולם:</span>
                                                <span className="font-bold text-green-600">₪{amountPaid.toLocaleString()}</span>
                                              </div>
                                              {remainingDebt > 0 && (
                                                <div className="flex justify-between border-t pt-2">
                                                  <span className="text-gray-500">יתרה לתשלום:</span>
                                                  <span className="font-bold text-red-600">₪{remainingDebt.toLocaleString()}</span>
                                                </div>
                                              )}
                                              
                                              {/* Progress bar */}
                                              <div className="pt-2">
                                                <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                                                  <div 
                                                    className="h-full bg-green-500 transition-all"
                                                    style={{ width: `${Math.min(100, (amountPaid / (purchase.total_amount || 1)) * 100)}%` }}
                                                  />
                                                </div>
                                                <p className="text-xs text-gray-500 mt-1 text-center">
                                                  {Math.round((amountPaid / (purchase.total_amount || 1)) * 100)}% שולם
                                                </p>
                                              </div>
                                            </div>

                                            {/* Payment History */}
                                            {purchase.payment_history && purchase.payment_history.length > 0 && (
                                              <div className="bg-gray-50 rounded-lg border p-3 mt-3">
                                                <h5 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                                                  <CreditCard className="w-4 h-4" />
                                                  פירוט תשלומים
                                                </h5>
                                                <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                                  {purchase.payment_history.map((payment, idx) => (
                                                    <div key={idx} className="flex justify-between items-center p-2 bg-white rounded border text-sm">
                                                      <div>
                                                        <div className="font-medium text-green-700">₪{Number(payment.amount).toLocaleString()}</div>
                                                        <div className="text-xs text-gray-500">{payment.date}</div>
                                                      </div>
                                                      <div className="flex flex-col items-end gap-1">
                                                        {payment.invoice_received ? (
                                                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-[10px] px-1.5 h-5">
                                                            ✓ יש חשבונית
                                                          </Badge>
                                                        ) : (
                                                          <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[10px] px-1.5 h-5">
                                                            ✗ אין חשבונית
                                                          </Badge>
                                                        )}
                                                        {payment.bank && (
                                                          <span className="text-[10px] text-gray-500">{payment.bank}</span>
                                                        )}
                                                      </div>
                                                    </div>
                                                  ))}
                                                </div>
                                              </div>
                                            )}

                                            {purchase.notes && (
                                              <div className="mt-3 bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                                                <p className="text-sm text-yellow-800">{purchase.notes}</p>
                                              </div>
                                            )}

                                            <div className="flex gap-2 mt-4">
                                              <Button
                                                size="sm"
                                                variant="destructive"
                                                onClick={() => {
                                                  if (confirm('למחוק את הרכישה?')) {
                                                    deletePurchaseMutation.mutate(purchase.id);
                                                  }
                                                }}
                                                className="flex-1"
                                              >
                                                <Trash2 className="w-4 h-4 ml-1" />
                                                מחק רכישה
                                              </Button>
                                            </div>
                                          </div>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>
        </TabsContent>

        {/* Products Summary Tab */}
        <TabsContent value="products" className="mt-4">
          <div className="space-y-4">
            {productSummaryBySupplier.length === 0 ? (
              <Card className="p-12 text-center">
                <Package className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">אין נתוני מוצרים</p>
              </Card>
            ) : (
              productSummaryBySupplier.map((supplierData) => {
                const isExpanded = expandedProductSuppliers[supplierData.name];
                
                return (
                  <Card key={supplierData.name} className="overflow-hidden border-r-4 border-r-purple-400">
                    {/* Supplier Header */}
                    <div 
                      className="p-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors bg-gradient-to-l from-transparent to-blue-50"
                      onClick={() => toggleProductSupplier(supplierData.name)}
                    >
                      <div className="bg-blue-100 p-3 rounded-xl">
                        <Building2 className="w-7 h-7 text-blue-600" />
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-xl">{supplierData.name}</h3>
                        <div className="flex items-center gap-4 text-sm text-gray-500 mt-1">
                          <span className="flex items-center gap-1">
                            <Package className="w-4 h-4" />
                            {supplierData.productsList.length} סוגי מוצרים
                          </span>
                          <span className="flex items-center gap-1">
                            <BarChart3 className="w-4 h-4" />
                            {supplierData.totalQuantity.toLocaleString()} יחידות סה״כ
                          </span>
                        </div>
                      </div>

                      <div className="text-left flex flex-col items-end gap-1">
                        <p className="text-xl font-bold text-blue-600">
                          ₪{supplierData.totalAmount.toLocaleString()}
                        </p>
                      </div>

                      <Button variant="ghost" size="sm">
                        {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                      </Button>
                    </div>

                    {/* Products Table */}
                    {isExpanded && (
                      <div className="border-t bg-white p-4">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-gray-50">
                              <TableHead className="text-right font-bold">מוצר</TableHead>
                              <TableHead className="text-center font-bold">יחידה</TableHead>
                              <TableHead className="text-center font-bold">סה״כ כמות</TableHead>
                              <TableHead className="text-center font-bold">מס׳ רכישות</TableHead>
                              <TableHead className="text-left font-bold">סה״כ ₪</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {supplierData.productsList.map((product, idx) => (
                              <TableRow key={idx} className="hover:bg-gray-50">
                                <TableCell className="font-medium">{product.name}</TableCell>
                                <TableCell className="text-center">
                                  <Badge variant="outline">{product.unit}</Badge>
                                </TableCell>
                                <TableCell className="text-center font-bold text-blue-600">
                                  {product.quantity.toLocaleString()}
                                </TableCell>
                                <TableCell className="text-center text-gray-500">
                                  {product.purchaseCount}
                                </TableCell>
                                <TableCell className="text-left font-bold">
                                  ₪{product.total.toLocaleString()}
                                </TableCell>
                              </TableRow>
                            ))}
                            {/* Summary Row */}
                            <TableRow className="bg-blue-50 font-bold border-t-2">
                              <TableCell colSpan={2} className="text-right">סה״כ לספק</TableCell>
                              <TableCell className="text-center text-blue-700">
                                {supplierData.totalQuantity.toLocaleString()}
                              </TableCell>
                              <TableCell></TableCell>
                              <TableCell className="text-left text-blue-700">
                                ₪{supplierData.totalAmount.toLocaleString()}
                              </TableCell>
                            </TableRow>
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </Card>
                );
              })
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
