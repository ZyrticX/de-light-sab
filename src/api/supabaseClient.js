import { createClient } from '@supabase/supabase-js';

// Lovable preview/build environments may not expose VITE_* vars reliably.
// Supabase anon keys are safe to ship in the client.
const supabaseUrl = "https://mtntxvnfzmvflwfstnxk.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im10bnR4dm5mem12Zmx3ZnN0bnhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU3MTMwODksImV4cCI6MjA4MTI4OTA4OX0.U31RyKvBXxreI7Np_fJDzny5Kt6K68tRc3wZoNQWz7U";

export const supabase = createClient(supabaseUrl, supabaseKey);

// Helper function to convert sorting format from BASE44 style to Supabase
// BASE44 uses '-field' for descending, Supabase uses { column, ascending: false }
const parseOrderBy = (orderBy) => {
  if (!orderBy) return null;
  const isDescending = orderBy.startsWith('-');
  const column = isDescending ? orderBy.slice(1) : orderBy;
  return { column, ascending: !isDescending };
};

// Create entity wrapper that mimics BASE44 SDK interface
const createEntityWrapper = (tableName) => ({
  // List all records, optionally sorted
  async list(orderBy, limit) {
    let query = supabase.from(tableName).select('*');
    
    const order = parseOrderBy(orderBy);
    if (order) {
      query = query.order(order.column, { ascending: order.ascending });
    }
    
    if (limit) {
      query = query.limit(limit);
    }
    
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  // Filter records by conditions
  async filter(conditions, orderBy) {
    let query = supabase.from(tableName).select('*');
    
    // Apply each condition
    Object.entries(conditions).forEach(([key, value]) => {
      query = query.eq(key, value);
    });
    
    const order = parseOrderBy(orderBy);
    if (order) {
      query = query.order(order.column, { ascending: order.ascending });
    }
    
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  // Get single record by ID
  async get(id) {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    return data;
  },

  // Create new record
  async create(data) {
    const { data: created, error } = await supabase
      .from(tableName)
      .insert(data)
      .select()
      .single();
    
    if (error) throw error;
    return created;
  },

  // Bulk create multiple records
  async bulkCreate(dataArray) {
    const { data: created, error } = await supabase
      .from(tableName)
      .insert(dataArray)
      .select();
    
    if (error) throw error;
    return created;
  },

  // Update existing record
  async update(id, data) {
    const { data: updated, error } = await supabase
      .from(tableName)
      .update(data)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    return updated;
  },

  // Delete record
  async delete(id) {
    const { error } = await supabase
      .from(tableName)
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  }
});

// Create the base44-compatible client object
export const base44 = {
  entities: {
    Customer: createEntityWrapper('customers'),
    Product: createEntityWrapper('products'),
    Driver: createEntityWrapper('drivers'),
    Order: createEntityWrapper('orders'),
    Route: createEntityWrapper('routes'),
    Purchase: createEntityWrapper('purchases'),
    Wastage: createEntityWrapper('wastage'),
    LoadingPoint: createEntityWrapper('loading_points'),
    PriceClosing: createEntityWrapper('price_closings'),
    DriverPayment: createEntityWrapper('driver_payments'),
    DriverWorkLog: createEntityWrapper('driver_work_logs'),
    RouteMapData: createEntityWrapper('route_map_data'),
    RouteResult: createEntityWrapper('route_results'),
    RouteOptimizationConfig: createEntityWrapper('route_optimization_config'),
  },
  
  // Functions - calls Supabase Edge Functions
  functions: {
    invoke: async (functionName, options = {}) => {
      const { data, error } = await supabase.functions.invoke(functionName, {
        body: options.body || options
      });
      
      if (error) throw error;
      // Return in format expected by existing code: { data: ... }
      return { data };
    }
  },

  // Integrations placeholder - these can be implemented with Supabase Edge Functions
  integrations: {
    Core: {
      InvokeLLM: async (params) => {
        // Can be implemented with Supabase Edge Functions + OpenAI
        console.warn('InvokeLLM not implemented - use Supabase Edge Functions');
        return { result: 'Not implemented' };
      },
      SendEmail: async (params) => {
        // Can be implemented with Supabase Edge Functions + Resend/SendGrid
        console.warn('SendEmail not implemented - use Supabase Edge Functions or external service');
        return { success: true };
      },
      SendSMS: async (params) => {
        // Can be implemented with Supabase Edge Functions + Twilio
        console.warn('SendSMS not implemented - use external service');
        return { success: true };
      },
      UploadFile: async (fileOrParams) => {
        // Handle both file object and params object
        const file = fileOrParams.file || fileOrParams;
        const fileName = `${Date.now()}_${file.name}`;
        
        const { data, error } = await supabase.storage
          .from('uploads')
          .upload(fileName, file);
        
        if (error) {
          console.error('Upload error:', error);
          throw error;
        }
        
        const { data: urlData } = supabase.storage
          .from('uploads')
          .getPublicUrl(fileName);
        
        return { url: urlData.publicUrl, file_url: urlData.publicUrl };
      },
      GenerateImage: async (params) => {
        console.warn('GenerateImage not implemented');
        return { url: '' };
      },
      ExtractDataFromUploadedFile: async (params) => {
        console.warn('ExtractDataFromUploadedFile not implemented');
        return { data: {} };
      }
    }
  },

  // Auth methods
  auth: {
    // Get current user (me)
    me: async () => {
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;
      return user;
    },
    
    getCurrentUser: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      return user;
    },
    
    signIn: async (email, password) => {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });
      if (error) throw error;
      return data;
    },
    
    signOut: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    
    logout: async (redirectUrl) => {
      await supabase.auth.signOut();
      if (redirectUrl) {
        window.location.href = redirectUrl;
      }
    },
    
    redirectToLogin: (returnUrl) => {
      // Store return URL and redirect to login
      if (returnUrl) {
        sessionStorage.setItem('returnUrl', returnUrl);
      }
      window.location.href = '/login';
    },
    
    onAuthStateChange: (callback) => {
      return supabase.auth.onAuthStateChange(callback);
    }
  }
};

export default base44;
