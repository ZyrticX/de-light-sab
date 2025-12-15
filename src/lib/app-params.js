// App parameters - simplified version without BASE44 dependencies

const isNode = typeof window === 'undefined';

const getAppParamValue = (paramName, { defaultValue = undefined } = {}) => {
  if (isNode) {
    return defaultValue;
  }
  
  const urlParams = new URLSearchParams(window.location.search);
  const searchParam = urlParams.get(paramName);
  
  if (searchParam) {
    return searchParam;
  }
  
  return defaultValue;
};

export const appParams = {
  // Supabase configuration from environment variables
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
};
