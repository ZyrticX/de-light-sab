import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Settings, MapPin, Database, RefreshCw } from 'lucide-react';
import BranchSyncManager from '../components/admin/BranchSyncManager';

export default function AdminSettings() {
  return (
    <div className="container mx-auto p-6 space-y-6" dir="rtl">
      <div className="flex items-center gap-3">
        <Settings className="w-8 h-8 text-slate-600" />
        <div>
          <h1 className="text-2xl font-bold text-slate-800">הגדרות מערכת</h1>
          <p className="text-sm text-gray-500">ניהול וסנכרון נתונים</p>
        </div>
      </div>

      <Tabs defaultValue="sync" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="sync" className="flex items-center gap-2">
            <MapPin className="w-4 h-4" />
            סנכרון מיקומים
          </TabsTrigger>
          <TabsTrigger value="maintenance" className="flex items-center gap-2">
            <Database className="w-4 h-4" />
            תחזוקה
          </TabsTrigger>
        </TabsList>

        <TabsContent value="sync" className="mt-6">
          <div className="grid gap-6">
            <BranchSyncManager />
            
            <Card className="max-w-2xl">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <RefreshCw className="w-5 h-5 text-green-600" />
                  מתי לבצע סנכרון?
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-gray-600 space-y-2">
                <p>• <strong>אחרי ייבוא לקוחות חדשים</strong> - כדי להוסיף קואורדינטות לכל הסניפים החדשים</p>
                <p>• <strong>כשמסלולים לא מחושבים נכון</strong> - אם נקודות מופיעות במקום הלא נכון על המפה</p>
                <p>• <strong>עדכון תקופתי</strong> - מומלץ פעם בחודש לוודא שכל הנתונים מעודכנים</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="maintenance" className="mt-6">
          <Card className="max-w-2xl">
            <CardHeader>
              <CardTitle>תחזוקת מערכת</CardTitle>
              <CardDescription>פעולות תחזוקה ובדיקת תקינות</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-gray-500">אין פעולות תחזוקה זמינות כרגע</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

