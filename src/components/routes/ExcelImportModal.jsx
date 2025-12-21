import { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { 
  FileSpreadsheet, Upload, CheckCircle, AlertCircle, 
  Loader2, Download, X, FileUp 
} from 'lucide-react';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

export default function ExcelImportModal({ 
  allBranches, 
  selectedDate,
  onImportComplete 
}) {
  const [open, setOpen] = useState(false);
  const [parsedData, setParsedData] = useState([]);
  const [matchedData, setMatchedData] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [step, setStep] = useState('upload'); // upload, preview, complete
  const fileInputRef = useRef(null);
  const queryClient = useQueryClient();

  // Match imported data with existing branches
  const matchBranches = (importedRows) => {
    const matched = importedRows.map(row => {
      // Try to find matching branch by chain name + branch name
      const chainName = (row.רשת || row.chain || row['שם רשת'] || '').trim().toLowerCase();
      const branchName = (row.סניף || row.branch || row['שם סניף'] || '').trim().toLowerCase();
      const boxes = parseInt(row['כמות קרטונים'] || row.boxes || row.quantity || row.כמות || 0);
      const date = row.תאריך || row.date || selectedDate;

      // Find matching branch
      const matchedBranch = allBranches.find(b => {
        const customerMatch = b.customer_name?.toLowerCase().includes(chainName) || 
                              chainName.includes(b.customer_name?.toLowerCase());
        const branchMatch = b.branch_name?.toLowerCase().includes(branchName) || 
                           branchName.includes(b.branch_name?.toLowerCase()) ||
                           b.city?.toLowerCase().includes(branchName);
        return customerMatch && branchMatch;
      });

      return {
        original: row,
        chainName: row.רשת || row.chain || row['שם רשת'] || '',
        branchName: row.סניף || row.branch || row['שם סניף'] || '',
        boxes,
        date,
        matched: !!matchedBranch,
        branch: matchedBranch
      };
    });

    return matched;
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData = XLSX.utils.sheet_to_json(worksheet);

      if (jsonData.length === 0) {
        toast.error('הקובץ ריק או בפורמט לא תקין');
        return;
      }

      setParsedData(jsonData);
      const matched = matchBranches(jsonData);
      setMatchedData(matched);
      setStep('preview');
      
      const matchedCount = matched.filter(m => m.matched).length;
      toast.success(`נקראו ${jsonData.length} שורות, ${matchedCount} התאמות נמצאו`);

    } catch (error) {
      console.error('Error parsing Excel:', error);
      toast.error('שגיאה בקריאת הקובץ: ' + error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  const createOrdersMutation = useMutation({
    mutationFn: async (orders) => {
      const results = [];
      for (const order of orders) {
        try {
          const result = await base44.entities.Order.create(order);
          results.push({ success: true, data: result });
        } catch (error) {
          results.push({ success: false, error: error.message });
        }
      }
      return results;
    },
    onSuccess: (results) => {
      const successCount = results.filter(r => r.success).length;
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success(`נוצרו ${successCount} הזמנות בהצלחה`);
      setStep('complete');
    },
    onError: (error) => {
      toast.error('שגיאה ביצירת הזמנות: ' + error.message);
    }
  });

  const handleImport = () => {
    const matchedRows = matchedData.filter(m => m.matched && m.branch);
    
    if (matchedRows.length === 0) {
      toast.error('אין התאמות לייבוא');
      return;
    }

    const ordersToCreate = matchedRows.map(row => ({
      customer_id: row.branch.id.split('_')[0],
      customer_name: row.branch.customer_name,
      branch_id: row.branch.id,
      branch_name: row.branch.branch_name,
      branch_address: row.branch.address,
      branch_city: row.branch.city,
      order_date: row.date || selectedDate,
      delivery_date: row.date || selectedDate,
      boxes_ordered: row.boxes,
      status: 'חדשה',
      items: [],
      total_amount: 0,
      notes: 'יובא מקובץ Excel'
    }));

    createOrdersMutation.mutate(ordersToCreate);
  };

  const handleClose = () => {
    setOpen(false);
    setParsedData([]);
    setMatchedData([]);
    setStep('upload');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (step === 'complete' && onImportComplete) {
      onImportComplete();
    }
  };

  const downloadTemplate = () => {
    const template = [
      { 'רשת': 'שופרסל', 'סניף': 'חיפה מרכז', 'כמות קרטונים': 10, 'תאריך': selectedDate },
      { 'רשת': 'רמי לוי', 'סניף': 'נתניה', 'כמות קרטונים': 5, 'תאריך': selectedDate }
    ];
    
    const ws = XLSX.utils.json_to_sheet(template);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'הזמנות');
    XLSX.writeFile(wb, `תבנית_הזמנות_${selectedDate}.xlsx`);
    toast.success('התבנית הורדה');
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => isOpen ? setOpen(true) : handleClose()}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 border-dashed border-2 hover:border-green-500 hover:bg-green-50">
          <FileSpreadsheet className="w-4 h-4 text-green-600" />
          ייבוא מ-Excel
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            ייבוא נתוני מכר מקובץ Excel
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto">
          {step === 'upload' && (
            <div className="space-y-6 p-4">
              {/* Instructions */}
              <Card className="bg-blue-50 border-blue-200">
                <CardContent className="p-4">
                  <h3 className="font-bold text-blue-800 mb-2">פורמט הקובץ הנדרש:</h3>
                  <div className="text-sm text-blue-700 space-y-1">
                    <p>• עמודות: <strong>רשת</strong>, <strong>סניף</strong>, <strong>כמות קרטונים</strong>, <strong>תאריך</strong></p>
                    <p>• המערכת תתאים אוטומטית את הסניפים לפי שם הרשת ושם הסניף</p>
                  </div>
                </CardContent>
              </Card>

              {/* Upload Area */}
              <div 
                className="border-2 border-dashed border-slate-300 rounded-xl p-12 text-center hover:border-green-500 hover:bg-green-50/30 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                {isProcessing ? (
                  <div className="flex flex-col items-center gap-3">
                    <Loader2 className="w-12 h-12 text-green-600 animate-spin" />
                    <p className="text-slate-600">מעבד קובץ...</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <FileUp className="w-12 h-12 text-slate-400" />
                    <p className="text-lg text-slate-600">לחץ כאן או גרור קובץ Excel</p>
                    <p className="text-sm text-slate-400">תומך בקבצי .xlsx, .xls, .csv</p>
                  </div>
                )}
              </div>

              {/* Download Template */}
              <div className="flex justify-center">
                <Button variant="outline" onClick={downloadTemplate} className="gap-2">
                  <Download className="w-4 h-4" />
                  הורד תבנית לדוגמה
                </Button>
              </div>
            </div>
          )}

          {step === 'preview' && (
            <div className="space-y-4 p-4">
              {/* Summary */}
              <div className="flex gap-4 justify-center">
                <Card className="bg-green-50 flex-1 max-w-[200px]">
                  <CardContent className="p-3 text-center">
                    <CheckCircle className="w-6 h-6 text-green-600 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-green-700">
                      {matchedData.filter(m => m.matched).length}
                    </p>
                    <p className="text-xs text-green-600">התאמות נמצאו</p>
                  </CardContent>
                </Card>
                <Card className="bg-orange-50 flex-1 max-w-[200px]">
                  <CardContent className="p-3 text-center">
                    <AlertCircle className="w-6 h-6 text-orange-600 mx-auto mb-1" />
                    <p className="text-2xl font-bold text-orange-700">
                      {matchedData.filter(m => !m.matched).length}
                    </p>
                    <p className="text-xs text-orange-600">לא נמצאו</p>
                  </CardContent>
                </Card>
              </div>

              {/* Data Table */}
              <div className="border rounded-lg max-h-[400px] overflow-y-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-white z-10">
                    <TableRow>
                      <TableHead className="text-center w-12">סטטוס</TableHead>
                      <TableHead className="text-right">רשת</TableHead>
                      <TableHead className="text-right">סניף</TableHead>
                      <TableHead className="text-center">קרטונים</TableHead>
                      <TableHead className="text-right">התאמה במערכת</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {matchedData.map((row, index) => (
                      <TableRow key={index} className={row.matched ? 'bg-green-50/50' : 'bg-orange-50/50'}>
                        <TableCell className="text-center">
                          {row.matched ? (
                            <CheckCircle className="w-5 h-5 text-green-600 mx-auto" />
                          ) : (
                            <AlertCircle className="w-5 h-5 text-orange-500 mx-auto" />
                          )}
                        </TableCell>
                        <TableCell className="font-medium">{row.chainName}</TableCell>
                        <TableCell>{row.branchName}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant="secondary">{row.boxes}</Badge>
                        </TableCell>
                        <TableCell>
                          {row.matched && row.branch ? (
                            <span className="text-green-700">
                              {row.branch.customer_name} - {row.branch.branch_name}
                            </span>
                          ) : (
                            <span className="text-orange-600 text-sm">לא נמצאה התאמה</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Actions */}
              <div className="flex gap-3 justify-end pt-4 border-t">
                <Button variant="outline" onClick={() => setStep('upload')}>
                  <X className="w-4 h-4 ml-2" />
                  בחר קובץ אחר
                </Button>
                <Button 
                  onClick={handleImport}
                  disabled={createOrdersMutation.isPending || matchedData.filter(m => m.matched).length === 0}
                  className="bg-green-600 hover:bg-green-700"
                >
                  {createOrdersMutation.isPending ? (
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4 ml-2" />
                  )}
                  יבא {matchedData.filter(m => m.matched).length} הזמנות
                </Button>
              </div>
            </div>
          )}

          {step === 'complete' && (
            <div className="p-8 text-center">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <h3 className="text-xl font-bold text-green-700 mb-2">הייבוא הושלם בהצלחה!</h3>
              <p className="text-slate-600 mb-6">
                ההזמנות נוספו למערכת ויופיעו ברשימת ההזמנות.
              </p>
              <Button onClick={handleClose} className="bg-green-600 hover:bg-green-700">
                סגור
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

