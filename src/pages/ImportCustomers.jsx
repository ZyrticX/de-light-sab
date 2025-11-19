import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Upload, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

export default function ImportCustomers() {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const queryClient = useQueryClient();

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleImport = async () => {
    if (!file) {
      toast.error('אנא בחר קובץ');
      return;
    }

    try {
      // Upload file
      setUploading(true);
      const uploadResult = await base44.integrations.Core.UploadFile({ file });
      const fileUrl = uploadResult.file_url;
      setUploading(false);

      // Extract data
      setExtracting(true);
      const extractResult = await base44.integrations.Core.ExtractDataFromUploadedFile({
        file_url: fileUrl,
        json_schema: {
          type: "object",
          properties: {
            customers: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  network_name: { type: "string" },
                  branch_name: { type: "string" },
                  city: { type: "string" },
                  address: { type: "string" },
                  phone: { type: "string" },
                  discount: { type: "string" }
                }
              }
            }
          }
        }
      });
      setExtracting(false);

      if (extractResult.status === 'error') {
        toast.error('שגיאה בחילוץ נתונים: ' + extractResult.details);
        return;
      }

      const extractedData = extractResult.output;
      
      // Group by network
      setImporting(true);
      const networks = {};
      extractedData.customers.forEach(row => {
        const networkName = row.network_name;
        if (!networks[networkName]) {
          networks[networkName] = {
            name: networkName,
            type: 'רשת',
            phone: row.phone,
            address: '',
            city: '',
            status: 'פעיל',
            branches: []
          };
        }
        
        networks[networkName].branches.push({
          branch_name: row.branch_name,
          address: row.address || '',
          city: row.city || '',
          phone: row.phone || '',
          contact_person: ''
        });
      });

      // Create customers
      let created = 0;
      for (const network of Object.values(networks)) {
        await base44.entities.Customer.create(network);
        created++;
      }

      setImporting(false);
      setResult({
        success: true,
        message: `יובאו בהצלחה ${created} רשתות עם סך של ${extractedData.customers.length} סניפים`
      });
      
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      toast.success('הייבוא הושלם בהצלחה!');
      
    } catch (error) {
      setUploading(false);
      setExtracting(false);
      setImporting(false);
      setResult({
        success: false,
        message: 'שגיאה בייבוא: ' + error.message
      });
      toast.error('שגיאה בייבוא');
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">ייבוא לקוחות וסניפים</h1>
        <p className="text-gray-500 mt-1">העלה קובץ אקסל או CSV לייבוא רשתות וסניפים</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>העלאת קובץ</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <Input
              type="file"
              onChange={handleFileChange}
              accept=".xlsx,.xls,.csv,.png,.jpg,.jpeg,.pdf"
              className="max-w-md mx-auto"
            />
            {file && (
              <p className="text-sm text-gray-600 mt-2">קובץ נבחר: {file.name}</p>
            )}
          </div>

          <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg text-sm">
            <p className="font-medium mb-2">פורמט הקובץ צריך להכיל:</p>
            <ul className="list-disc list-inside space-y-1 text-gray-700">
              <li>עמודה "עיר" או "רשת" - שם הרשת</li>
              <li>עמודה "כתובת" - שם הסניף</li>
              <li>עמודה "עיר" - עיר הסניף</li>
              <li>עמודה "כתובת" - כתובת הסניף</li>
              <li>עמודה "טלפון" - מספר טלפון</li>
            </ul>
          </div>

          <Button
            onClick={handleImport}
            disabled={!file || uploading || extracting || importing}
            className="w-full bg-green-600 hover:bg-green-700"
            size="lg"
          >
            {uploading && (
              <>
                <Loader2 className="w-5 h-5 ml-2 animate-spin" />
                מעלה קובץ...
              </>
            )}
            {extracting && (
              <>
                <Loader2 className="w-5 h-5 ml-2 animate-spin" />
                מחלץ נתונים...
              </>
            )}
            {importing && (
              <>
                <Loader2 className="w-5 h-5 ml-2 animate-spin" />
                מייבא למערכת...
              </>
            )}
            {!uploading && !extracting && !importing && (
              <>
                <Upload className="w-5 h-5 ml-2" />
                ייבא נתונים
              </>
            )}
          </Button>

          {result && (
            <div className={`p-4 rounded-lg border ${
              result.success 
                ? 'bg-green-50 border-green-200' 
                : 'bg-red-50 border-red-200'
            }`}>
              <div className="flex items-start gap-3">
                {result.success ? (
                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                ) : (
                  <AlertCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
                )}
                <div>
                  <p className={`font-medium ${
                    result.success ? 'text-green-800' : 'text-red-800'
                  }`}>
                    {result.success ? 'הייבוא הצליח!' : 'שגיאה בייבוא'}
                  </p>
                  <p className={`text-sm mt-1 ${
                    result.success ? 'text-green-700' : 'text-red-700'
                  }`}>
                    {result.message}
                  </p>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>הנחיות</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-gray-600">
          <p>1. הכן קובץ אקסל או CSV עם העמודות הנדרשות</p>
          <p>2. כל שורה צריכה לייצג סניף אחד</p>
          <p>3. סניפים עם אותו שם רשת יקובצו יחד תחת אותו לקוח</p>
          <p>4. המערכת תזהה אוטומטית את המבנה של הקובץ</p>
          <p>5. לאחר הייבוא, ניתן לערוך את הלקוחות בעמוד "ניהול לקוחות"</p>
        </CardContent>
      </Card>
    </div>
  );
}