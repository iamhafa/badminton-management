export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.18';
  };
  public: {
    Tables: {
      courts: {
        Row: {
          address: string;
          created_at: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          created_at?: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          address?: string;
          created_at?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      groups: {
        Row: {
          created_at: string;
          default_court_id: string | null;
          female_cap: number;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_court_id?: string | null;
          female_cap?: number;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          default_court_id?: string | null;
          female_cap?: number;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'groups_default_court_id_fkey';
            columns: ['default_court_id'];
            isOneToOne: false;
            referencedRelation: 'courts';
            referencedColumns: ['id'];
          },
        ];
      };
      member_titles: {
        Row: {
          color: string;
          created_at: string;
          icon: string | null;
          id: string;
          name: string;
          position: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string;
          created_at?: string;
          icon?: string | null;
          id?: string;
          name: string;
          position?: number;
          updated_at?: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          icon?: string | null;
          id?: string;
          name?: string;
          position?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      members: {
        Row: {
          created_at: string;
          gender: string;
          group_id: string;
          id: string;
          name: string;
          position: number;
          profile_id: string | null;
          title_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          gender: string;
          group_id: string;
          id?: string;
          name: string;
          position?: number;
          profile_id?: string | null;
          title_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          gender?: string;
          group_id?: string;
          id?: string;
          name?: string;
          position?: number;
          profile_id?: string | null;
          title_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'members_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'members_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'members_title_id_fkey';
            columns: ['title_id'];
            isOneToOne: false;
            referencedRelation: 'member_titles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          display_name: string | null;
          email: string;
          id: string;
          role_id: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          display_name?: string | null;
          email: string;
          id: string;
          role_id?: string | null;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          display_name?: string | null;
          email?: string;
          id?: string;
          role_id?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'profiles_role_id_fkey';
            columns: ['role_id'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['id'];
          },
        ];
      };
      role_permissions: {
        Row: {
          permission_key: string;
          role_id: string;
        };
        ComputedFields: never;
        Insert: {
          permission_key: string;
          role_id: string;
        };
        Update: {
          permission_key?: string;
          role_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'role_permissions_role_id_fkey';
            columns: ['role_id'];
            isOneToOne: false;
            referencedRelation: 'roles';
            referencedColumns: ['id'];
          },
        ];
      };
      roles: {
        Row: {
          color: string;
          created_at: string;
          description: string | null;
          icon: string | null;
          id: string;
          is_admin: boolean;
          name: string;
          position: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          color?: string;
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          is_admin?: boolean;
          name: string;
          position?: number;
          updated_at?: string;
        };
        Update: {
          color?: string;
          created_at?: string;
          description?: string | null;
          icon?: string | null;
          id?: string;
          is_admin?: boolean;
          name?: string;
          position?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      session_players: {
        Row: {
          base_share: number;
          court_and_shuttle_share: number;
          created_at: string;
          drinks_water: boolean;
          gender: string;
          guest_source: string | null;
          name: string;
          paid_at: string | null;
          paid_method: string | null;
          player_id: string;
          position: number;
          raw_net_payable: number;
          role: string | null;
          role_color: string | null;
          role_icon: string | null;
          rounded_payable: number;
          session_id: string;
          type: string;
          updated_at: string;
          water_credit: number;
          water_share: number;
        };
        ComputedFields: never;
        Insert: {
          base_share?: number;
          court_and_shuttle_share?: number;
          created_at?: string;
          drinks_water?: boolean;
          gender: string;
          guest_source?: string | null;
          name: string;
          paid_at?: string | null;
          paid_method?: string | null;
          player_id: string;
          position?: number;
          raw_net_payable?: number;
          role?: string | null;
          role_color?: string | null;
          role_icon?: string | null;
          rounded_payable?: number;
          session_id: string;
          type?: string;
          updated_at?: string;
          water_credit?: number;
          water_share?: number;
        };
        Update: {
          base_share?: number;
          court_and_shuttle_share?: number;
          created_at?: string;
          drinks_water?: boolean;
          gender?: string;
          guest_source?: string | null;
          name?: string;
          paid_at?: string | null;
          paid_method?: string | null;
          player_id?: string;
          position?: number;
          raw_net_payable?: number;
          role?: string | null;
          role_color?: string | null;
          role_icon?: string | null;
          rounded_payable?: number;
          session_id?: string;
          type?: string;
          updated_at?: string;
          water_credit?: number;
          water_share?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'session_players_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'sessions';
            referencedColumns: ['id'];
          },
        ];
      };
      sessions: {
        Row: {
          court_fee: number;
          court_id: string | null;
          court_name: string;
          created_at: string;
          female_cap: number;
          group_id: string | null;
          group_name: string;
          hours_played: number;
          id: string;
          iso_date: string;
          prepayer_id: string | null;
          rounded_female_unit: number;
          rounded_male_unit: number;
          shuttle_brand: string;
          shuttle_total_cost: number;
          shuttlecock_id: string | null;
          shuttles_used: number;
          total_cost: number;
          tube_price: number;
          updated_at: string;
          water_drinkers_count: number;
          water_fee: number;
          water_payer_id: string | null;
          water_per_person: number;
        };
        ComputedFields: never;
        Insert: {
          court_fee?: number;
          court_id?: string | null;
          court_name?: string;
          created_at?: string;
          female_cap?: number;
          group_id?: string | null;
          group_name?: string;
          hours_played?: number;
          id?: string;
          iso_date: string;
          prepayer_id?: string | null;
          rounded_female_unit?: number;
          rounded_male_unit?: number;
          shuttle_brand?: string;
          shuttle_total_cost?: number;
          shuttlecock_id?: string | null;
          shuttles_used?: number;
          total_cost?: number;
          tube_price?: number;
          updated_at?: string;
          water_drinkers_count?: number;
          water_fee?: number;
          water_payer_id?: string | null;
          water_per_person?: number;
        };
        Update: {
          court_fee?: number;
          court_id?: string | null;
          court_name?: string;
          created_at?: string;
          female_cap?: number;
          group_id?: string | null;
          group_name?: string;
          hours_played?: number;
          id?: string;
          iso_date?: string;
          prepayer_id?: string | null;
          rounded_female_unit?: number;
          rounded_male_unit?: number;
          shuttle_brand?: string;
          shuttle_total_cost?: number;
          shuttlecock_id?: string | null;
          shuttles_used?: number;
          total_cost?: number;
          tube_price?: number;
          updated_at?: string;
          water_drinkers_count?: number;
          water_fee?: number;
          water_payer_id?: string | null;
          water_per_person?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'sessions_court_id_fkey';
            columns: ['court_id'];
            isOneToOne: false;
            referencedRelation: 'courts';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sessions_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sessions_shuttlecock_id_fkey';
            columns: ['shuttlecock_id'];
            isOneToOne: false;
            referencedRelation: 'shuttlecocks';
            referencedColumns: ['id'];
          },
        ];
      };
      shuttlecocks: {
        Row: {
          created_at: string;
          id: string;
          is_default: boolean;
          name: string;
          tube_price: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name: string;
          tube_price: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_default?: boolean;
          name?: string;
          tube_price?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      title_permissions: {
        Row: {
          permission_key: string;
          title_id: string;
        };
        ComputedFields: never;
        Insert: {
          permission_key: string;
          title_id: string;
        };
        Update: {
          permission_key?: string;
          title_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'title_permissions_title_id_fkey';
            columns: ['title_id'];
            isOneToOne: false;
            referencedRelation: 'member_titles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      has_group_permission: {
        Args: { p_group_id: string; p_permission: string };
        Returns: boolean;
      };
      has_permission: { Args: { p_permission: string }; Returns: boolean };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
      save_group: {
        Args: { p_group: Json; p_members: Json };
        Returns: undefined;
      };
      save_session: {
        Args: { p_players: Json; p_session: Json };
        Returns: string;
      };
      set_default_shuttlecock: { Args: { p_id: string }; Returns: undefined };
      update_session_prepayer: {
        Args: { p_prepayer_id: string; p_session_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
