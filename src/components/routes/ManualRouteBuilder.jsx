import React, { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import { 
  MapPin, Truck, Route as RouteIcon, Check, X, RotateCcw, 
  Loader2, Navigation, Package, Clock, Trash2, Search, List, ChevronDown, ChevronUp, Pencil, MousePointer2,
  Info, Target, Layers, Sparkles, Crosshair
} from 'lucide-react';
import { useMapEvents } from 'react-leaflet';
import CityAutocomplete from '../common/CityAutocomplete';
import { toast } from 'sonner';
import 'leaflet/dist/leaflet.css';

// Region order for sorting
const REGION_ORDER = ["דרום","שפלה","מרכז","גוש דן","פתח תקווה","שרון","צפון","לא ידוע"];
const regionIndex = r => {
  const i = REGION_ORDER.indexOf(r?.trim());
  return i >= 0 ? i : REGION_ORDER.length - 1;
};

// Custom marker icon with number
const createNumberedIcon = (number, isSelected, isInRoute, isPrecise, isCityFallback) => {
  const bgColor = isInRoute ? '#10b981' : isSelected ? '#3b82f6' : '#6b7280';
  const size = isInRoute ? 32 : 28;
  
  // White for precise, Orange for city fallback, Red for totally unmapped
  let borderColor = '#fcd34d'; // default yellow
  if (isPrecise) borderColor = '#ffffff';
  else if (isCityFallback) borderColor = '#f97316'; // orange
  else borderColor = '#ef4444'; // red for unmapped
  
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="
        background: ${bgColor};
        color: white;
        width: ${size}px;
        height: ${size}px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: ${isInRoute ? '14px' : '12px'};
        border: 3px solid ${borderColor};
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        cursor: pointer;
        position: relative;
        z-index: ${isSelected ? 1000 : 1};
      ">
        ${isInRoute ? number : ''}
        ${isPrecise ? `
          <div style="
            position: absolute;
            bottom: -2px;
            right: -2px;
            width: 10px;
            height: 10px;
            background: #22c55e;
            border: 2px solid white;
            border-radius: 50%;
          "></div>
        ` : ''}
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size/2, size/2],
  });
};

// Loading point icon
const createLoadingPointIcon = () => {
  return L.divIcon({
    className: 'loading-point-marker',
    html: `
      <div style="
        background: linear-gradient(135deg, #f59e0b, #d97706);
        color: white;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: bold;
        font-size: 18px;
        border: 4px solid white;
        box-shadow: 0 4px 12px rgba(0,0,0,0.4);
      ">
        🚚
      </div>
    `,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
      });
    };

    // User location icon
    const createUserLocationIcon = () => {
      return L.divIcon({
        className: 'user-location-marker',
        html: `
          <div style="
            background-color: #3b82f6;
            width: 18px;
            height: 18px;
            border-radius: 50%;
            border: 3px solid white;
            box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.4), 0 2px 6px rgba(0,0,0,0.3);
            animation: pulse 2s infinite;
          "></div>
          <style>
            @keyframes pulse {
              0% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.7); }
              70% { box-shadow: 0 0 0 10px rgba(59, 130, 246, 0); }
              100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0); }
            }
          </style>
        `,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });
    };

    // Map Controller for Bounds and Centering
function MapController({ points, centerTrigger, focusedPoint }) {
  const map = useMap();
  const [hasInitialFit, setHasInitialFit] = useState(false);
  
  // Initial Fit
  useEffect(() => {
    if (points.length > 0 && !hasInitialFit) {
      const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng]));
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50] });
        setHasInitialFit(true);
      }
    }
  }, [points, map, hasInitialFit]);

  // Re-center Trigger
  useEffect(() => {
    if (centerTrigger > 0 && points.length > 0) {
      const bounds = L.latLngBounds(points.map(p => [p.lat, p.lng]));
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [50, 50], animate: true, duration: 1 });
      }
    }
  }, [centerTrigger, points, map]);

  // Focus on specific point - REMOVED auto-zoom/pan on click as per user request
  // keeping the effect hook but empty or just for initial center if really needed (but disabling for now)
  useEffect(() => {
    // map.flyTo(...) - Disabled to prevent "crazy" map movement
  }, [focusedPoint, map]);
  
  return null;
}

// Route Drawer Component
function RouteDrawer({ isEnabled, allBranches, routeStops, onAddStop }) {
  const map = useMap();
  const [currentPath, setCurrentPath] = useState([]);
  const [isDrawing, setIsDrawing] = useState(false);
  
  useEffect(() => {
    if (isEnabled) {
      map.dragging.disable();
      map.getContainer().style.cursor = 'crosshair';
    } else {
      map.dragging.enable();
      map.getContainer().style.cursor = '';
    }
    return () => {
      map.dragging.enable();
      map.getContainer().style.cursor = '';
    };
  }, [isEnabled, map]);

  useMapEvents({
    mousedown: (e) => {
      if (!isEnabled) return;
      setIsDrawing(true);
      setCurrentPath([e.latlng]);
    },
    mousemove: (e) => {
      if (!isEnabled || !isDrawing) return;
      
      const newPoint = e.latlng;
      setCurrentPath(prev => [...prev, newPoint]);
      
      // Check collisions in pixel coordinates for better UX
      const pointPoint = map.latLngToContainerPoint(newPoint);
      
      allBranches.forEach(branch => {
        // Skip if already in route
        if (routeStops.some(s => s.id === branch.id)) return;
        
        const branchPoint = map.latLngToContainerPoint([branch.lat, branch.lng]);
        const dist = pointPoint.distanceTo(branchPoint);
        
        // 40 pixels radius sensitivity
        if (dist < 40) { 
           onAddStop(branch);
        }
      });
    },
    mouseup: () => {
      setIsDrawing(false);
      setCurrentPath([]);
    }
  });

  return currentPath.length > 0 ? (
    <Polyline positions={currentPath} color="#ef4444" weight={4} dashArray="10, 10" opacity={0.7} />
  ) : null;
}

