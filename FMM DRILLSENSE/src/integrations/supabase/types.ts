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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      alerts: {
        Row: {
          actual_value: number | null
          ai_confidence: number | null
          created_by: string | null
          created_date: string
          description: string | null
          id: string
          parameter: string | null
          recommended_action: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          status: string
          threshold_value: number | null
          title: string
          type: string
          updated_at: string
          well_id: string | null
          well_name: string | null
        }
        Insert: {
          actual_value?: number | null
          ai_confidence?: number | null
          created_by?: string | null
          created_date?: string
          description?: string | null
          id?: string
          parameter?: string | null
          recommended_action?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          threshold_value?: number | null
          title: string
          type: string
          updated_at?: string
          well_id?: string | null
          well_name?: string | null
        }
        Update: {
          actual_value?: number | null
          ai_confidence?: number | null
          created_by?: string | null
          created_date?: string
          description?: string | null
          id?: string
          parameter?: string | null
          recommended_action?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          threshold_value?: number | null
          title?: string
          type?: string
          updated_at?: string
          well_id?: string | null
          well_name?: string | null
        }
        Relationships: []
      }
      drilling_data: {
        Row: {
          annular_pressure_psi: number | null
          bit_depth_ft: number | null
          block_position_ft: number | null
          created_date: string
          data: Json | null
          ecd_ppg: number | null
          flow_rate_gpm: number | null
          gas_units: number | null
          hole_depth_ft: number | null
          hook_load_klbs: number | null
          id: string
          mud_weight_in_ppg: number | null
          mud_weight_out_ppg: number | null
          pit_volume_bbl: number | null
          rop_ft_hr: number | null
          rpm: number | null
          spp_psi: number | null
          torque_kft_lbs: number | null
          ts: string
          well_id: string | null
          wob_klbs: number | null
        }
        Insert: {
          annular_pressure_psi?: number | null
          bit_depth_ft?: number | null
          block_position_ft?: number | null
          created_date?: string
          data?: Json | null
          ecd_ppg?: number | null
          flow_rate_gpm?: number | null
          gas_units?: number | null
          hole_depth_ft?: number | null
          hook_load_klbs?: number | null
          id?: string
          mud_weight_in_ppg?: number | null
          mud_weight_out_ppg?: number | null
          pit_volume_bbl?: number | null
          rop_ft_hr?: number | null
          rpm?: number | null
          spp_psi?: number | null
          torque_kft_lbs?: number | null
          ts?: string
          well_id?: string | null
          wob_klbs?: number | null
        }
        Update: {
          annular_pressure_psi?: number | null
          bit_depth_ft?: number | null
          block_position_ft?: number | null
          created_date?: string
          data?: Json | null
          ecd_ppg?: number | null
          flow_rate_gpm?: number | null
          gas_units?: number | null
          hole_depth_ft?: number | null
          hook_load_klbs?: number | null
          id?: string
          mud_weight_in_ppg?: number | null
          mud_weight_out_ppg?: number | null
          pit_volume_bbl?: number | null
          rop_ft_hr?: number | null
          rpm?: number | null
          spp_psi?: number | null
          torque_kft_lbs?: number | null
          ts?: string
          well_id?: string | null
          wob_klbs?: number | null
        }
        Relationships: []
      }
      drilling_optimizations: {
        Row: {
          ai_confidence: number | null
          cost_impact: string | null
          created_by: string | null
          created_date: string
          current_value: string | null
          expected_improvement: string | null
          id: string
          recommendation: string
          recommended_value: string | null
          risk_assessment: string | null
          status: string
          type: string
          updated_at: string
          well_id: string | null
          well_name: string | null
        }
        Insert: {
          ai_confidence?: number | null
          cost_impact?: string | null
          created_by?: string | null
          created_date?: string
          current_value?: string | null
          expected_improvement?: string | null
          id?: string
          recommendation: string
          recommended_value?: string | null
          risk_assessment?: string | null
          status?: string
          type?: string
          updated_at?: string
          well_id?: string | null
          well_name?: string | null
        }
        Update: {
          ai_confidence?: number | null
          cost_impact?: string | null
          created_by?: string | null
          created_date?: string
          current_value?: string | null
          expected_improvement?: string | null
          id?: string
          recommendation?: string
          recommended_value?: string | null
          risk_assessment?: string | null
          status?: string
          type?: string
          updated_at?: string
          well_id?: string | null
          well_name?: string | null
        }
        Relationships: []
      }
      platform_config: {
        Row: {
          access_code: string
          ai_config: string | null
          company_name: string
          created_date: string
          data_integration: string | null
          id: string
          security: string | null
          thresholds: string | null
          updated_at: string
          welcome_message: string | null
        }
        Insert: {
          access_code?: string
          ai_config?: string | null
          company_name?: string
          created_date?: string
          data_integration?: string | null
          id?: string
          security?: string | null
          thresholds?: string | null
          updated_at?: string
          welcome_message?: string | null
        }
        Update: {
          access_code?: string
          ai_config?: string | null
          company_name?: string
          created_date?: string
          data_integration?: string | null
          id?: string
          security?: string | null
          thresholds?: string | null
          updated_at?: string
          welcome_message?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_date: string
          email: string | null
          full_name: string | null
          id: string
          role: string
          updated_at: string
        }
        Insert: {
          created_date?: string
          email?: string | null
          full_name?: string | null
          id: string
          role?: string
          updated_at?: string
        }
        Update: {
          created_date?: string
          email?: string | null
          full_name?: string | null
          id?: string
          role?: string
          updated_at?: string
        }
        Relationships: []
      }
      wells: {
        Row: {
          created_by: string | null
          created_date: string
          current_depth_ft: number | null
          data: Json | null
          estimated_completion: string | null
          field: string | null
          id: string
          latitude: number | null
          longitude: number | null
          mud_weight_ppg: number | null
          name: string
          notes: string | null
          operator: string | null
          profile: Json
          rig_name: string | null
          risk_level: string | null
          spud_date: string | null
          status: string | null
          target_depth_ft: number | null
          updated_at: string
          well_type: string | null
        }
        Insert: {
          created_by?: string | null
          created_date?: string
          current_depth_ft?: number | null
          data?: Json | null
          estimated_completion?: string | null
          field?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          mud_weight_ppg?: number | null
          name: string
          notes?: string | null
          operator?: string | null
          profile?: Json
          rig_name?: string | null
          risk_level?: string | null
          spud_date?: string | null
          status?: string | null
          target_depth_ft?: number | null
          updated_at?: string
          well_type?: string | null
        }
        Update: {
          created_by?: string | null
          created_date?: string
          current_depth_ft?: number | null
          data?: Json | null
          estimated_completion?: string | null
          field?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          mud_weight_ppg?: number | null
          name?: string
          notes?: string | null
          operator?: string | null
          profile?: Json
          rig_name?: string | null
          risk_level?: string | null
          spud_date?: string | null
          status?: string | null
          target_depth_ft?: number | null
          updated_at?: string
          well_type?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_platform_public: {
        Args: never
        Returns: {
          company_name: string
          id: string
          requires_access_code: boolean
          welcome_message: string
        }[]
      }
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
