import { useState, useEffect, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CreditCard, Calendar, Trash2, Upload, FileText, Building2, Loader2, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

export default function SupplierPaymentModal({ supplierName, purchases, onClose }) {
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentBank, setPaymentBank] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [invoiceReceived, setInvoiceReceived] = useState(false);
  const [paymentNotes, setPaymentNotes] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [matching, setMatching] = useState(false);

  const queryClient = useQueryClient();

  // Get all payment history from all purchases for this supplier
  const allPaymentHistory = useMemo(() => {
    const history = [];
    purchases.forEach(purchase => {
      (purchase.payment_history || []).forEach(payment => {
        history.push({
          ...payment,
          purchaseId: purchase.id,
          purchaseDate: purchase.purchase_date
        });
      });
    });
    // Sort by date descending
    return history.sort((a, b) => new Date(b.date) - new Date(a.date));
  }, [purchases]);

  const [paymentHistory, setPaymentHistory] = useState(allPaymentHistory);

  useEffect(() => {
    setPaymentHistory(allPaymentHistory);
  }, [allPaymentHistory]);

  // Calculate totals for the supplier
  const totalAmount = useMemo(() => {
    return purchases.reduce((sum, p) => sum + (p.total_amount || 0), 0);
  }, [purchases]);

  const amountPaid = paymentHistory.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  const remainingDebt = totalAmount - amountPaid;

  const updateMutation = useMutation({
    mutationFn: async (newPaymentHistory) => {
      // We need to distribute payments across purchases
      // Strategy: Apply payments chronologically to oldest purchases first
      const sortedPurchases = [...purchases].sort((a, b) => 
        new Date(a.purchase_date) - new Date(b.purchase_date)
      );

      // Calculate how much each purchase should have paid
      let remainingPayments = [...newPaymentHistory];
      const purchaseUpdates = sortedPurchases.map(purchase => {
        const purchasePayments = remainingPayments.filter(p => p.purchaseId === purchase.id);
        remainingPayments = remainingPayments.filter(p => p.purchaseId !== purchase.id);
        
        const paidAmount = purchasePayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        const purchaseDebt = (purchase.total_amount || 0) - paidAmount;
        
        let status = 'ממתין_לתשלום';
        if (purchaseDebt <= 0) {
          status = 'שולם_במלואו';
        } else if (paidAmount > 0) {
          status = 'שולם_חלקית';
        }

        return {
          id: purchase.id,
          payment_history: purchasePayments.map(({ purchaseId, purchaseDate, ...rest }) => rest),
          amount_paid: paidAmount,
          remaining_debt: purchaseDebt,
          payment_status: status
        };
      });

      // Handle new payments without purchaseId - assign to oldest unpaid purchase
      const unassignedPayments = newPaymentHistory.filter(p => !p.purchaseId);
      if (unassignedPayments.length > 0) {
        // Find the oldest purchase that still has debt
        for (const payment of unassignedPayments) {
          for (const update of purchaseUpdates) {
            if (update.remaining_debt > 0) {
              const cleanPayment = { ...payment };
              delete cleanPayment.purchaseId;
              delete cleanPayment.purchaseDate;
              update.payment_history.push(cleanPayment);
              update.amount_paid += Number(payment.amount) || 0;
              update.remaining_debt = purchases.find(p => p.id === update.id).total_amount - update.amount_paid;
              
              if (update.remaining_debt <= 0) {
                update.payment_status = 'שולם_במלואו';
              } else {
                update.payment_status = 'שולם_חלקית';
              }
              break;
            }
          }
        }
      }

      // Update all purchases
      await Promise.all(
        purchaseUpdates.map(update => 
          base44.entities.Purchase.update(update.id, {
            payment_history: update.payment_history,
            amount_paid: update.amount_paid,
            remaining_debt: update.remaining_debt,
            payment_status: update.payment_status
          })
        )
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchases'] });
      toast.success('התשלום נשמר - החוב עודכן');
    },
    onError: (error) => {
      toast.error('שגיאה: ' + error.message);
    }
  });

  const handleFileUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const result = await base44.integrations.Core.UploadFile({ file });
        uploadedUrls.push(result.file_url);
      }
      setAttachments(prev => [...prev, ...uploadedUrls]);
      toast.success(`${files.length} קבצים הועלו בהצלחה`);
    } catch (error) {
      toast.error('שגיאה בהעלאת הקובץ');
    } finally {
      setUploading(false);
    }
  };

  const removeAttachment = (index) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddPayment = async () => {
    const amount = parseFloat(paymentAmount);
    if (!amount || amount <= 0) {
      toast.error('יש להזין סכום תקין');
      return;
    }
    if (amount > remainingDebt) {
      toast.error('הסכום גדול מיתרת החוב');
      return;
    }

    const newPayment = {
      date: paymentDate,
      amount: amount,
      bank: paymentBank || undefined,
      reference: paymentReference || undefined,
      invoice_received: invoiceReceived,
      attachments: attachments.length > 0 ? attachments : undefined,
      notes: paymentNotes
    };

    const newHistory = [...paymentHistory, newPayment];
    setPaymentHistory(newHistory);

    // Reset form
    setPaymentAmount('');
    setPaymentBank('');
    setPaymentReference('');
    setInvoiceReceived(false);
    setPaymentNotes('');
    setAttachments([]);
    
    // Save immediately to database
    try {
      await updateMutation.mutateAsync(newHistory);
    } catch (error) {
      // Error is already handled by mutation onError
    }
  };

  const handleDeletePayment = async (index) => {
    if (!confirm('למחוק את התשלום?')) return;

    const newHistory = paymentHistory.filter((_, i) => i !== index);
    setPaymentHistory(newHistory);
    
    // Save immediately to database
    try {
      await updateMutation.mutateAsync(newHistory);
    } catch (error) {
      // Error is already handled by mutation onError
    }
  };

  const toggleInvoiceReceived = async (index) => {
    const newHistory = paymentHistory.map((payment, i) => {
      if (i === index) {
        return { ...payment, invoice_received: !payment.invoice_received };
      }
      return payment;
    });
    
    setPaymentHistory(newHistory);
    
    // Save immediately to database
    try {
      await updateMutation.mutateAsync(newHistory);
    } catch (error) {
      // Error is already handled by mutation onError
    }
  };

  const handleSmartMatch = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setMatching(true);
    try {
      toast.info('מעלה ומנתח חשבונית...', { duration: 2000 });
      
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      
      const response = await base44.functions.invoke('matchInvoice', {
        file_url,
        payments: paymentHistory,
        supplier_name: supplierName
      });

      const { match_index, confidence, reasoning, extracted_data } = response.data;

      if (match_index !== -1 && confidence !== 'low') {
        const payment = paymentHistory[match_index];
        
        const confirmed = window.confirm(
          `נמצאה התאמה!\n\n` +
          `החשבונית על סך ₪${extracted_data.amount} מתאריך ${extracted_data.date}\n` +
          `מתאימה לתשלום מ-${payment.date} על סך ₪${payment.amount}.\n\n` +
          `האם לשייך את החשבונית לתשלום זה ולסמן שהתקבלה?`
        );
        
        if (confirmed) {
          const newHistory = [...paymentHistory];
          newHistory[match_index] = {
            ...newHistory[match_index],
            invoice_received: true,
            attachments: [...(newHistory[match_index].attachments || []), file_url],
            reference: extracted_data.invoice_number || newHistory[match_index].reference
          };
          
          setPaymentHistory(newHistory);
          toast.success('החשבונית שוייכה בהצלחה!');
        }
      } else {
        toast.warning('לא נמצאה התאמה ברורה לתשלומים הקיימים.');
      }

    } catch (error) {
      console.error(error);
      toast.error('שגיאה בניתוח החשבונית');
    } finally {
      setMatching(false);
      e.target.value = '';
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-green-600" />
            תשלומים - {supplierName}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-3">
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-blue-600">סה״כ רכישות</p>
                <p className="text-lg font-bold text-blue-700">
                  ₪{totalAmount.toLocaleString()}
                </p>
                <p className="text-xs text-blue-500">{purchases.length} רכישות</p>
              </CardContent>
            </Card>
            <Card className="bg-green-50 border-green-200">
              <CardContent className="p-3 text-center">
                <p className="text-xs text-green-600">שולם</p>
                <p className="text-lg font-bold text-green-700">
                  ₪{amountPaid.toLocaleString()}
                </p>
              </CardContent>
            </Card>
            <Card className={`${remainingDebt > 0 ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
              <CardContent className="p-3 text-center">
                <p className={`text-xs ${remainingDebt > 0 ? 'text-red-600' : 'text-green-600'}`}>יתרת חוב</p>
                <p className={`text-lg font-bold ${remainingDebt > 0 ? 'text-red-700' : 'text-green-700'}`}>
                  ₪{remainingDebt.toLocaleString()}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Add Payment Form */}
          {remainingDebt > 0 && (
            <Card>
              <CardContent className="p-4 space-y-3">
                <h4 className="font-semibold">הוסף תשלום</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">סכום</Label>
                    <Input
                      type="number"
                      step="0.01"
                      placeholder="סכום לתשלום"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">תאריך</Label>
                    <Input
                      type="date"
                      value={paymentDate}
                      onChange={(e) => setPaymentDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">בנק</Label>
                    <Select value={paymentBank} onValueChange={setPaymentBank}>
                      <SelectTrigger>
                        <SelectValue placeholder="בחר בנק" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="לאומי">לאומי</SelectItem>
                        <SelectItem value="דיסקונט">דיסקונט</SelectItem>
                        <SelectItem value="מזרחי">מזרחי</SelectItem>
                        <SelectItem value="הפועלים">הפועלים</SelectItem>
                        <SelectItem value="אחר">אחר</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">אסמכתא</Label>
                    <Input
                      placeholder="מספר אסמכתא"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-2 p-2 bg-yellow-50 rounded-lg border border-yellow-200">
                  <input
                    type="checkbox"
                    id="invoiceReceived"
                    checked={invoiceReceived}
                    onChange={(e) => setInvoiceReceived(e.target.checked)}
                    className="w-4 h-4 rounded border-yellow-400"
                  />
                  <Label htmlFor="invoiceReceived" className="text-sm text-yellow-800 cursor-pointer">
                    התקבלה חשבונית כנגד ההעברה
                  </Label>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">הערות</Label>
                  <Input
                    placeholder="הערות (אופציונלי)"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                  />
                </div>
                
                {/* File Upload */}
                <div className="space-y-2">
                  <Label className="text-xs">חשבונית / צילום מסך</Label>
                  <div className="flex gap-2">
                    <label className="flex-1">
                      <div className="flex items-center justify-center gap-2 p-3 border-2 border-dashed rounded-lg cursor-pointer hover:bg-gray-50 transition-colors">
                        {uploading ? (
                          <Loader2 className="w-4 h-4 animate-spin text-gray-400" />
                        ) : (
                          <Upload className="w-4 h-4 text-gray-400" />
                        )}
                        <span className="text-sm text-gray-500">
                          {uploading ? 'מעלה...' : 'העלה קובץ'}
                        </span>
                      </div>
                      <input
                        type="file"
                        multiple
                        accept="image/*,.pdf"
                        className="hidden"
                        onChange={handleFileUpload}
                        disabled={uploading}
                      />
                    </label>
                  </div>
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {attachments.map((url, index) => (
                        <div key={index} className="flex items-center gap-1 px-2 py-1 bg-blue-50 rounded text-xs">
                          <FileText className="w-3 h-3 text-blue-600" />
                          <span className="text-blue-700">קובץ {index + 1}</span>
                          <button
                            type="button"
                            onClick={() => removeAttachment(index)}
                            className="text-red-500 hover:text-red-700 mr-1"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <Button 
                  onClick={handleAddPayment} 
                  className="w-full bg-green-600 hover:bg-green-700"
                  disabled={updateMutation.isPending || uploading}
                >
                  הוסף תשלום
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Payment History */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <h4 className="font-semibold flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                היסטוריית תשלומים ({paymentHistory.length})
              </h4>
              <label className="cursor-pointer">
                <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  matching 
                    ? 'bg-purple-100 text-purple-700 opacity-80 cursor-wait' 
                    : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:shadow-md'
                }`}>
                  {matching ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {matching ? 'מנתח...' : 'התאמת חשבונית חכמה'}
                </div>
                <input 
                  type="file" 
                  accept="image/*,.pdf" 
                  className="hidden" 
                  onChange={handleSmartMatch}
                  disabled={matching}
                />
              </label>
            </div>
            {paymentHistory.length > 0 ? (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {paymentHistory.map((payment, index) => (
                  <div key={index} className="p-3 bg-gray-50 rounded-lg border space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-medium text-green-600">₪{payment.amount.toLocaleString()}</p>
                        <p className="text-xs text-gray-500">{payment.date}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleDeletePayment(index)}
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {payment.bank && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 rounded">
                          <Building2 className="w-3 h-3" />
                          {payment.bank}
                        </span>
                      )}
                      {payment.reference && (
                        <span className="px-2 py-0.5 bg-purple-100 text-purple-700 rounded">
                          אסמכתא: {payment.reference}
                        </span>
                      )}
                      <label className="flex items-center gap-1.5 cursor-pointer select-none bg-white px-2 py-1 rounded border border-gray-200 hover:bg-gray-50 transition-colors">
                        <div className="relative flex items-center">
                          <input
                            type="checkbox"
                            checked={payment.invoice_received || false}
                            onChange={() => toggleInvoiceReceived(index)}
                            className="peer h-4 w-4 cursor-pointer appearance-none rounded border border-gray-300 shadow-sm transition-all checked:border-green-500 checked:bg-green-500 hover:border-green-400"
                          />
                          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-white opacity-0 peer-checked:opacity-100 pointer-events-none">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          </span>
                        </div>
                        <span className={`text-xs font-medium ${payment.invoice_received ? 'text-green-700' : 'text-gray-500'}`}>
                          {payment.invoice_received ? 'התקבלה חשבונית' : 'ללא חשבונית'}
                        </span>
                      </label>
                    </div>
                    {payment.attachments && payment.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {payment.attachments.map((url, i) => (
                          <a
                            key={i}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 rounded text-xs hover:bg-green-200"
                          >
                            <FileText className="w-3 h-3" />
                            קובץ {i + 1}
                          </a>
                        ))}
                      </div>
                    )}
                    {payment.notes && <p className="text-xs text-gray-400">{payment.notes}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-gray-400 py-4 text-sm">אין תשלומים עדיין</p>
            )}
          </div>

          <div className="flex justify-between pt-2 border-t">
            <Button 
              onClick={() => updateMutation.mutate(paymentHistory)}
              disabled={updateMutation.isPending}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  שומר...
                </>
              ) : (
                'שמור שינויים'
              )}
            </Button>
            <Button variant="outline" onClick={onClose}>
              סגור
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