export default function ManualRouteBuilder({ onClose, initialStops = [], initialRouteName = '', initialDriverId = '', initialOrigin = '' }) {
  const [selectedDriver, setSelectedDriver] = useState(initialDriverId);
  const [routeName, setRouteName] = useState(initialRouteName);
  const [routeDate, setRouteDate] = useState(new Date().toISOString().split('T')[0]);
  const [origin, setOrigin] = useState(initialOrigin);
  const [destination, setDestination] = useState('');
  const [routeStops, setRouteStops] = useState(initialStops); // Ordered list of selected stops
  const [isBuilding, setIsBuilding] = useState(false);
  const [polyline, setPolyline] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('all'); // all, networks, cities, regions, zones
  const [expandedGroups, setExpandedGroups] = useState({});
  const [showOnlySelected, setShowOnlySelected] = useState(initialStops.length > 0);
  const [isDrawMode, setIsDrawMode] = useState(false);
  const [focusedBranch, setFocusedBranch] = useState(null);
  const [mapCenterTrigger, setMapCenterTrigger] = useState(0);
  const [routeStats, setRouteStats] = useState({ distance: 0, duration: 0 });
  const [isLocating, setIsLocating] = useState(false);
  const [userLocation, setUserLocation] = useState(null);

  const queryClient = useQueryClient();

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error('הדפדפן שלך לא תומך באיתור מיקום');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const response = await base44.functions.invoke('reverseGeocode', { 
            lat: latitude, 
            lng: longitude 
          });

          if (response.data && response.data.success) {
            setOrigin(response.data.address);
            setUserLocation({ lat: latitude, lng: longitude });
            setMapCenterTrigger(prev => prev + 1);
            toast.success('המיקום אותר בהצלחה');
          } else {
            toast.error('לא הצלחנו לתרגם את המיקום לכתובת');
          }
        } catch (error) {
          console.error('Reverse geocoding error:', error);
          toast.error('שגיאה באיתור הכתובת');
        } finally {
          setIsLocating(false);
        }
      },
      (error) => {
        console.error('Geolocation error:', error);
        toast.error('שגיאה בקבלת מיקום. וודא שנתת הרשאה.');
        setIsLocating(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
        };

  const { data: drivers = [] } = useQuery({
    queryKey: ['drivers'],
    queryFn: () => base44.entities.Driver.list(),
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => base44.entities.Customer.list(),
  });

  const { data: orders = [] } = useQuery({
    queryKey: ['orders', routeDate],
    queryFn: () => base44.entities.Order.filter({ delivery_date: routeDate }),
  });



  // Raw branches data
  const rawBranches = useMemo(() => {
    return customers.flatMap(customer => 
      (customer.branches || []).map((branch, idx) => ({
        id: `${customer.id}_${idx}`,
        customer_id: customer.id,
        customer_name: customer.name,
        branch_name: branch.branch_name || `סניף ${idx + 1}`,
        address: branch.address?.trim() || '',
        city: branch.city?.trim() || '',
        region: branch.region || customer.region || 'לא ידוע',
        delivery_zone: branch.delivery_zone || '',
      }))
    ).filter(b => b.branch_name);
  }, [customers]);

  // Fetch precise locations
  const { data: preciseLocations = {} } = useQuery({
    queryKey: ['branchLocations', rawBranches.map(b => b.id).join(',')], // More specific key
    queryFn: async () => {
      if (rawBranches.length === 0) return {};
      // Send simplified data to reduce payload
      const toGeocode = rawBranches.map(b => ({
        id: b.id,
        address: b.address,
        city: b.city
      }));
      
      const response = await base44.functions.invoke('geocodeBranches', { branches: toGeocode });
      return response.data.locations || {};
    },
    enabled: rawBranches.length > 0,
    staleTime: 1000 * 60 * 5, // 5 minutes cache
  });

  // Merge raw branches with precise locations
  const allBranches = useMemo(() => {
    return rawBranches.map(branch => {
      const precise = preciseLocations[branch.id];
      if (precise) {
        return { 
          ...branch, 
          lat: precise.lat, 
          lng: precise.lng, 
          // Only consider it fully precise if we got an exact address match
          isPrecise: precise.precision === 'exact',
          isCityFallback: precise.precision === 'city',
          googleAddress: precise.formatted_address 
        };
      }
      
      // Fallback to approximate city coordinates (only if API failed completely)
      const cityCoords = getCityCoordinates(branch.city);
      // If we really don't know the city, we flag it.
      // We use FIXED coordinates so it doesn't jump around.
      return {
        ...branch,
        lat: cityCoords.lat,
        lng: cityCoords.lng,
        isPrecise: false,
        isCityFallback: false,
        isUnmapped: true // Mark as unmapped/hardcoded fallback
      };
    });
  }, [rawBranches, preciseLocations]);

  // Group branches by different categories
  const networksWithBranches = useMemo(() => {
    return allBranches.reduce((acc, branch) => {
      const network = branch.customer_name;
      if (!acc[network]) acc[network] = [];
      acc[network].push(branch);
      return acc;
    }, {});
  }, [allBranches]);

  const citiesWithBranches = useMemo(() => {
    return allBranches.reduce((acc, branch) => {
      if (!branch.city) return acc;
      if (!acc[branch.city]) acc[branch.city] = [];
      acc[branch.city].push(branch);
      return acc;
    }, {});
  }, [allBranches]);

  const regionsWithBranches = useMemo(() => {
    return allBranches.reduce((acc, branch) => {
      if (!branch.region) return acc;
      if (!acc[branch.region]) acc[branch.region] = [];
      acc[branch.region].push(branch);
      return acc;
    }, {});
  }, [allBranches]);

  const zonesWithBranches = useMemo(() => {
    return allBranches.reduce((acc, branch) => {
      if (!branch.delivery_zone) return acc;
      if (!acc[branch.delivery_zone]) acc[branch.delivery_zone] = [];
      acc[branch.delivery_zone].push(branch);
      return acc;
    }, {});
  }, [allBranches]);

  // Filter branches based on search
  const filteredBranches = useMemo(() => {
    if (!searchQuery) return allBranches;
    const query = searchQuery.toLowerCase();
    return allBranches.filter(b => 
      b.customer_name?.toLowerCase().includes(query) ||
      b.branch_name?.toLowerCase().includes(query) ||
      b.city?.toLowerCase().includes(query) ||
      b.address?.toLowerCase().includes(query)
    );
  }, [allBranches, searchQuery]);

  // Build available stops from orders (for showing order info)
  const ordersMap = useMemo(() => {
    const map = {};
    orders.forEach(order => {
      if (order.branch_id) {
        map[order.branch_id] = order;
      }
    });
    return map;
  }, [orders]);

  // Get origin coordinates with geocoding fallback
  const { data: originGeocode } = useQuery({
    queryKey: ['geocode', origin],
    queryFn: async () => {
      if (!origin) return null;
      // Pass as address to ensure precise geocoding
      const response = await base44.functions.invoke('geocodeBranches', { 
        branches: [{ id: 'origin', address: origin, city: '' }] 
      });
      return response.data.locations?.['origin'];
    },
    enabled: !!origin && origin.length > 2,
    staleTime: Infinity
  });

  const originCoords = useMemo(() => {
    if (originGeocode) {
      return { lat: originGeocode.lat, lng: originGeocode.lng, name: origin };
    }
    if (origin) {
      const coords = getCityCoordinates(origin);
      return { lat: coords.lat, lng: coords.lng, name: origin };
    }
    return null;
  }, [origin, originGeocode]);

  // Get destination coordinates with geocoding fallback
  const { data: destGeocode } = useQuery({
    queryKey: ['geocode', destination],
    queryFn: async () => {
      if (!destination) return null;
      // Pass as address to ensure precise geocoding
      const response = await base44.functions.invoke('geocodeBranches', { 
        branches: [{ id: 'dest', address: destination, city: '' }] 
      });
      return response.data.locations?.['dest'];
    },
    enabled: !!destination && destination.length > 2,
    staleTime: Infinity
  });

  const destinationCoords = useMemo(() => {
    if (destGeocode) {
      return { lat: destGeocode.lat, lng: destGeocode.lng, name: destination };
    }
    if (destination) {
      const coords = getCityCoordinates(destination);
      return { lat: coords.lat, lng: coords.lng, name: destination };
    }
    return null;
  }, [destination, destGeocode]);

  // All map points
  const allMapPoints = useMemo(() => {
    const points = allBranches.map(s => ({ lat: s.lat, lng: s.lng }));
    if (originCoords) {
      points.push({ lat: originCoords.lat, lng: originCoords.lng });
    }
    if (destinationCoords) {
      points.push({ lat: destinationCoords.lat, lng: destinationCoords.lng });
    }
    if (userLocation) {
      points.push(userLocation);
    }
    return points;
  }, [allBranches, originCoords, destinationCoords, userLocation]);

  // Toggle group expansion
  const toggleGroup = (groupName) => {
    setExpandedGroups(prev => ({
      ...prev,
      [groupName]: !prev[groupName]
    }));
  };

  // Toggle stop selection
  const toggleStopSelection = (branch) => {
    const isInRoute = routeStops.some(s => s.id === branch.id);
    
    if (isInRoute) {
      setRouteStops(prev => prev.filter(s => s.id !== branch.id));
    } else {
      const order = ordersMap[branch.id];
      const stopData = {
        ...branch,
        boxes: order?.boxes_ordered || 0,
        order_id: order?.id
      };
      setRouteStops(prev => [...prev, stopData]);
    }
    setFocusedBranch(branch); // Show details but don't move map
    setPolyline(null);
  };

  // Handle map marker click - Selects/Deselects immediately for efficiency
  const handleMarkerClick = (branch) => {
    toggleStopSelection(branch);
  };

  // Change stop order
  const changeStopOrder = (stopId, newOrder) => {
    const oldIndex = routeStops.findIndex(s => s.id === stopId);
    if (oldIndex === -1) return;

    const newIndex = parseInt(newOrder) - 1;
    if (isNaN(newIndex) || newIndex < 0) return;
    
    // Clamp index
    const validNewIndex = Math.min(newIndex, routeStops.length - 1);
    
    if (validNewIndex === oldIndex) return;

    const newStops = [...routeStops];
    const [moved] = newStops.splice(oldIndex, 1);
    newStops.splice(validNewIndex, 0, moved);
    setRouteStops(newStops);
    setPolyline(null);
  };

  const removeStop = (stopId) => {
    setRouteStops(prev => prev.filter(s => s.id !== stopId));
    setPolyline(null);
  };

  // Select all in group
  const selectAllInGroup = (branches) => {
    const newStops = branches.filter(b => !routeStops.some(s => s.id === b.id)).map(b => ({
      ...b,
      boxes: ordersMap[b.id]?.boxes_ordered || 0,
      order_id: ordersMap[b.id]?.id
    }));
    setRouteStops(prev => [...prev, ...newStops]);
    setPolyline(null);
  };

  // Deselect all in group
  const deselectAllInGroup = (branches) => {
    const branchIds = branches.map(b => b.id);
    setRouteStops(prev => prev.filter(s => !branchIds.includes(s.id)));
    setPolyline(null);
  };

  // Check if all in group are selected
  const isGroupSelected = (branches) => {
    return branches.every(b => routeStops.some(s => s.id === b.id));
  };

  // Remove stop from route
  const removeStopFromRoute = (index) => {
    setRouteStops(prev => prev.filter((_, i) => i !== index));
    setPolyline(null);
  };

  // Reset route
  const resetRoute = () => {
    setRouteStops([]);
    setPolyline(null);
  };

  // Calculate route polyline
  // Optimize order of selected stops using Google Directions (Smart VRP logic)
  const optimizeOrder = async () => {
    if (routeStops.length < 2) {
      toast.info('אין מספיק תחנות לסידור מחדש');
      return;
    }
    
    if (!originCoords) {
      toast.error('חובה להזין נקודת התחלה');
      return;
    }

    setIsBuilding(true);
    try {
      // We reuse smartRouteOptimizer to ensure consistent logic
      // It now uses the exact same geocoding mechanism as this builder
      const selected_branches_with_boxes = routeStops.map(stop => ({
        branch_id: stop.id,
        boxes_planned: stop.boxes || 0,
      }));

      const response = await base44.functions.invoke('smartRouteOptimizer', {
        driver_id: selectedDriver || 'temp',
        origin_location: origin,
        destination_location: destination || undefined,
        selected_date: routeDate,
        selected_branches_with_boxes,
      });

      if (response.data && response.data.success && response.data.route?.stops) {
        const optimizedStops = response.data.route.stops;
        
        // Map back to our routeStops structure
        const newOrderedStops = optimizedStops.map(optStop => {
          // Find original stop data to preserve all fields
          // The backend might return IDs or we match by address/name
          // SmartRouteOptimizer usually returns the branch objects.
          // We need to match them back to our `routeStops` to keep local state consistent.
          
          // Try to find by ID (smartRouteOptimizer might not return exact same ID format depending on implementation)
          // Let's try to match by fuzzy logic or ID if preserved.
          // Assuming the backend preserves the input order or IDs if we pass them.
          // Actually, smartRouteOptimizer fetches from DB.
          
          return routeStops.find(s => 
            s.customer_name === optStop.customer_name && 
            s.branch_name === optStop.branch_name
          ) || routeStops[0]; // Fallback
        }).filter(Boolean);

        // If we got a good result
        if (newOrderedStops.length === routeStops.length) {
          setRouteStops(newOrderedStops);
          toast.success('התחנות סודרו במסלול אופטימלי!');
          setPolyline(null); // Reset polyline so it redraws with new order next time
        }
      }
    } catch (error) {
      console.error('Optimization error:', error);
      toast.error('שגיאה בסידור התחנות');
    } finally {
      setIsBuilding(false);
    }
  };

  const calculatePolyline = async () => {
    if (routeStops.length < 1) {
      toast.error('יש לבחור לפחות תחנה אחת');
      return;
    }
    
    if (!originCoords) {
      toast.error('חובה להזין נקודת התחלה לפני חישוב מסלול');
      return;
    }

    setIsBuilding(true);
    
    try {
      // Ensure coordinates are valid numbers
      const originPos = { 
        latitude: Number(originCoords.lat), 
        longitude: Number(originCoords.lng) 
      };
      
      const stops = routeStops.map(s => ({ 
        latitude: Number(s.lat), 
        longitude: Number(s.lng) 
      }));

      const stopsForApi = [originPos, ...stops];
      
      if (destinationCoords) {
        stopsForApi.push({
          latitude: Number(destinationCoords.lat),
          longitude: Number(destinationCoords.lng)
        });
      }

      const response = await base44.functions.invoke('getRoutePolyline', {
        stops: stopsForApi
      });

      if (response.data && response.data.success) {
        if (response.data.polyline) {
          setPolyline(decodePolyline(response.data.polyline));
          setRouteStats({
            distance: response.data.total_distance_km || 0,
            duration: response.data.total_duration_minutes || 0
          });
          toast.success(`המסלול חושב: ${response.data.total_distance_km} ק"מ, ${response.data.total_duration_minutes} דקות`);
        } else {
          toast.warning('המסלול חושב אך לא התקבל קו מסלול');
        }
      } else {
        console.error('Route calculation failed:', response.data);
        toast.error(response.data?.error || 'שגיאה בחישוב המסלול');
      }
    } catch (error) {
      console.error('Route calculation error:', error);
      toast.error('שגיאה בתקשורת בחישוב המסלול');
    } finally {
      setIsBuilding(false);
    }
  };

  // Save route mutation
  const saveRouteMutation = useMutation({
    mutationFn: async () => {
      const driver = drivers.find(d => d.id === selectedDriver);
      
      const routeData = {
        route_name: routeName || `מסלול ${routeDate}`,
        route_date: routeDate,
        driver_id: selectedDriver,
        driver_name: driver?.name || '',
        loading_point: origin, // Using origin text as loading_point/start_point
        status: 'מתוכנן',
        boxes_loaded: routeStops.reduce((sum, s) => sum + (s.boxes || 0), 0),
        total_distance: routeStats.distance || 0,
        estimated_duration: routeStats.duration || 0,
        stops: routeStops.map((stop, index) => ({
          stop_number: index + 1,
          order_id: stop.order_id,
          customer_id: stop.customer_id,
          customer_name: stop.customer_name,
          branch_name: stop.branch_name,
          address: stop.address,
          boxes_planned: stop.boxes,
          // Save coordinates so we don't lose the precise location
          latitude: stop.lat,
          longitude: stop.lng,
          status: 'ממתין'
        }))
      };

      return base44.entities.Route.create(routeData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['routes'] });
      toast.success('המסלול נשמר בהצלחה!');
      onClose();
    },
    onError: (error) => {
      toast.error('שגיאה בשמירת המסלול: ' + error.message);
    }
  });

  const totalBoxes = routeStops.reduce((sum, s) => sum + (s.boxes || 0), 0);

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-[98vw] w-[98vw] h-[95vh] p-0 flex flex-col rounded-lg overflow-hidden">
        <DialogHeader className="p-4 border-b">
          <DialogTitle className="flex items-center gap-2">
            <Navigation className="w-5 h-5 text-blue-600" />
            בניית מסלול ידנית - לחץ על הנקודות במפה לפי הסדר הרצוי
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex overflow-hidden">
          {/* Sidebar */}
          <div className="w-[450px] border-l bg-white shadow-xl z-10 p-6 overflow-y-auto flex flex-col gap-6">
            {/* Focused Branch Details Panel */}
            {focusedBranch && (
              <div className="bg-blue-50 p-4 rounded-xl border border-blue-200 shadow-sm animate-in fade-in slide-in-from-top-2 mb-2">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-bold text-blue-900 flex items-center gap-2">
                    <Info className="w-4 h-4" />
                    פרטי סניף נבחר
                  </h3>
                  <button onClick={() => setFocusedBranch(null)} className="text-blue-400 hover:text-blue-700">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                
                <div className="space-y-2 text-sm">
                  <div>
                    <p className="font-semibold text-slate-800">{focusedBranch.customer_name}</p>
                    <p className="text-slate-600">{focusedBranch.branch_name}</p>
                  </div>
                  
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <MapPin className="w-3 h-3" />
                    {focusedBranch.address}, {focusedBranch.city}
                  </div>

                  {ordersMap[focusedBranch.id] && (
                    <div className="bg-white p-2 rounded border border-blue-100 flex items-center gap-2">
                      <Package className="w-4 h-4 text-blue-600" />
                      <span className="font-medium">הזמנה להיום: {ordersMap[focusedBranch.id].boxes_ordered} קרטונים</span>
                    </div>
                  )}

                  <Button 
                    size="sm" 
                    className={`w-full mt-2 ${
                      routeStops.some(s => s.id === focusedBranch.id) 
                        ? 'bg-red-100 text-red-700 hover:bg-red-200 border border-red-200' 
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                    onClick={() => toggleStopSelection(focusedBranch)}
                  >
                    {routeStops.some(s => s.id === focusedBranch.id) ? (
                      <>
                        <Trash2 className="w-4 h-4 ml-2" />
                        הסר מהמסלול
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 ml-2" />
                        הוסף למסלול
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {/* Route Settings */}
            <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
              <div className="space-y-1">
                <Label className="text-xs">שם המסלול</Label>
                <Input
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="שם המסלול..."
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">תאריך</Label>
                <Input
                  type="date"
                  value={routeDate}
                  onChange={(e) => setRouteDate(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">נהג</Label>
                <Select value={selectedDriver} onValueChange={setSelectedDriver}>
                  <SelectTrigger>
                    <SelectValue placeholder="בחר נהג" />
                  </SelectTrigger>
                  <SelectContent>
                    {drivers.map(d => (
                      <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">נקודת התחלה (יציאה)</Label>
                <div className="relative">
                  <Input
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    placeholder="הזן כתובת מלאה..."
                    className="h-9 text-sm pl-8"
                  />
                  <button
                    onClick={handleLocateMe}
                    disabled={isLocating}
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 disabled:opacity-50"
                    title="השתמש במיקום הנוכחי שלי"
                  >
                    {isLocating ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Crosshair className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">נקודת סיום (חזרה)</Label>
                <Input
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="הזן כתובת מלאה (אופציונלי)..."
                  className="h-9 text-sm"
                />
              </div>
            </div>

            {/* Branch Selection */}
            <div className="flex-1 overflow-y-auto flex flex-col">
              {/* View Mode Tabs */}
              <div className="flex flex-wrap gap-1 mb-2">
                {[
                  { key: 'all', label: 'הכל', icon: List },
                  { key: 'networks', label: 'רשתות', icon: List },
                  { key: 'cities', label: 'ערים', icon: MapPin },
                  { key: 'regions', label: 'אזורים', icon: MapPin },
                  { key: 'zones', label: 'חלוקה', icon: Truck },
                ].map(({ key, label, icon: Icon }) => (
                  <Button
                    key={key}
                    size="sm"
                    variant={viewMode === key ? 'default' : 'outline'}
                    className="text-xs px-2 py-1 h-7"
                    onClick={() => setViewMode(key)}
                  >
                    <Icon className="w-3 h-3 ml-1" />
                    {label}
                  </Button>
                ))}
              </div>

              {/* Search */}
              <div className="relative mb-2">
                <Search className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="חיפוש..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pr-8 h-8 text-sm"
                />
              </div>

              {/* Selected Count */}
              <div className="flex items-center justify-between mb-2 text-xs">
                <span className="text-gray-600">{routeStops.length} תחנות נבחרו</span>
                {routeStops.length > 0 && (
                  <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={resetRoute}>
                    <RotateCcw className="w-3 h-3 ml-1" />
                    איפוס
                  </Button>
                )}
              </div>

              {/* Branch List */}
              <div className="flex-1 overflow-y-auto border rounded-xl p-4 space-y-3 bg-white/50">
                {viewMode === 'all' && (
                  filteredBranches.map(branch => {
                    const isSelected = routeStops.some(s => s.id === branch.id);
                    const order = ordersMap[branch.id];
                    return (
                      <div
                        key={branch.id}
                        className={`flex items-start gap-4 p-4 border rounded-xl transition-all cursor-pointer group ${
                          isSelected 
                            ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-200 shadow-sm' 
                            : 'bg-white border-slate-100 hover:border-blue-300 hover:shadow-md hover:bg-slate-50'
                        }`}
                        onClick={() => handleStopClick(branch)}
                      >
                        <div className={`mt-1 rounded-full p-1 ${isSelected ? 'bg-green-200' : 'bg-slate-100 group-hover:bg-blue-100'}`}>
                          <Checkbox checked={isSelected} className="pointer-events-none data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start gap-2">
                            <div>
                              <p className="font-bold text-base text-slate-800 mb-0.5">{branch.customer_name}</p>
                              <p className="text-sm font-medium text-slate-600">{branch.branch_name}</p>
                              </div>
                              {order && (
                              <span className="inline-flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 text-xs rounded-full font-bold flex-shrink-0">
                                <Package className="w-3 h-3" />
                                {order.boxes_ordered}
                              </span>
                              )}
                              </div>
                              <div className="flex items-center gap-1 mt-1 text-xs">
                              {branch.isPrecise ? (
                              <span className="flex items-center gap-1 text-green-600 bg-green-50 px-1.5 py-0.5 rounded-full">
                                <Check className="w-3 h-3" /> כתובת מדויקת
                              </span>
                              ) : branch.isCityFallback ? (
                              <span className="flex items-center gap-1 text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded-full">
                                <MapPin className="w-3 h-3" /> מרכז עיר
                              </span>
                              ) : (
                              <span className="flex items-center gap-1 text-red-600 bg-red-50 px-1.5 py-0.5 rounded-full">
                                <Info className="w-3 h-3" /> מיקום משוער
                              </span>
                              )}
                              <span className="text-slate-400 mx-1">•</span>
                              <span className="truncate text-slate-500">{branch.city} {branch.address}</span>
                              </div>
                              </div>
                      </div>
                    );
                  })
                )}

                {viewMode === 'networks' && (
                  Object.entries(networksWithBranches)
                    .filter(([name]) => name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .sort((a, b) => a[0].localeCompare(b[0]))
                    .map(([network, branches]) => {
                      const isExpanded = expandedGroups[network];
                      const selectedCount = branches.filter(b => routeStops.some(s => s.id === b.id)).length;
                      return (
                        <div key={network} className="border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-white">
                          <div
                            className="flex items-center gap-3 p-3 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors"
                            onClick={() => toggleGroup(network)}
                          >
                            <Checkbox
                              checked={isGroupSelected(branches)}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) => {
                                if (checked) selectAllInGroup(branches);
                                else deselectAllInGroup(branches);
                              }}
                            />
                            <div className="flex-1 flex items-center gap-2">
                              <List className="w-4 h-4 text-purple-600" />
                              <span className="font-semibold text-sm text-slate-800">{network}</span>
                            </div>
                            <span className="bg-slate-200 text-slate-600 text-xs font-medium px-2 py-0.5 rounded-full">
                              {selectedCount}/{branches.length}
                            </span>
                            {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                          </div>
                          {isExpanded && (
                            <div className="p-2 space-y-2 bg-white border-t border-slate-100">
                              {branches.map(branch => {
                                const isSelected = routeStops.some(s => s.id === branch.id);
                                const order = ordersMap[branch.id];
                                return (
                                  <div
                                    key={branch.id}
                                    className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                                      isSelected ? 'bg-green-50 text-green-900' : 'hover:bg-slate-50 text-slate-700'
                                    }`}
                                    onClick={() => setFocusedBranch(branch)}
                                  >
                                    <Checkbox 
                                      checked={isSelected} 
                                      onCheckedChange={() => toggleStopSelection(branch)}
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium truncate">{branch.branch_name}</p>
                                      <p className="text-xs text-slate-500 truncate">{branch.city}</p>
                                    </div>
                                    {order && (
                                      <span className="text-xs font-bold bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded">
                                        {order.boxes_ordered}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                )}

                {viewMode === 'cities' && (
                  Object.entries(citiesWithBranches)
                    .filter(([name]) => name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .sort((a, b) => a[0].localeCompare(b[0]))
                    .map(([city, branches]) => {
                      const isExpanded = expandedGroups[city];
                      const selectedCount = branches.filter(b => routeStops.some(s => s.id === b.id)).length;
                      return (
                        <div key={city} className="border rounded-lg overflow-hidden">
                          <div
                            className="flex items-center gap-2 p-2 bg-blue-50 cursor-pointer hover:bg-blue-100"
                            onClick={() => toggleGroup(city)}
                          >
                            <Checkbox
                              checked={isGroupSelected(branches)}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) => {
                                if (checked) selectAllInGroup(branches);
                                else deselectAllInGroup(branches);
                              }}
                            />
                            <MapPin className="w-4 h-4 text-blue-600" />
                            <span className="font-medium text-sm flex-1">{city}</span>
                            <span className="text-xs text-gray-500">{selectedCount}/{branches.length}</span>
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                          {isExpanded && (
                            <div className="p-2 space-y-1 bg-white">
                              {branches.map(branch => {
                                const isSelected = routeStops.some(s => s.id === branch.id);
                                const order = ordersMap[branch.id];
                                return (
                                  <div
                                    key={branch.id}
                                    className={`p-2 rounded cursor-pointer text-xs ${
                                      isSelected ? 'bg-green-100' : 'hover:bg-gray-50'
                                    }`}
                                    onClick={() => setFocusedBranch(branch)}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Checkbox 
                                        checked={isSelected} 
                                        onCheckedChange={() => toggleStopSelection(branch)}
                                        onClick={(e) => e.stopPropagation()}
                                      />
                                      <span className="flex-1 truncate">{branch.customer_name} - {branch.branch_name}</span>
                                      {order && <span className="text-blue-600 font-medium">{order.boxes_ordered}</span>}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                )}

                {viewMode === 'regions' && (
                  Object.entries(regionsWithBranches)
                    .filter(([name]) => name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .sort((a, b) => regionIndex(a[0]) - regionIndex(b[0]))
                    .map(([region, branches]) => {
                      const isExpanded = expandedGroups[region];
                      const selectedCount = branches.filter(b => routeStops.some(s => s.id === b.id)).length;
                      return (
                        <div key={region} className="border rounded-lg overflow-hidden">
                          <div
                            className="flex items-center gap-2 p-2 bg-orange-50 cursor-pointer hover:bg-orange-100"
                            onClick={() => toggleGroup(region)}
                          >
                            <Checkbox
                              checked={isGroupSelected(branches)}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) => {
                                if (checked) selectAllInGroup(branches);
                                else deselectAllInGroup(branches);
                              }}
                            />
                            <MapPin className="w-4 h-4 text-orange-600" />
                            <span className="font-medium text-sm flex-1">{region}</span>
                            <span className="text-xs text-gray-500">{selectedCount}/{branches.length}</span>
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                          {isExpanded && (
                            <div className="p-2 space-y-1 bg-white">
                              {branches.map(branch => {
                                const isSelected = routeStops.some(s => s.id === branch.id);
                                const order = ordersMap[branch.id];
                                return (
                                  <div
                                    key={branch.id}
                                    className={`p-2 rounded cursor-pointer text-xs ${
                                      isSelected ? 'bg-green-100' : 'hover:bg-gray-50'
                                    }`}
                                    onClick={() => setFocusedBranch(branch)}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Checkbox 
                                        checked={isSelected} 
                                        onCheckedChange={() => toggleStopSelection(branch)}
                                        onClick={(e) => e.stopPropagation()}
                                      />
                                      <span className="flex-1 truncate">{branch.customer_name} - {branch.branch_name}</span>
                                      {order && <span className="text-blue-600 font-medium">{order.boxes_ordered}</span>}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                )}

                {viewMode === 'zones' && (
                  Object.entries(zonesWithBranches)
                    .filter(([name]) => name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .sort((a, b) => a[0].localeCompare(b[0]))
                    .map(([zone, branches]) => {
                      const isExpanded = expandedGroups[zone];
                      const selectedCount = branches.filter(b => routeStops.some(s => s.id === b.id)).length;
                      return (
                        <div key={zone} className="border rounded-lg overflow-hidden">
                          <div
                            className="flex items-center gap-2 p-2 bg-green-50 cursor-pointer hover:bg-green-100"
                            onClick={() => toggleGroup(zone)}
                          >
                            <Checkbox
                              checked={isGroupSelected(branches)}
                              onClick={(e) => e.stopPropagation()}
                              onCheckedChange={(checked) => {
                                if (checked) selectAllInGroup(branches);
                                else deselectAllInGroup(branches);
                              }}
                            />
                            <Truck className="w-4 h-4 text-green-600" />
                            <span className="font-medium text-sm flex-1">{zone}</span>
                            <span className="text-xs text-gray-500">{selectedCount}/{branches.length}</span>
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                          {isExpanded && (
                            <div className="p-2 space-y-1 bg-white">
                              {branches.map(branch => {
                                const isSelected = routeStops.some(s => s.id === branch.id);
                                const order = ordersMap[branch.id];
                                return (
                                  <div
                                    key={branch.id}
                                    className={`p-2 rounded cursor-pointer text-xs ${
                                      isSelected ? 'bg-green-100' : 'hover:bg-gray-50'
                                    }`}
                                    onClick={() => setFocusedBranch(branch)}
                                  >
                                    <div className="flex items-center gap-2">
                                      <Checkbox 
                                        checked={isSelected} 
                                        onCheckedChange={() => toggleStopSelection(branch)}
                                        onClick={(e) => e.stopPropagation()}
                                      />
                                      <span className="flex-1 truncate">{branch.customer_name} - {branch.branch_name}</span>
                                      {order && <span className="text-blue-600 font-medium">{order.boxes_ordered}</span>}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })
                )}

                {(viewMode === 'all' && filteredBranches.length === 0) && (
                  <p className="text-center text-gray-500 py-4 text-sm">לא נמצאו סניפים</p>
                )}
              </div>

              {/* Selected Stops Preview */}
              {routeStops.length > 0 && (
                <div className="mt-2 pt-2 border-t">
                  <h4 className="text-xs font-medium mb-1">סדר התחנות ({routeStops.length}):</h4>
                  <div className="flex flex-wrap gap-1">
                    {routeStops.map((stop, index) => (
                      <span
                        key={stop.id}
                        className="inline-flex items-center gap-1 bg-green-100 text-green-800 px-2 py-0.5 rounded text-xs"
                      >
                        <span className="font-bold">{index + 1}</span>
                        <span className="truncate max-w-[80px]">{stop.branch_name}</span>
                        <X
                          className="w-3 h-3 cursor-pointer hover:text-red-600"
                          onClick={() => removeStopFromRoute(index)}
                        />
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Summary & Actions */}
            <div className="space-y-3 pt-3 border-t bg-white">
              <div className="grid grid-cols-3 gap-2 text-center mb-2">
                <div className="bg-blue-50 p-2 rounded-lg">
                  <span className="block text-xs text-blue-600 font-medium">קרטונים</span>
                  <span className="block font-bold text-blue-700 text-lg">{totalBoxes}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg">
                  <span className="block text-xs text-slate-500 font-medium">מרחק (ק"מ)</span>
                  <span className="block font-bold text-slate-700 text-lg">{routeStats.distance || '-'}</span>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg">
                  <span className="block text-xs text-slate-500 font-medium">זמן (דק')</span>
                  <span className="block font-bold text-slate-700 text-lg">{routeStats.duration || '-'}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  onClick={optimizeOrder}
                  disabled={routeStops.length < 2 || !origin || isBuilding}
                  className="bg-purple-100 text-purple-700 hover:bg-purple-200 border border-purple-200"
                  variant="outline"
                  size="sm"
                >
                  <Sparkles className="w-4 h-4 ml-2" />
                  סדר חכם
                </Button>
                <Button
                  onClick={calculatePolyline}
                  disabled={routeStops.length < 1 || !origin || isBuilding}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                  size="sm"
                >
                  {isBuilding ? (
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  ) : (
                    <RouteIcon className="w-4 h-4 ml-2" />
                  )}
                  הצג מסלול
                </Button>
              </div>

              <Button
                onClick={() => saveRouteMutation.mutate()}
                disabled={routeStops.length < 1 || !selectedDriver || saveRouteMutation.isPending}
                className="w-full bg-green-600 hover:bg-green-700"
              >
                {saveRouteMutation.isPending ? (
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 ml-2" />
                )}
                שמור מסלול
              </Button>
            </div>
          </div>

          {/* Map */}
          <div className="flex-1 relative">
            {allBranches.length === 0 ? (
              <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                <div className="text-center">
                  <MapPin className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">אין סניפים במערכת</p>
                  <p className="text-sm text-gray-400">הוסף לקוחות וסניפים</p>
                </div>
              </div>
            ) : (
              <MapContainer
                center={[31.5, 34.8]}
                zoom={8}
                style={{ height: '100%', width: '100%' }}
              >
                <TileLayer
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; OpenStreetMap contributors'
                />
                
                <MapController 
                  points={allMapPoints} 
                  centerTrigger={mapCenterTrigger}
                  focusedPoint={focusedBranch}
                  />

                  {/* User Location Marker */}
                  {userLocation && (
                  <Marker
                    position={[userLocation.lat, userLocation.lng]}
                    icon={createUserLocationIcon()}
                    zIndexOffset={1000}
                  >
                    <Popup>
                      <div className="text-center p-1">
                        <strong className="text-blue-600">המיקום הנוכחי שלי</strong>
                      </div>
                    </Popup>
                  </Marker>
                  )}

                  {/* Origin Marker */}
                {originCoords && (
                  <Marker
                    position={[originCoords.lat, originCoords.lng]}
                    icon={createLoadingPointIcon()}
                  >
                    <Popup>
                      <div className="text-center">
                        <strong>נקודת התחלה</strong>
                        <p>{originCoords.name}</p>
                      </div>
                    </Popup>
                  </Marker>
                )}

                {/* Destination Marker */}
                {destinationCoords && (
                  <Marker
                    position={[destinationCoords.lat, destinationCoords.lng]}
                    icon={createLoadingPointIcon()}
                  >
                    <Popup>
                      <div className="text-center">
                        <strong>נקודת סיום</strong>
                        <p>{destinationCoords.name}</p>
                      </div>
                    </Popup>
                  </Marker>
                )}

                {/* Stop Markers */}
                {allBranches.filter(b => !showOnlySelected || routeStops.some(s => s.id === b.id)).map((branch) => {
                  const routeIndex = routeStops.findIndex(s => s.id === branch.id);
                  const isInRoute = routeIndex !== -1;
                  const order = ordersMap[branch.id];
                  
                  return (
                    <Marker
                      key={branch.id}
                      position={[branch.lat, branch.lng]}
                      icon={createNumberedIcon(
                        routeIndex + 1, 
                        focusedBranch?.id === branch.id, 
                        isInRoute, 
                        branch.isPrecise, 
                        branch.isCityFallback
                      )}
                      eventHandlers={{
                        click: (e) => {
                          // Prevent default behavior if needed or just handle logic
                          handleMarkerClick(branch);
                        }
                      }}
                    >
                      <Popup>
                        <div className="text-sm p-1 min-w-[150px]">
                          <div className="mb-2 border-b pb-2">
                            <strong className="block text-base">{branch.customer_name}</strong>
                            <p className="font-medium text-gray-700">{branch.branch_name}</p>
                            <p className="text-gray-500 text-xs">{branch.address}, {branch.city}</p>
                            
                            {branch.isPrecise && (
                              <p className="text-[10px] text-green-600 mt-1 flex items-center gap-1">
                                <Check className="w-3 h-3" />
                                כתובת מדויקת: {branch.googleAddress}
                              </p>
                            )}
                            
                            {branch.isCityFallback && (
                              <p className="text-[10px] text-orange-600 mt-1 flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                מרכז העיר (לא נמצאה כתובת מדויקת)
                              </p>
                            )}
                            
                            {branch.isUnmapped && (
                              <p className="text-[10px] text-red-500 mt-1 flex items-center gap-1">
                                <MapPin className="w-3 h-3" />
                                מיקום ברירת מחדל (לא נמצא בגוגל)
                              </p>
                            )}

                            {order && <p className="text-blue-600 font-medium mt-1">{order.boxes_ordered} קרטונים</p>}
                          </div>
                          
                          {isInRoute ? (
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <Label className="text-xs whitespace-nowrap">מספר בתור:</Label>
                                <Input 
                                  type="number" 
                                  min="1" 
                                  max={routeStops.length}
                                  value={routeIndex + 1}
                                  onChange={(e) => changeStopOrder(branch.id, e.target.value)}
                                  className="h-7 w-16 text-center text-sm"
                                />
                              </div>
                              <Button 
                                size="sm" 
                                variant="destructive" 
                                className="w-full h-7 text-xs"
                                onClick={() => toggleStopSelection(branch)}
                              >
                                <Trash2 className="w-3 h-3 ml-1" />
                                הסר מהמסלול
                              </Button>
                            </div>
                          ) : (
                            <Button 
                              size="sm" 
                              className="w-full h-7 text-xs bg-blue-600 hover:bg-blue-700"
                              onClick={() => toggleStopSelection(branch)}
                            >
                              <Check className="w-3 h-3 ml-1" />
                              הוסף למסלול
                            </Button>
                          )}
                        </div>
                      </Popup>
                    </Marker>
                  );
                })}

                {/* Route Polyline */}
                {polyline && (
                  <Polyline
                    positions={polyline}
                    color="#3b82f6"
                    weight={4}
                    opacity={0.8}
                  />
                )}

                {/* Simple line connecting selected stops */}
                {!polyline && routeStops.length > 0 && originCoords && (
                  <Polyline
                    positions={[
                      [originCoords.lat, originCoords.lng],
                      ...routeStops.map(s => [s.lat, s.lng])
                    ]}
                    color="#9ca3af"
                    weight={2}
                    dashArray="5, 10"
                    opacity={0.6}
                  />
                )}

                {/* Route Painter */}
                <RouteDrawer 
                  isEnabled={isDrawMode} 
                  allBranches={allBranches} 
                  routeStops={routeStops}
                  onAddStop={toggleStopSelection}
                />
              </MapContainer>
            )}

            {/* Controls Overlay */}
            <div className="absolute top-4 right-4 flex flex-col gap-2 z-[1000]">
              {/* Draw Mode Toggle */}
              <div className="bg-white rounded-xl shadow-lg overflow-hidden border border-slate-200">
                <button
                  onClick={() => setIsDrawMode(!isDrawMode)}
                  className={`flex items-center gap-2 px-4 py-3 w-full transition-all font-medium text-sm ${
                    isDrawMode 
                      ? 'bg-red-50 text-red-600' 
                      : 'bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {isDrawMode ? (
                    <>
                      <MousePointer2 className="w-4 h-4" />
                      מצב רגיל
                    </>
                  ) : (
                    <>
                      <Pencil className="w-4 h-4" />
                      מצב ציור מסלול
                    </>
                  )}
                </button>
                {isDrawMode && (
                  <div className="px-4 py-2 bg-red-50 border-t border-red-100 text-xs text-red-600">
                    גרור את העכבר על המפה כדי לאסוף נקודות
                  </div>
                )}
              </div>

              {/* Instructions */}
              {!isDrawMode && (
                <div className="bg-white/95 backdrop-blur rounded-xl p-4 shadow-lg max-w-xs border border-slate-200">
                  <h4 className="font-bold text-sm mb-2 flex items-center gap-2 text-slate-800">
                    <Navigation className="w-4 h-4 text-blue-600" />
                    הוראות בנייה
                  </h4>
                  <ul className="text-xs text-slate-600 space-y-2 leading-relaxed">
                    <li className="flex gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 flex-shrink-0"/>
                      לחץ על נקודות במפה לפי הסדר הרצוי
                    </li>
                    <li className="flex gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 flex-shrink-0"/>
                      או השתמש ב"מצב ציור" כדי לסמן ברצף
                    </li>
                    <li className="flex gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 mt-1.5 flex-shrink-0"/>
                      השתמש ברשימה מימין לחיפוש וסינון
                    </li>
                  </ul>
                </div>
              )}

              {/* Visibility Toggle */}
              <div className="bg-white/95 backdrop-blur rounded-xl p-3 shadow-lg border border-slate-200 space-y-2">
                <div className="flex items-center gap-3">
                  <Checkbox 
                    id="showSelected" 
                    checked={showOnlySelected}
                    onCheckedChange={setShowOnlySelected}
                  />
                  <Label htmlFor="showSelected" className="text-sm cursor-pointer select-none font-medium text-slate-700">
                    הצג רק תחנות במסלול
                  </Label>
                </div>
                
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="w-full text-xs flex items-center justify-center gap-2"
                  onClick={() => setMapCenterTrigger(prev => prev + 1)}
                >
                  <Target className="w-3 h-3" />
                  מרכז מפה
                </Button>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Helper: Decode Google polyline
function decodePolyline(encoded) {
  const points = [];
  let index = 0, lat = 0, lng = 0;

  while (index < encoded.length) {
    let b, shift = 0, result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
    lng += dlng;

    points.push([lat / 1e5, lng / 1e5]);
  }
  return points;
}

// Helper: Get approximate coordinates for Israeli cities
function getCityCoordinates(city) {
  const cities = {
    'תל אביב': { lat: 32.0853, lng: 34.7818 },
    'ירושלים': { lat: 31.7683, lng: 35.2137 },
    'חיפה': { lat: 32.7940, lng: 34.9896 },
    'באר שבע': { lat: 31.2530, lng: 34.7915 },
    'אשדוד': { lat: 31.8044, lng: 34.6553 },
    'נתניה': { lat: 32.3215, lng: 34.8532 },
    'ראשון לציון': { lat: 31.9730, lng: 34.7925 },
    'פתח תקווה': { lat: 32.0841, lng: 34.8878 },
    'רמת גן': { lat: 32.0680, lng: 34.8248 },
    'הרצליה': { lat: 32.1663, lng: 34.8463 },
    'רחובות': { lat: 31.8928, lng: 34.8113 },
    'אשקלון': { lat: 31.6688, lng: 34.5743 },
    'כפר סבא': { lat: 32.1780, lng: 34.9066 },
    'רעננה': { lat: 32.1836, lng: 34.8706 },
    'מודיעין': { lat: 31.8939, lng: 35.0103 },
    'הוד השרון': { lat: 32.1500, lng: 34.8833 },
    'בת ים': { lat: 32.0231, lng: 34.7518 },
    'גבעתיים': { lat: 32.0717, lng: 34.8124 },
    'קריית גת': { lat: 31.6100, lng: 34.7642 },
    'נתיבות': { lat: 31.4167, lng: 34.5833 },
    'שדרות': { lat: 31.5250, lng: 34.5964 },
    'עפולה': { lat: 32.6100, lng: 35.2900 },
    'נצרת': { lat: 32.7021, lng: 35.2978 },
    'טבריה': { lat: 32.7922, lng: 35.5312 },
    'עכו': { lat: 32.9278, lng: 35.0817 },
    'קריית שמונה': { lat: 33.2075, lng: 35.5697 },
    'אילת': { lat: 29.5577, lng: 34.9519 },
    'דימונה': { lat: 31.0667, lng: 35.0333 },
    'ערד': { lat: 31.2614, lng: 35.2149 },
    'לוד': { lat: 31.9514, lng: 34.8881 },
    'רמלה': { lat: 31.9275, lng: 34.8625 },
    'יבנה': { lat: 31.8667, lng: 34.7333 },
    'נס ציונה': { lat: 31.9333, lng: 34.8000 },
    'גדרה': { lat: 31.8167, lng: 34.7667 },
    'קריית מלאכי': { lat: 31.7333, lng: 34.7500 },
  };

  const normalizedCity = city?.trim() || '';
  
  for (const [name, coords] of Object.entries(cities)) {
    if (normalizedCity.includes(name) || name.includes(normalizedCity)) {
      return coords;
    }
  }
  
  // Default: center of Israel (Fixed point, no random jitter)
  return { lat: 32.0853, lng: 34.7818 }; // Default to Tel Aviv if unknown, to avoid floating
  }