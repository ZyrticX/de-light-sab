export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      customers: {
        Row: {
          address: string | null
          branches: Json | null
          city: string | null
          contact_person: string | null
          created_date: string | null
          credit_limit: number | null
          delivery_zone: string | null
          email: string | null
          id: string
          name: string
          payment_terms: string | null
          phone: string
          status: string | null
          type: string | null
          updated_date: string | null
        }
        Insert: {
          address?: string | null
          branches?: Json | null
          city?: string | null
          contact_person?: string | null
          created_date?: string | null
          credit_limit?: number | null
          delivery_zone?: string | null
          email?: string | null
          id?: string
          name: string
          payment_terms?: string | null
          phone: string
          status?: string | null
          type?: string | null
          updated_date?: string | null
        }
        Update: {
          address?: string | null
          branches?: Json | null
          city?: string | null
          contact_person?: string | null
          created_date?: string | null
          credit_limit?: number | null
          delivery_zone?: string | null
          email?: string | null
          id?: string
          name?: string
          payment_terms?: string | null
          phone?: string
          status?: string | null
          type?: string | null
          updated_date?: string | null
        }
        Relationships: []
      }
      driver_payments: {
        Row: {
          base_salary: number | null
          bonuses: number | null
          created_date: string | null
          days_worked: number | null
          deductions: number | null
          driver_id: string | null
          driver_name: string | null
          id: string
          notes: string | null
          payment_status: string | null
          period_end: string
          period_start: string
          routes_completed: number | null
          total_boxes_delivered: number | null
          total_payment: number | null
          updated_date: string | null
        }
        Insert: {
          base_salary?: number | null
          bonuses?: number | null
          created_date?: string | null
          days_worked?: number | null
          deductions?: number | null
          driver_id?: string | null
          driver_name?: string | null
          id?: string
          notes?: string | null
          payment_status?: string | null
          period_end: string
          period_start: string
          routes_completed?: number | null
          total_boxes_delivered?: number | null
          total_payment?: number | null
          updated_date?: string | null
        }
        Update: {
          base_salary?: number | null
          bonuses?: number | null
          created_date?: string | null
          days_worked?: number | null
          deductions?: number | null
          driver_id?: string | null
          driver_name?: string | null
          id?: string
          notes?: string | null
          payment_status?: string | null
          period_end?: string
          period_start?: string
          routes_completed?: number | null
          total_boxes_delivered?: number | null
          total_payment?: number | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_payments_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_work_logs: {
        Row: {
          created_date: string | null
          date: string
          driver_id: string | null
          id: string
          status: string | null
          updated_date: string | null
        }
        Insert: {
          created_date?: string | null
          date: string
          driver_id?: string | null
          id?: string
          status?: string | null
          updated_date?: string | null
        }
        Update: {
          created_date?: string | null
          date?: string
          driver_id?: string | null
          id?: string
          status?: string | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_work_logs_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      drivers: {
        Row: {
          created_date: string | null
          daily_rate: number | null
          delivery_zone: string | null
          id: string
          license_number: string | null
          max_capacity: number | null
          name: string
          phone: string
          status: string | null
          updated_date: string | null
          vehicle_number: string | null
          vehicle_type: string | null
        }
        Insert: {
          created_date?: string | null
          daily_rate?: number | null
          delivery_zone?: string | null
          id?: string
          license_number?: string | null
          max_capacity?: number | null
          name: string
          phone: string
          status?: string | null
          updated_date?: string | null
          vehicle_number?: string | null
          vehicle_type?: string | null
        }
        Update: {
          created_date?: string | null
          daily_rate?: number | null
          delivery_zone?: string | null
          id?: string
          license_number?: string | null
          max_capacity?: number | null
          name?: string
          phone?: string
          status?: string | null
          updated_date?: string | null
          vehicle_number?: string | null
          vehicle_type?: string | null
        }
        Relationships: []
      }
      loading_points: {
        Row: {
          address: string | null
          capacity: number | null
          contact_person: string | null
          created_date: string | null
          id: string
          location: string | null
          name: string
          opening_hours: string | null
          phone: string | null
          region: string | null
          updated_date: string | null
        }
        Insert: {
          address?: string | null
          capacity?: number | null
          contact_person?: string | null
          created_date?: string | null
          id?: string
          location?: string | null
          name: string
          opening_hours?: string | null
          phone?: string | null
          region?: string | null
          updated_date?: string | null
        }
        Update: {
          address?: string | null
          capacity?: number | null
          contact_person?: string | null
          created_date?: string | null
          id?: string
          location?: string | null
          name?: string
          opening_hours?: string | null
          phone?: string | null
          region?: string | null
          updated_date?: string | null
        }
        Relationships: []
      }
      orders: {
        Row: {
          box_weight: string | null
          boxes_ordered: number | null
          branch_address: string | null
          branch_city: string | null
          branch_id: string | null
          branch_name: string | null
          created_date: string | null
          customer_id: string | null
          customer_name: string | null
          delivery_date: string | null
          id: string
          items: Json | null
          notes: string | null
          order_date: string
          status: string | null
          total_amount: number | null
          updated_date: string | null
        }
        Insert: {
          box_weight?: string | null
          boxes_ordered?: number | null
          branch_address?: string | null
          branch_city?: string | null
          branch_id?: string | null
          branch_name?: string | null
          created_date?: string | null
          customer_id?: string | null
          customer_name?: string | null
          delivery_date?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          order_date?: string
          status?: string | null
          total_amount?: number | null
          updated_date?: string | null
        }
        Update: {
          box_weight?: string | null
          boxes_ordered?: number | null
          branch_address?: string | null
          branch_city?: string | null
          branch_id?: string | null
          branch_name?: string | null
          created_date?: string | null
          customer_id?: string | null
          customer_name?: string | null
          delivery_date?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          order_date?: string
          status?: string | null
          total_amount?: number | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      price_closings: {
        Row: {
          closing_type: string | null
          created_date: string | null
          from_date: string
          id: string
          notes: string | null
          price_per_box: number | null
          price_per_unit: number | null
          product_id: string | null
          product_name: string | null
          supplier_name: string
          to_date: string
          unit: string | null
          updated_date: string | null
        }
        Insert: {
          closing_type?: string | null
          created_date?: string | null
          from_date: string
          id?: string
          notes?: string | null
          price_per_box?: number | null
          price_per_unit?: number | null
          product_id?: string | null
          product_name?: string | null
          supplier_name: string
          to_date: string
          unit?: string | null
          updated_date?: string | null
        }
        Update: {
          closing_type?: string | null
          created_date?: string | null
          from_date?: string
          id?: string
          notes?: string | null
          price_per_box?: number | null
          price_per_unit?: number | null
          product_id?: string | null
          product_name?: string | null
          supplier_name?: string
          to_date?: string
          unit?: string | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "price_closings_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          category: string | null
          created_date: string | null
          id: string
          image_url: string | null
          name: string
          price_per_unit: number | null
          purchase_price: number | null
          season_end: string | null
          season_start: string | null
          stock_quantity: number | null
          supplier: string | null
          unit: string | null
          updated_date: string | null
        }
        Insert: {
          category?: string | null
          created_date?: string | null
          id?: string
          image_url?: string | null
          name: string
          price_per_unit?: number | null
          purchase_price?: number | null
          season_end?: string | null
          season_start?: string | null
          stock_quantity?: number | null
          supplier?: string | null
          unit?: string | null
          updated_date?: string | null
        }
        Update: {
          category?: string | null
          created_date?: string | null
          id?: string
          image_url?: string | null
          name?: string
          price_per_unit?: number | null
          purchase_price?: number | null
          season_end?: string | null
          season_start?: string | null
          stock_quantity?: number | null
          supplier?: string | null
          unit?: string | null
          updated_date?: string | null
        }
        Relationships: []
      }
      purchases: {
        Row: {
          created_date: string | null
          id: string
          items: Json | null
          notes: string | null
          payment_amount: number | null
          payment_date: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_status: string | null
          purchase_date: string
          purchase_number: string | null
          supplier_name: string
          total_amount: number | null
          updated_date: string | null
        }
        Insert: {
          created_date?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          payment_amount?: number | null
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          purchase_date?: string
          purchase_number?: string | null
          supplier_name: string
          total_amount?: number | null
          updated_date?: string | null
        }
        Update: {
          created_date?: string | null
          id?: string
          items?: Json | null
          notes?: string | null
          payment_amount?: number | null
          payment_date?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_status?: string | null
          purchase_date?: string
          purchase_number?: string | null
          supplier_name?: string
          total_amount?: number | null
          updated_date?: string | null
        }
        Relationships: []
      }
      route_map_data: {
        Row: {
          created_date: string | null
          id: string
          polyline: string | null
          route_id: string | null
          stops: Json | null
          total_distance: number | null
          total_duration: number | null
          updated_date: string | null
        }
        Insert: {
          created_date?: string | null
          id?: string
          polyline?: string | null
          route_id?: string | null
          stops?: Json | null
          total_distance?: number | null
          total_duration?: number | null
          updated_date?: string | null
        }
        Update: {
          created_date?: string | null
          id?: string
          polyline?: string | null
          route_id?: string | null
          stops?: Json | null
          total_distance?: number | null
          total_duration?: number | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "route_map_data_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "routes"
            referencedColumns: ["id"]
          },
        ]
      }
      routes: {
        Row: {
          boxes_delivered: number | null
          boxes_loaded: number | null
          cash_collected: number | null
          created_date: string | null
          driver_id: string | null
          driver_name: string | null
          estimated_duration: number | null
          id: string
          loading_point: string | null
          route_date: string
          route_name: string
          start_time: string | null
          status: string | null
          stops: Json | null
          total_weight: number | null
          updated_date: string | null
          vehicle_capacity: number | null
        }
        Insert: {
          boxes_delivered?: number | null
          boxes_loaded?: number | null
          cash_collected?: number | null
          created_date?: string | null
          driver_id?: string | null
          driver_name?: string | null
          estimated_duration?: number | null
          id?: string
          loading_point?: string | null
          route_date?: string
          route_name: string
          start_time?: string | null
          status?: string | null
          stops?: Json | null
          total_weight?: number | null
          updated_date?: string | null
          vehicle_capacity?: number | null
        }
        Update: {
          boxes_delivered?: number | null
          boxes_loaded?: number | null
          cash_collected?: number | null
          created_date?: string | null
          driver_id?: string | null
          driver_name?: string | null
          estimated_duration?: number | null
          id?: string
          loading_point?: string | null
          route_date?: string
          route_name?: string
          start_time?: string | null
          status?: string | null
          stops?: Json | null
          total_weight?: number | null
          updated_date?: string | null
          vehicle_capacity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "routes_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      wastage: {
        Row: {
          created_date: string | null
          estimated_loss: number | null
          id: string
          location: string | null
          notes: string | null
          product_id: string | null
          product_name: string | null
          quantity: number | null
          reason: string | null
          report_date: string
          unit: string | null
          updated_date: string | null
        }
        Insert: {
          created_date?: string | null
          estimated_loss?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          reason?: string | null
          report_date?: string
          unit?: string | null
          updated_date?: string | null
        }
        Update: {
          created_date?: string | null
          estimated_loss?: number | null
          id?: string
          location?: string | null
          notes?: string | null
          product_id?: string | null
          product_name?: string | null
          quantity?: number | null
          reason?: string | null
          report_date?: string
          unit?: string | null
          updated_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "wastage_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
