import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Loader2, MapPin, RefreshCw, CheckCircle2, XCircle, AlertTriangle, Database } from 'lucide-react';
import { toast } from 'sonner';

export default function BranchSyncManager() {
  const [isRunning, setIsRunning] = useState(false);
  const [isDryRun, setIsDryRun] = useState(true);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const runSync = async (dryRun = true) => {
    setIsRunning(true);
    setError(null);
    setResult(null);
    
    const modeLabel = dryRun ? 'בדיקה (Dry Run)' : 'עדכון אמיתי';
    toast.info(`מתחיל סנכרון קואורדינטות - ${modeLabel}...`);

    try {
      const response = await base44.functions.invoke('migrateBranchCoordinates', {
        dryRun: dryRun
      });
      
      const data = response?.data || response;
      
      if (data?.error) {
        throw new Error(data.details || data.error);
      }
      
      setResult(data);
      
      if (data.success) {
        if (dryRun) {
          toast.info(`בדיקה הושלמה! ${data.summary?.newlyGeocoded || 0} סניפים יעודכנו`);
        } else {
          toast.success(`סנכרון הושלם! ${data.summary?.newlyGeocoded || 0} סניפים עודכנו`);
        }
      }
    } catch (err) {
      console.error('Sync error:', err);
      let errorMsg = err.message || 'שגיאה לא ידועה';
      if (errorMsg.includes('Failed to send') || errorMsg.includes('CORS')) {
        errorMsg = 'שגיאת תקשורת עם השרת. נסה לרענן את הדף.';
      }
      setError(errorMsg);
      toast.error('שגיאה: ' + errorMsg, { duration: 10000 });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-blue-600" />
          סנכרון קואורדינטות סניפים
        </CardTitle>
        <CardDescription>
          עדכון מיקומי GPS לכל הסניפים במערכת באמצעות Google Maps API
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Action Buttons */}
        <div className="flex gap-3">
          <Button
            onClick={() => runSync(true)}
            disabled={isRunning}
            variant="outline"
            className="flex-1"
          >
            {isRunning && isDryRun ? (
              <Loader2 className="w-4 h-4 ml-2 animate-spin" />
            ) : (
              <Database className="w-4 h-4 ml-2" />
            )}
            בדיקה (Dry Run)
          </Button>
          <Button
            onClick={() => {
              setIsDryRun(false);
              runSync(false);
            }}
            disabled={isRunning}
            className="flex-1 bg-green-600 hover:bg-green-700"
          >
            {isRunning && !isDryRun ? (
              <Loader2 className="w-4 h-4 ml-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 ml-2" />
            )}
            הפעל סנכרון
          </Button>
        </div>

        {/* Error Display */}
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>שגיאה</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Results Display */}
        {result && (
          <div className="space-y-4">
            <Alert className={result.dryRun ? "border-blue-200 bg-blue-50" : "border-green-200 bg-green-50"}>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
              <AlertTitle>
                {result.dryRun ? 'תוצאות בדיקה' : 'סנכרון הושלם'}
              </AlertTitle>
              <AlertDescription>
                {result.dryRun 
                  ? 'זוהי בדיקה בלבד - לא בוצעו שינויים בבסיס הנתונים' 
                  : 'כל הסניפים עודכנו בהצלחה'}
              </AlertDescription>
            </Alert>

            {/* Summary Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              <Card className="bg-slate-50">
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-gray-500">סה"כ לקוחות</p>
                  <p className="text-xl font-bold">{result.summary?.totalCustomers || 0}</p>
                </CardContent>
              </Card>
              <Card className="bg-slate-50">
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-gray-500">סה"כ סניפים</p>
                  <p className="text-xl font-bold">{result.summary?.totalBranches || 0}</p>
                </CardContent>
              </Card>
              <Card className="bg-green-50">
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-green-600">כבר עם קואורדינטות</p>
                  <p className="text-xl font-bold text-green-700">{result.summary?.alreadyHadCoordinates || 0}</p>
                </CardContent>
              </Card>
              <Card className="bg-blue-50">
                <CardContent className="p-3 text-center">
                  <p className="text-xs text-blue-600">{result.dryRun ? 'יעודכנו' : 'עודכנו'}</p>
                  <p className="text-xl font-bold text-blue-700">{result.summary?.newlyGeocoded || 0}</p>
                </CardContent>
              </Card>
            </div>

            {/* Failed Branches */}
            {result.failedBranches && result.failedBranches.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-medium text-red-600 flex items-center gap-1">
                  <XCircle className="w-4 h-4" />
                  סניפים שנכשלו ({result.failedBranches.length})
                </h4>
                <div className="max-h-40 overflow-y-auto border rounded-lg p-2 bg-red-50">
                  {result.failedBranches.map((branch, idx) => (
                    <div key={idx} className="text-sm py-1 border-b last:border-b-0">
                      <span className="font-medium">{branch.customer}</span>
                      <span className="text-gray-500"> / {branch.branch}</span>
                      <Badge variant="outline" className="mr-2 text-xs">
                        {branch.city || 'לא ידוע'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Info Box */}
        <Alert className="border-amber-200 bg-amber-50">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertTitle>הערות</AlertTitle>
          <AlertDescription className="text-sm">
            <ul className="list-disc list-inside mt-1 space-y-1">
              <li>הפעל קודם "בדיקה" כדי לראות כמה סניפים יעודכנו</li>
              <li>סניפים שכבר יש להם קואורדינטות לא ישתנו</li>
              <li>הסנכרון משתמש ב-Google Maps API ועלול לקחת מספר דקות</li>
              <li>מומלץ לבצע גיבוי לפני הפעלת סנכרון מלא</li>
            </ul>
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}

