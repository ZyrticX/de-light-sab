import { createClientFromRequest } from 'npm:@base44/sdk@0.8.4';

// פונקציה עוזרת לפרש קואורדינטות אם מוזן "31.1, 34.8"
function parseLatLng(input) {
  if (!input) return null;
  const parts = input.split(',').map(x => x.trim());
  if (parts.length !== 2) return null;
  const lat = Number(parts[0]);
  const lng = Number(parts[1]);
  if (isNaN(lat) || isNaN(lng)) return null;
  return { lat, lng };
}

// גיאוקודינג: כתובת → קואורדינטות
async function geocodeAddress(address, apiKey) {
  const url =
    "https://maps.googleapis.com/maps/api/geocode/json?address=" +
    encodeURIComponent(address) +
    "&key=" + apiKey;

  const res = await fetch(url);
  const data = await res.json();

  if (data.status !== "OK" || !data.results || !data.results.length) {
    throw new Error("Geocoding failed for: " + address + " (" + data.status + ")");
  }

  const r = data.results[0];
  const loc = r.geometry.location;

  // לחלץ עיר מהתוצאה
  let city = "";
  (r.address_components || []).forEach(c => {
    if (c.types && (c.types.includes("locality") || c.types.includes("postal_town"))) {
      city = c.long_name;
    }
  });

  return {
    lat: loc.lat,
    lng: loc.lng,
    formatted: r.formatted_address,
    city: city
  };
}

// מרחק ריבועי – מספיק טוב למיון
function distSq(a, b) {
  const dx = a.lat - b.lat;
  const dy = a.lng - b.lng;
  return dx * dx + dy * dy;
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const body = await req.json();
    const driver_id = body.driver_id;
    const origin_location = body.origin_location;
    const selected_date = body.selected_date;
    const selected_branches = body.selected_branches;

    const apiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
    if (!apiKey) {
      return Response.json({ error: "Missing GOOGLE_DIRECTIONS_API_KEY" }, { status: 500 });
    }

    // --- נהג ---
    const drvList = await base44.entities.Driver.filter({ id: driver_id });
    const driver = drvList[0];
    if (!driver) return Response.json({ error: "נהג לא נמצא" }, { status: 404 });

    if (!selected_branches || !selected_branches.length) {
      return Response.json({ error: "לא נבחרו סניפים" }, { status: 400 });
    }

    // --- נקודת יציאה ---
    let originCoords = parseLatLng(origin_location);
    let originAddress = origin_location;

    if (!originCoords) {
      const srcText = origin_location || driver.loading_point || "תל אביב, ישראל";
      const geo = await geocodeAddress(srcText, apiKey);
      originCoords = { lat: geo.lat, lng: geo.lng };
      originAddress = geo.formatted;
    }

    // --- גיאוקודינג לסניפים ---
    const branches = [];
    for (const b of selected_branches) {
      const addr = (b.address || "") + ", " + (b.city || "") + ", ישראל";
      const geo = await geocodeAddress(addr, apiKey);

      branches.push({
        ...b,
        lat: geo.lat,
        lng: geo.lng,
        formatted_address: geo.formatted,
        geo_city: geo.city || b.city
      });
    }

    // --- קיבוץ לפי עיר ---
    const grouped = {};
    branches.forEach(b => {
      const key = (b.geo_city || "אחר").trim().toLowerCase();
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(b);
    });

    // --- חישוב מרכז עיר + מרחק מנקודת יציאה ---
    const cityList = [];
    for (const city in grouped) {
      const list = grouped[city];
      let sumLat = 0, sumLng = 0;
      list.forEach(b => { sumLat += b.lat; sumLng += b.lng; });
      const centroid = {
        lat: sumLat / list.length,
        lng: sumLng / list.length
      };
      const distanceFromOrigin = distSq(originCoords, centroid);

      cityList.push({
        city,
        centroid,
        distanceFromOrigin,
        branches: list
      });
    }

    // --- סידור ערים לפי מרחק מנקודת יציאה ---
    cityList.sort((a, b) => a.distanceFromOrigin - b.distanceFromOrigin);

    // --- סידור פנימי של סניפים בכל עיר ---
    const finalList = [];
    cityList.forEach(group => {
      group.branches.sort((a, b) => {
        const da = distSq(group.centroid, { lat: a.lat, lng: a.lng });
        const db = distSq(group.centroid, { lat: b.lat, lng: b.lng });
        return da - db;
      });
      finalList.push(...group.branches);
    });

    // --- בניית URL ל-Google Directions ---
    const originParam = originCoords.lat + "," + originCoords.lng;

    const last = finalList[finalList.length - 1];
    const destParam = last.lat + "," + last.lng;

    const waypoints = finalList.slice(0, -1)
      .map(b => encodeURIComponent(b.lat + "," + b.lng))
      .join("|");

    let wpParam = "";
    if (waypoints.length > 0) {
      wpParam = "&waypoints=" + waypoints;
    }

    const dirUrl =
      "https://maps.googleapis.com/maps/api/directions/json?origin=" +
      encodeURIComponent(originParam) +
      "&destination=" +
      encodeURIComponent(destParam) +
      wpParam +
      "&mode=driving&departure_time=now&traffic_model=best_guess&key=" +
      apiKey;

    const res2 = await fetch(dirUrl);
    const dirData = await res2.json();

    if (dirData.status !== "OK") {
      return Response.json({
        error: "Google Directions Error: " + dirData.status,
        details: dirData.error_message
      }, { status: 400 });
    }

    const route = dirData.routes[0];
    let totalDist = 0;
    let totalDuration = 0;

    const stops = route.legs.map((leg, i) => {
      const br = finalList[i];
      const km = leg.distance.value / 1000;
      const durSec =
        (leg.duration_in_traffic && leg.duration_in_traffic.value) ||
        leg.duration.value;

      totalDist += km;
      totalDuration += durSec / 60;

      return {
        stop_number: i + 1,
        customer_name: br.customer_name,
        branch_name: br.branch_name,
        address: leg.end_address,
        distance_km: Math.round(km * 10) / 10,
        duration_minutes: Math.round(durSec / 60)
      };
    });

    // --- שמירת מסלול ב-DB ---
    const saved = await base44.asServiceRole.entities.Route.create({
      route_name: "מסלול אופטימלי - " + driver.name,
      route_date: selected_date || new Date().toISOString().split("T")[0],
      driver_id,
      driver_name: driver.name,
      loading_point: originAddress,
      stops,
      total_distance: Math.round(totalDist * 10) / 10,
      estimated_duration: Math.round(totalDuration)
    });

    return Response.json({
      success: true,
      route: saved,
      summary: {
        total_distance_km: Math.round(totalDist * 10) / 10,
        total_duration_minutes: Math.round(totalDuration),
        stops_count: stops.length,
        optimized_order: stops.map(s => s.branch_name)
      }
    });

  } catch (err) {
    return Response.json({ error: String(err) }, { status: 500 });
  }
});
