import { createClientFromRequest } from "npm:@base44/sdk@0.8.4";

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { query, types } = await req.json();

    if (!query || query.length < 2) {
      return Response.json({ suggestions: [] });
    }

    const apiKey = Deno.env.get("GOOGLE_DIRECTIONS_API_KEY");
    if (!apiKey) {
      return Response.json(
        { error: "Missing GOOGLE_DIRECTIONS_API_KEY" },
        { status: 500 }
      );
    }

    // Google Places Autocomplete API
    // types can be 'address' or '(cities)' for city-only search
    const searchTypes = types || 'address';
    const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
      query
    )}&types=${searchTypes}&components=country:il&language=he&key=${apiKey}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.status !== "OK" && data.status !== "ZERO_RESULTS") {
      return Response.json(
        { error: "Google Places API error", details: data.error_message || data.status },
        { status: 400 }
      );
    }

    const suggestions = (data.predictions || []).map((prediction) => ({
      place_id: prediction.place_id,
      description: prediction.description,
      main_text: prediction.structured_formatting?.main_text || prediction.description,
      secondary_text: prediction.structured_formatting?.secondary_text || "",
    }));

    return Response.json({ suggestions });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});