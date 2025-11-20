import React, { useState, useEffect } from 'react';
import { base44 } from '@/api/base44Client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { X, Smartphone, QrCode, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

export default function WhatsAppConnect({ onClose }) {
  const [isConnected, setIsConnected] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkConnection = async () => {
      try {
        setIsChecking(true);
        const conversations = await base44.agents.listConversations({
          agent_name: 'order_intake'
        });
        setIsConnected(conversations && conversations.length > 0);
      } catch (error) {
        setIsConnected(false);
      } finally {
        setIsChecking(false);
      }
    };

    checkConnection();
    const interval = setInterval(checkConnection, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleConnect = () => {
    const url = base44.agents.getWhatsAppConnectURL('order_intake');
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="flex flex-row items-center justify-between border-b">
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-green-600" />
            חיבור ווטסאפ לקליטת הזמנות
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </CardHeader>
        <CardContent className="pt-6 space-y-6">
          {/* Connection Status */}
          <div className={`p-4 rounded-lg border-2 ${
            isChecking 
              ? 'bg-gray-50 border-gray-200' 
              : isConnected 
                ? 'bg-green-50 border-green-200' 
                : 'bg-red-50 border-red-200'
          }`}>
            <div className="flex items-center gap-3">
              {isChecking ? (
                <Loader2 className="w-6 h-6 text-gray-500 animate-spin" />
              ) : isConnected ? (
                <CheckCircle className="w-6 h-6 text-green-600" />
              ) : (
                <AlertCircle className="w-6 h-6 text-red-600" />
              )}
              <div>
                <p className={`font-bold ${
                  isChecking 
                    ? 'text-gray-700' 
                    : isConnected 
                      ? 'text-green-700' 
                      : 'text-red-700'
                }`}>
                  {isChecking 
                    ? 'בודק חיבור...' 
                    : isConnected 
                      ? '✅ מכשיר מחובר בהצלחה!' 
                      : '❌ אין מכשיר מחובר'}
                </p>
                <p className="text-sm text-gray-600">
                  {isConnected 
                    ? 'המערכת מוכנה לקבל הזמנות מווטסאפ' 
                    : 'יש לחבר מכשיר כדי לקבל הזמנות'}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-green-50 p-4 rounded-lg">
            <p className="text-sm text-green-900 font-medium mb-3">
              📱 מספר הווטסאפ לקליטת הזמנות:
            </p>
            <div className="bg-white p-4 rounded-lg border-2 border-green-200 text-center">
              <p className="text-3xl font-bold text-green-700 direction-ltr">
                0505466116
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <p className="text-sm font-medium text-gray-700">
              📨 איך זה עובד:
            </p>
            <div className="text-sm text-gray-600 space-y-3 bg-gray-50 p-4 rounded-lg">
              <p className="font-medium">הסניפים פשוט שולחים הודעה למספר הזה בפורמט:</p>
              <div className="bg-white p-3 rounded border text-sm font-mono">
                <p>אני רוצה להזמין</p>
                <p>20 קרטונים</p>
                <p>3 קילו</p>
                <p>למחר</p>
              </div>
              <p className="text-green-700 font-medium">והאגנט יטפל בכל השאר אוטומטית! ✨</p>
            </div>
          </div>

          <Button
            onClick={() => window.open('https://wa.me/972505466116?text=היי, אני בודק את החיבור למערכת הזמנות פרש מרקט 🍎', '_blank')}
            className="w-full bg-green-600 hover:bg-green-700 h-14 text-lg"
          >
            <Smartphone className="w-5 h-5 ml-2" />
            פתח ווטסאפ ושלח הודעת בדיקה
          </Button>

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-900">
              <strong>לאחר החיבור:</strong> כל סניף ששולח הודעה למספר הזה יקבל מענה אוטומטי מהאגנט, וההזמנות ייכנסו ישירות למערכת! 🚀
            </p>
          </div>

          <Button
            onClick={onClose}
            className="w-full"
            variant="outline"
          >
            סגור
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}