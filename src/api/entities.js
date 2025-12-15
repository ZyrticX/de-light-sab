import { base44 } from './supabaseClient';

// Export all entities from the Supabase client
export const Customer = base44.entities.Customer;
export const Product = base44.entities.Product;
export const Driver = base44.entities.Driver;
export const Order = base44.entities.Order;
export const Route = base44.entities.Route;
export const Purchase = base44.entities.Purchase;
export const Wastage = base44.entities.Wastage;
export const LoadingPoint = base44.entities.LoadingPoint;
export const PriceClosing = base44.entities.PriceClosing;
export const DriverPayment = base44.entities.DriverPayment;
export const DriverWorkLog = base44.entities.DriverWorkLog;
export const RouteMapData = base44.entities.RouteMapData;
export const RouteResult = base44.entities.RouteResult;
export const RouteOptimizationConfig = base44.entities.RouteOptimizationConfig;

// Auth export
export const User = base44.auth;
