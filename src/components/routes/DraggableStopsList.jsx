import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { GripVertical, Trash2, MapPin, Package, CheckCircle } from 'lucide-react';

export default function DraggableStopsList({ stops, onReorder, onUpdateStop, onRemoveStop }) {
  const handleDragEnd = (result) => {
    if (!result.destination) return;
    
    const items = Array.from(stops);
    const [reorderedItem] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, reorderedItem);
    
    // Update stop numbers
    const updatedItems = items.map((item, index) => ({
      ...item,
      stop_number: index + 1
    }));
    
    onReorder(updatedItems);
  };

  // Handle item quantity change
  const handleItemQuantityChange = (stopIndex, itemIndex, field, value) => {
    const stop = stops[stopIndex];
    if (!stop.items) return;
    
    const updatedItems = stop.items.map((item, idx) => {
      if (idx === itemIndex) {
        return { ...item, [field]: parseInt(value) || 0 };
      }
      return item;
    });
    
    // Calculate total boxes
    const totalPlanned = updatedItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
    const totalDelivered = updatedItems.reduce((sum, item) => sum + (item.delivered || 0), 0);
    
    onUpdateStop(stopIndex, 'items', updatedItems);
    onUpdateStop(stopIndex, 'boxes_planned', totalPlanned);
    onUpdateStop(stopIndex, 'boxes_delivered', totalDelivered);
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <Droppable droppableId="stops">
        {(provided, snapshot) => (
          <div
            {...provided.droppableProps}
            ref={provided.innerRef}
            className={`space-y-2 p-2 rounded-lg transition-colors ${
              snapshot.isDraggingOver ? 'bg-blue-50' : ''
            }`}
          >
            {stops.map((stop, index) => {
              // Create unique ID based on stop data, not just index
              const stopUniqueId = stop._uid || stop.branch_id || `${stop.customer_name}-${stop.branch_name}-${index}`;
              const hasItems = stop.items && stop.items.length > 0;
              
              return (
              <Draggable key={stopUniqueId} draggableId={stopUniqueId} index={index}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.draggableProps}
                    className={`${snapshot.isDragging ? 'z-50' : ''}`}
                  >
                    <Card className={`transition-shadow ${
                      snapshot.isDragging ? 'shadow-xl ring-2 ring-blue-500' : 'hover:shadow-md'
                    }`}>
                      <CardContent className="p-3">
                        <div className="flex items-start gap-3">
                          {/* Drag Handle */}
                          <div
                            {...provided.dragHandleProps}
                            className="flex flex-col items-center gap-1 cursor-grab active:cursor-grabbing pt-1"
                          >
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-white text-sm ${
                              index === 0 ? 'bg-green-600' : 
                              index === stops.length - 1 ? 'bg-red-600' : 
                              'bg-blue-600'
                            }`}>
                              {index + 1}
                            </div>
                            <GripVertical className="w-4 h-4 text-gray-400" />
                          </div>

                          {/* Stop Details */}
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center justify-between">
                              <div>
                                <p className="font-semibold text-gray-900">{stop.customer_name}</p>
                                <p className="text-sm text-gray-600">{stop.branch_name}</p>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => onRemoveStop(index)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>

                            <div className="flex items-center gap-2 text-sm text-gray-500">
                              <MapPin className="w-4 h-4" />
                              <span>{stop.address}</span>
                            </div>

                            {/* Products Table */}
                            {hasItems ? (
                              <div className="border rounded-lg overflow-hidden bg-slate-50/50">
                                <table className="w-full text-sm">
                                  <thead className="bg-slate-100">
                                    <tr>
                                      <th className="text-right px-2 py-1 font-medium text-slate-600">מוצר</th>
                                      <th className="text-center px-2 py-1 font-medium text-slate-600 w-20">מתוכנן</th>
                                      <th className="text-center px-2 py-1 font-medium text-slate-600 w-20">חולק</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {stop.items.map((item, itemIdx) => (
                                      <tr key={item.product_id || itemIdx} className="border-t border-slate-100">
                                        <td className="px-2 py-1">
                                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                                            {item.product_name}
                                          </Badge>
                                        </td>
                                        <td className="px-2 py-1">
                                          <Input
                                            type="number"
                                            min="0"
                                            className="h-7 w-16 text-center text-sm mx-auto"
                                            value={item.quantity || ''}
                                            onChange={(e) => handleItemQuantityChange(index, itemIdx, 'quantity', e.target.value)}
                                          />
                                        </td>
                                        <td className="px-2 py-1">
                                          <Input
                                            type="number"
                                            min="0"
                                            className="h-7 w-16 text-center text-sm mx-auto"
                                            value={item.delivered || ''}
                                            onChange={(e) => handleItemQuantityChange(index, itemIdx, 'delivered', e.target.value)}
                                          />
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                  <tfoot className="bg-slate-100 border-t border-slate-200">
                                    <tr>
                                      <td className="px-2 py-1 font-medium text-slate-700">סה"כ</td>
                                      <td className="text-center px-2 py-1 font-bold text-blue-700">
                                        {stop.items.reduce((sum, item) => sum + (item.quantity || 0), 0)}
                                      </td>
                                      <td className="text-center px-2 py-1 font-bold text-green-700">
                                        {stop.items.reduce((sum, item) => sum + (item.delivered || 0), 0)}
                                      </td>
                                    </tr>
                                  </tfoot>
                                </table>
                              </div>
                            ) : (
                              // Fallback for stops without items - show simple inputs
                              <div className="grid grid-cols-2 gap-2">
                                <div className="flex items-center gap-2">
                                  <Package className="w-4 h-4 text-orange-500" />
                                  <Input
                                    type="number"
                                    min="0"
                                    placeholder="קרטונים מתוכננים"
                                    value={stop.boxes_planned || ''}
                                    onChange={(e) => onUpdateStop(index, 'boxes_planned', parseInt(e.target.value) || 0)}
                                    className="h-8 text-sm"
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <CheckCircle className="w-4 h-4 text-green-500" />
                                  <Input
                                    type="number"
                                    min="0"
                                    placeholder="קרטונים חולקו"
                                    value={stop.boxes_delivered || ''}
                                    onChange={(e) => onUpdateStop(index, 'boxes_delivered', parseInt(e.target.value) || 0)}
                                    className="h-8 text-sm"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </Draggable>
            );})}
            {provided.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>
  );
}
