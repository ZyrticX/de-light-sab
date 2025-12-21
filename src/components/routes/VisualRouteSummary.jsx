import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { MapPin, Navigation, Package } from 'lucide-react';

export default function VisualRouteSummary({ stops }) {
  if (!stops || stops.length === 0) {
    return (
      <div className="text-center p-8 text-gray-500">
        אין נתונים להצגה
      </div>
    );
  }

  // Calculate cumulative totals
  let cumulativeDist = 0;
  let cumulativeTime = 0;
  let cumulativeBoxes = 0;

  // Aggregate product totals across all stops
  const productTotals = {};
  stops.forEach(stop => {
    if (stop.items && Array.isArray(stop.items)) {
      stop.items.forEach(item => {
        const name = item.product_name || 'לא ידוע';
        if (!productTotals[name]) productTotals[name] = 0;
        productTotals[name] += item.quantity || 0;
      });
    }
  });

  return (
    <Card className="w-full h-full overflow-hidden flex flex-col border-0 shadow-none">
      <CardHeader className="pb-2 px-0">
        <CardTitle className="text-lg flex items-center gap-2 text-slate-700">
          <Navigation className="w-5 h-5 text-blue-600" />
          סיכום מסלול מפורט
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 overflow-auto p-0">
        {/* Product Summary */}
        {Object.keys(productTotals).length > 0 && (
          <div className="p-3 bg-gradient-to-r from-purple-50 to-pink-50 border-b flex items-center gap-3 flex-wrap">
            <span className="text-sm font-medium text-purple-800 flex items-center gap-1">
              <Package className="w-4 h-4" />
              סיכום מוצרים:
            </span>
            {Object.entries(productTotals).map(([name, qty]) => (
              <Badge key={name} className="bg-white text-purple-700 border-purple-200 shadow-sm">
                {name}: {qty}
              </Badge>
            ))}
          </div>
        )}

        <Table>
          <TableHeader className="sticky top-0 bg-slate-50 z-10 shadow-sm">
            <TableRow>
              <TableHead className="w-12 text-center">#</TableHead>
              <TableHead className="text-right">לקוח / סניף</TableHead>
              <TableHead className="text-right">כתובת</TableHead>
              <TableHead className="text-center">קרטונים</TableHead>
              <TableHead className="text-center">מוצרים</TableHead>
              <TableHead className="text-center">מרחק (ק"מ)</TableHead>
              <TableHead className="text-center">סה"כ מצטבר</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {stops.map((stop, index) => {
              const dist = parseFloat(stop.distance_km || 0);
              const time = parseInt(stop.duration_traffic_minutes || 0);
              const boxes = parseInt(stop.boxes_planned || 0);

              cumulativeDist += dist;
              cumulativeTime += time;
              cumulativeBoxes += boxes;

              return (
                <TableRow key={stop._uid || index} className="hover:bg-slate-50/50 transition-colors">
                  <TableCell className="font-bold text-center text-slate-600 bg-slate-50/30">
                    {stop.stop_number}
                  </TableCell>
                  <TableCell className="font-medium">
                    <div className="flex flex-col">
                      <span className="text-slate-800">{stop.customer_name}</span>
                      <span className="text-xs text-slate-500">{stop.branch_name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1.5 text-sm text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate max-w-[180px]" title={stop.address}>
                        {stop.address}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    {boxes > 0 ? (
                      <Badge variant="secondary" className="bg-blue-50 text-blue-700 hover:bg-blue-100">
                        {boxes}
                      </Badge>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center">
                    {stop.items && stop.items.length > 0 ? (
                      <div className="flex flex-col gap-0.5">
                        {stop.items.map((item, idx) => (
                          <Badge 
                            key={idx} 
                            variant="outline" 
                            className="text-xs bg-purple-50 text-purple-700 border-purple-200"
                          >
                            {item.product_name}: {item.quantity}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-slate-300">-</span>
                    )}
                  </TableCell>
                  <TableCell className="text-center text-slate-600">
                    {index === 0 && dist === 0 ? '-' : dist.toFixed(1)}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="flex flex-col items-center text-xs text-slate-500">
                      <span>{cumulativeDist.toFixed(1)} ק"מ</span>
                      <span>{cumulativeTime} דק'</span>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
            
            {/* Summary Footer Row */}
            <TableRow className="bg-slate-50 border-t-2 border-slate-200 font-bold">
              <TableCell colSpan={3} className="text-right px-4 py-3">סיכום כולל:</TableCell>
              <TableCell className="text-center text-blue-700">{cumulativeBoxes}</TableCell>
              <TableCell className="text-center">
                {Object.keys(productTotals).length > 0 && (
                  <div className="flex flex-col gap-0.5">
                    {Object.entries(productTotals).map(([name, qty]) => (
                      <span key={name} className="text-xs text-purple-600">{name}: {qty}</span>
                    ))}
                  </div>
                )}
              </TableCell>
              <TableCell className="text-center">{cumulativeDist.toFixed(1)}</TableCell>
              <TableCell className="text-center bg-slate-100/50">-</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}