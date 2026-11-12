// Generated from the Supabase schema (Workout Tracker project), trimmed to what the app uses.
export type Database = {
  __InternalSupabase: { PostgrestVersion: '14.18' }
  public: {
    Tables: {
      announcements: {
        Row: {
          author_id: string | null
          author_name: string
          body: string
          created_at: string
          id: string
          show_until: string | null
        }
        Insert: {
          author_id?: string | null
          author_name?: string
          body: string
          created_at?: string
          id?: string
          show_until?: string | null
        }
        Update: {
          author_id?: string | null
          author_name?: string
          body?: string
          created_at?: string
          id?: string
          show_until?: string | null
        }
        Relationships: []
      }
      announcement_sports: {
        Row: { announcement_id: string; sport_id: string }
        Insert: { announcement_id: string; sport_id: string }
        Update: { announcement_id?: string; sport_id?: string }
        Relationships: [
          {
            foreignKeyName: 'announcement_sports_announcement_id_fkey'
            columns: ['announcement_id']
            isOneToOne: false
            referencedRelation: 'announcements'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'announcement_sports_sport_id_fkey'
            columns: ['sport_id']
            isOneToOne: false
            referencedRelation: 'sports'
            referencedColumns: ['id']
          },
        ]
      }
      exercises: {
        Row: {
          archived: boolean
          body_parts: string[]
          created_at: string
          default_reps: string | null
          cues: string | null
          default_sets: number | null
          distance_unit: string
          equipment: string | null
          id: string
          loaded: boolean
          measure: string
          movement: string | null
          name: string
          notes: string | null
          plyo: boolean
          unilateral: boolean
          video_url: string | null
        }
        Insert: {
          archived?: boolean
          body_parts?: string[]
          created_at?: string
          default_reps?: string | null
          cues?: string | null
          default_sets?: number | null
          distance_unit?: string
          equipment?: string | null
          id?: string
          loaded?: boolean
          measure?: string
          movement?: string | null
          name: string
          notes?: string | null
          plyo?: boolean
          unilateral?: boolean
          video_url?: string | null
        }
        Update: {
          archived?: boolean
          body_parts?: string[]
          created_at?: string
          default_reps?: string | null
          cues?: string | null
          default_sets?: number | null
          distance_unit?: string
          equipment?: string | null
          id?: string
          loaded?: boolean
          measure?: string
          movement?: string | null
          name?: string
          notes?: string | null
          plyo?: boolean
          unilateral?: boolean
          video_url?: string | null
        }
        Relationships: []
      }
      profile_sports: {
        Row: { profile_id: string; sport_id: string }
        Insert: { profile_id: string; sport_id: string }
        Update: { profile_id?: string; sport_id?: string }
        Relationships: [
          {
            foreignKeyName: 'profile_sports_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'profile_sports_sport_id_fkey'
            columns: ['sport_id']
            isOneToOne: false
            referencedRelation: 'sports'
            referencedColumns: ['id']
          },
        ]
      }
      sport_admins: {
        Row: { profile_id: string; sport_id: string }
        Insert: { profile_id: string; sport_id: string }
        Update: { profile_id?: string; sport_id?: string }
        Relationships: [
          {
            foreignKeyName: 'sport_admins_profile_id_fkey'
            columns: ['profile_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'sport_admins_sport_id_fkey'
            columns: ['sport_id']
            isOneToOne: false
            referencedRelation: 'sports'
            referencedColumns: ['id']
          },
        ]
      }
      sports: {
        Row: { archived: boolean; created_at: string; id: string; name: string }
        Insert: { archived?: boolean; created_at?: string; id?: string; name: string }
        Update: { archived?: boolean; created_at?: string; id?: string; name?: string }
        Relationships: []
      }
      workout_sports: {
        Row: { workout_id: string; sport_id: string }
        Insert: { workout_id: string; sport_id: string }
        Update: { workout_id?: string; sport_id?: string }
        Relationships: [
          {
            foreignKeyName: 'workout_sports_workout_id_fkey'
            columns: ['workout_id']
            isOneToOne: false
            referencedRelation: 'workouts'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'workout_sports_sport_id_fkey'
            columns: ['sport_id']
            isOneToOne: false
            referencedRelation: 'sports'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string
          id: string
          is_admin: boolean
          unit: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string
          id: string
          is_admin?: boolean
          unit?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string
          id?: string
          is_admin?: boolean
          unit?: string
        }
        Relationships: []
      }
      set_logs: {
        Row: {
          distance: number | null
          exercise_id: string
          id: string
          reps: number | null
          seconds: number | null
          set_number: number
          updated_at: string
          user_id: string
          weight: number | null
          workout_date: string
          workout_exercise_id: string | null
        }
        Insert: {
          distance?: number | null
          exercise_id: string
          id?: string
          reps?: number | null
          seconds?: number | null
          set_number: number
          updated_at?: string
          user_id?: string
          weight?: number | null
          workout_date: string
          workout_exercise_id?: string | null
        }
        Update: {
          distance?: number | null
          exercise_id?: string
          id?: string
          reps?: number | null
          seconds?: number | null
          set_number?: number
          updated_at?: string
          user_id?: string
          weight?: number | null
          workout_date?: string
          workout_exercise_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'set_logs_exercise_id_fkey'
            columns: ['exercise_id']
            isOneToOne: false
            referencedRelation: 'exercises'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'set_logs_workout_exercise_id_fkey'
            columns: ['workout_exercise_id']
            isOneToOne: false
            referencedRelation: 'workout_exercises'
            referencedColumns: ['id']
          },
        ]
      }
      workout_exercises: {
        Row: {
          exercise_id: string
          group_no: number | null
          id: string
          notes: string | null
          position: number
          target_reps: string | null
          target_sets: number
          workout_id: string
        }
        Insert: {
          exercise_id: string
          group_no?: number | null
          id?: string
          notes?: string | null
          position?: number
          target_reps?: string | null
          target_sets?: number
          workout_id: string
        }
        Update: {
          exercise_id?: string
          group_no?: number | null
          id?: string
          notes?: string | null
          position?: number
          target_reps?: string | null
          target_sets?: number
          workout_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'workout_exercises_exercise_id_fkey'
            columns: ['exercise_id']
            isOneToOne: false
            referencedRelation: 'exercises'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'workout_exercises_workout_id_fkey'
            columns: ['workout_id']
            isOneToOne: false
            referencedRelation: 'workouts'
            referencedColumns: ['id']
          },
        ]
      }
      workouts: {
        Row: { created_at: string; id: string; notes: string | null; scheduled_date: string; title: string }
        Insert: { created_at?: string; id?: string; notes?: string | null; scheduled_date: string; title?: string }
        Update: { created_at?: string; id?: string; notes?: string | null; scheduled_date?: string; title?: string }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: {
      delete_user: {
        Args: { p_user_id: string }
        Returns: undefined
      }
      account_summary: {
        Args: { p_user_id: string }
        Returns: { sets_logged: number; last_logged: string | null }[]
      }
      post_announcement: {
        Args: { p_body: string; p_show_until: string | null; p_sport_ids: string[] }
        Returns: string
      }
      admin_sign_in_code_status: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      set_admin_sign_in_code: {
        Args: { p_on: boolean }
        Returns: undefined
      }
      create_workout: {
        Args: { p_date: string; p_notes: string | null; p_sport_ids: string[]; p_title: string }
        Returns: string
      }
      set_workout_sports: {
        Args: { p_sport_ids: string[]; p_workout_id: string }
        Returns: undefined
      }
      previous_sets: {
        Args: { p_before: string; p_exercise_ids: string[] }
        Returns: {
          distance: number | null
          exercise_id: string
          reps: number | null
          seconds: number | null
          set_number: number
          weight: number | null
          workout_date: string
        }[]
      }
      my_exercise_summary: {
        Args: Record<PropertyKey, never>
        Returns: {
          exercise_id: string
          name: string
          measure: string
          loaded: boolean
          distance_unit: string
          sessions: number
          last_date: string
          best_weight: number | null
          last_top_weight: number | null
          best_reps: number | null
          last_top_reps: number | null
          best_seconds: number | null
          last_top_seconds: number | null
          best_distance: number | null
          last_top_distance: number | null
        }[]
      }
      my_bests: {
        Args: { p_before: string; p_exercise_ids: string[] }
        Returns: {
          exercise_id: string
          best_weight: number | null
          best_e1rm: number | null
          best_reps: number | null
          best_seconds: number | null
          best_distance: number | null
        }[]
      }
      set_admin: {
        Args: { p_is_admin: boolean; p_user_id: string }
        Returns: undefined
      }
    }
    Enums: { [_ in never]: never }
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicTables = Database['public']['Tables']
export type Row<T extends keyof PublicTables> = PublicTables[T]['Row']
