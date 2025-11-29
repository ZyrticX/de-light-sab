import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, ShoppingBag, Trash2, Edit, CreditCard, AlertCircle, Search, Filter, Calendar, ChevronDown, ChevronUp, DollarSign } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import PurchaseForm from '../components/purchases/PurchaseForm';
import PaymentModal from '../components/purchases/PaymentModal';
import { toast } from 'sonner';

export default function Purchases() {
  const [showForm, setShowForm] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [paymentPurchase, setPaymentPurchase] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [supplierFilter, setSupplierFilter] = useState('all');
  const [expandedPurchaseId, setExpandedPurchaseId] = useState(null);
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">ניהול רכש</h1>
          <p className="text-gray-500 mt-1">{purchases.length} רכישות במערכת</p>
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

      {paymentPurchase && (
        <PaymentModal
          purchase={paymentPurchase}
          onClose={() => {
            setPaymentPurchase(null);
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

      {/* Filters */}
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
          </div>
        </CardContent>
      </Card>

      {/* Purchases List */}
      <div className="space-y-3">
        {filteredPurchases.length === 0 ? (
          <Card className="p-12 text-center">
            <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">לא נמצאו רכישות</p>
          </Card>
        ) : (
          filteredPurchases.map((purchase) => {
            const amountPaid = purchase.amount_paid || 0;
            const remainingDebt = (purchase.total_amount || 0) - amountPaid;
            const isExpanded = expandedPurchaseId === purchase.id;
            
            return (
              <Card key={purchase.id} className={`overflow-hidden transition-all ${remainingDebt > 0 ? 'border-r-4 border-r-red-400' : 'border-r-4 border-r-green-400'}`}>
                <CardContent className="p-0">
                  {/* Main Row */}
                  <div 
                    className="p-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors"
                    onClick={() => setExpandedPurchaseId(isExpanded ? null : purchase.id)}
                  >
                    <div className="bg-purple-100 p-3 rounded-xl">
                      <ShoppingBag className="w-6 h-6 text-purple-600" />
                    </div>
                    
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-lg truncate">{purchase.supplier_name}</h3>
                        <span className={`text-xs px-2 py-0.5 rounded-full whitespace-nowrap ${statusColors[purchase.payment_status]}`}>
                          {purchase.payment_status?.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {purchase.purchase_date}
                        </span>
                        {purchase.purchase_number && (
                          <span>מס׳ {purchase.purchase_number}</span>
                        )}
                        <span>{purchase.items?.length || 0} פריטים</span>
                      </div>
                    </div>

                    <div className="text-left">
                      <p className="text-xl font-bold text-purple-600">
                        ₪{(purchase.total_amount || 0).toLocaleString()}
                      </p>
                      {remainingDebt > 0 && (
                        <p className="text-sm text-red-600 font-medium">
                          חוב: ₪{remainingDebt.toLocaleString()}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => { e.stopPropagation(); setPaymentPurchase(purchase); }}
                        className="text-green-600 border-green-300 hover:bg-green-50"
                      >
                        <CreditCard className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => { e.stopPropagation(); setEditingPurchase(purchase); setShowForm(true); }}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => { e.stopPropagation(); setExpandedPurchaseId(isExpanded ? null : purchase.id); }}
                      >
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>

                  {/* Expanded Details */}
                  {isExpanded && (
                    <div className="border-t bg-gray-50 p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Items List */}
                        <div>
                          <h4 className="font-semibold mb-2 text-gray-700">פריטים:</h4>
                          <div className="bg-white rounded-lg border overflow-hidden">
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
                          <div className="bg-white rounded-lg border p-4 space-y-3">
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

                          {/* Quick Payment History View */}
                          {purchase.payment_history && purchase.payment_history.length > 0 && (
                            <div className="bg-white rounded-lg border p-3 mt-3">
                              <h5 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                                <CreditCard className="w-4 h-4" />
                                פירוט תשלומים
                              </h5>
                              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                                {purchase.payment_history.map((payment, idx) => (
                                  <div key={idx} className="flex justify-between items-center p-2 bg-gray-50 rounded border text-sm hover:bg-gray-100 transition-colors">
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
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}