export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      billing: {
        Row: {
          current_period_end: string | null
          lifetime: boolean
          polar_customer_id: string
          subscription_status: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          current_period_end?: string | null
          lifetime?: boolean
          polar_customer_id: string
          subscription_status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          current_period_end?: string | null
          lifetime?: boolean
          polar_customer_id?: string
          subscription_status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      credits: {
        Row: {
          character: string | null
          id: number
          movie_id: number | null
          person_id: number
          role: Database["public"]["Enums"]["credit_role"]
          series_id: number | null
          sort: number | null
        }
        Insert: {
          character?: string | null
          id?: never
          movie_id?: number | null
          person_id: number
          role: Database["public"]["Enums"]["credit_role"]
          series_id?: number | null
          sort?: number | null
        }
        Update: {
          character?: string | null
          id?: never
          movie_id?: number | null
          person_id?: number
          role?: Database["public"]["Enums"]["credit_role"]
          series_id?: number | null
          sort?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "credits_movie_id_fkey"
            columns: ["movie_id"]
            isOneToOne: false
            referencedRelation: "movies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credits_movie_id_fkey"
            columns: ["movie_id"]
            isOneToOne: false
            referencedRelation: "movies_seen"
            referencedColumns: ["movie_id"]
          },
          {
            foreignKeyName: "credits_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credits_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credits_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      episodes: {
        Row: {
          aired: string | null
          id: number
          image_url: string | null
          name: string | null
          number: number
          overview: string | null
          provider_updated_at: string | null
          runtime_min: number | null
          season_number: number
          series_id: number
        }
        Insert: {
          aired?: string | null
          id?: never
          image_url?: string | null
          name?: string | null
          number: number
          overview?: string | null
          provider_updated_at?: string | null
          runtime_min?: number | null
          season_number: number
          series_id: number
        }
        Update: {
          aired?: string | null
          id?: never
          image_url?: string | null
          name?: string | null
          number?: number
          overview?: string | null
          provider_updated_at?: string | null
          runtime_min?: number | null
          season_number?: number
          series_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      external_ids: {
        Row: {
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          provider: Database["public"]["Enums"]["metadata_provider"]
          provider_id: string
        }
        Insert: {
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          provider: Database["public"]["Enums"]["metadata_provider"]
          provider_id: string
        }
        Update: {
          entity_id?: number
          entity_type?: Database["public"]["Enums"]["entity_type"]
          provider?: Database["public"]["Enums"]["metadata_provider"]
          provider_id?: string
        }
        Relationships: []
      }
      follows: {
        Row: {
          created_at: string
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          import_job_id: number | null
          user_id: string
        }
        Insert: {
          created_at?: string
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          import_job_id?: number | null
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: number
          entity_type?: Database["public"]["Enums"]["entity_type"]
          import_job_id?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "follows_import_job_id_user_id_fkey"
            columns: ["import_job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      import_jobs: {
        Row: {
          add_sure: boolean
          answer_rounds: number
          counts: Json
          created_at: string
          email_when_done: boolean
          finished_at: string | null
          follow_asked: boolean
          id: number
          kind: string
          report: Json
          reported: Json
          source: string
          status: string
          user_id: string
        }
        Insert: {
          add_sure?: boolean
          answer_rounds?: number
          counts?: Json
          created_at?: string
          email_when_done?: boolean
          finished_at?: string | null
          follow_asked?: boolean
          id?: never
          kind?: string
          report?: Json
          reported?: Json
          source: string
          status?: string
          user_id: string
        }
        Update: {
          add_sure?: boolean
          answer_rounds?: number
          counts?: Json
          created_at?: string
          email_when_done?: boolean
          finished_at?: string | null
          follow_asked?: boolean
          id?: never
          kind?: string
          report?: Json
          reported?: Json
          source?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      import_movie_intents: {
        Row: {
          id: number
          job_id: number
          movie_id: number | null
          name: string
          runtime_min: number | null
          status: string
          tvdb_movie_id: number | null
          user_id: string
          watched_at: string | null
          year: number | null
        }
        Insert: {
          id?: never
          job_id: number
          movie_id?: number | null
          name: string
          runtime_min?: number | null
          status?: string
          tvdb_movie_id?: number | null
          user_id: string
          watched_at?: string | null
          year?: number | null
        }
        Update: {
          id?: never
          job_id?: number
          movie_id?: number | null
          name?: string
          runtime_min?: number | null
          status?: string
          tvdb_movie_id?: number | null
          user_id?: string
          watched_at?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "import_movie_intents_job_id_user_id_fkey"
            columns: ["job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "import_movie_intents_movie_id_fkey"
            columns: ["movie_id"]
            isOneToOne: false
            referencedRelation: "movies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_movie_intents_movie_id_fkey"
            columns: ["movie_id"]
            isOneToOne: false
            referencedRelation: "movies_seen"
            referencedColumns: ["movie_id"]
          },
        ]
      }
      import_rows: {
        Row: {
          answer: Json | null
          attempts: number
          candidates: number[] | null
          entity_id: number | null
          entity_type: Database["public"]["Enums"]["entity_type"] | null
          episode: number | null
          episode_title: string | null
          fingerprint: string
          group_no: number
          id: number
          job_id: number
          match: string | null
          position: number
          season: number | null
          series_id: number | null
          status: string
          title: string | null
          type: string | null
          user_id: string
          watched_on: string | null
          why: string | null
          year: number | null
        }
        Insert: {
          answer?: Json | null
          attempts?: number
          candidates?: number[] | null
          entity_id?: number | null
          entity_type?: Database["public"]["Enums"]["entity_type"] | null
          episode?: number | null
          episode_title?: string | null
          fingerprint: string
          group_no: number
          id?: never
          job_id: number
          match?: string | null
          position: number
          season?: number | null
          series_id?: number | null
          status?: string
          title?: string | null
          type?: string | null
          user_id: string
          watched_on?: string | null
          why?: string | null
          year?: number | null
        }
        Update: {
          answer?: Json | null
          attempts?: number
          candidates?: number[] | null
          entity_id?: number | null
          entity_type?: Database["public"]["Enums"]["entity_type"] | null
          episode?: number | null
          episode_title?: string | null
          fingerprint?: string
          group_no?: number
          id?: never
          job_id?: number
          match?: string | null
          position?: number
          season?: number | null
          series_id?: number | null
          status?: string
          title?: string | null
          type?: string | null
          user_id?: string
          watched_on?: string | null
          why?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "import_rows_job_id_user_id_fkey"
            columns: ["job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "import_rows_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_rows_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      import_watch_intents: {
        Row: {
          episode_number: number
          id: number
          job_id: number
          rewatch_count: number
          season_number: number
          series_id: number
          status: string
          tvdb_series_id: number
          user_id: string
          watched_at: string | null
        }
        Insert: {
          episode_number: number
          id?: never
          job_id: number
          rewatch_count?: number
          season_number: number
          series_id: number
          status?: string
          tvdb_series_id: number
          user_id: string
          watched_at?: string | null
        }
        Update: {
          episode_number?: number
          id?: never
          job_id?: number
          rewatch_count?: number
          season_number?: number
          series_id?: number
          status?: string
          tvdb_series_id?: number
          user_id?: string
          watched_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_watch_intents_job_id_user_id_fkey"
            columns: ["job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "import_watch_intents_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_watch_intents_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      movies: {
        Row: {
          backdrop_url: string | null
          created_at: string
          fetched_at: string | null
          genres: string[]
          id: number
          name: string
          overview: string | null
          poster_url: string | null
          provider_updated_at: string | null
          released: string | null
          runtime_min: number | null
          score: number | null
        }
        Insert: {
          backdrop_url?: string | null
          created_at?: string
          fetched_at?: string | null
          genres?: string[]
          id?: never
          name: string
          overview?: string | null
          poster_url?: string | null
          provider_updated_at?: string | null
          released?: string | null
          runtime_min?: number | null
          score?: number | null
        }
        Update: {
          backdrop_url?: string | null
          created_at?: string
          fetched_at?: string | null
          genres?: string[]
          id?: never
          name?: string
          overview?: string | null
          poster_url?: string | null
          provider_updated_at?: string | null
          released?: string | null
          runtime_min?: number | null
          score?: number | null
        }
        Relationships: []
      }
      people: {
        Row: {
          created_at: string
          fetched_at: string | null
          id: number
          image_url: string | null
          name: string
          provider_updated_at: string | null
        }
        Insert: {
          created_at?: string
          fetched_at?: string | null
          id?: never
          image_url?: string | null
          name: string
          provider_updated_at?: string | null
        }
        Update: {
          created_at?: string
          fetched_at?: string | null
          id?: never
          image_url?: string | null
          name?: string
          provider_updated_at?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          bulk_mark_specials: boolean
          calendar_token: string
          created_at: string
          display_name: string | null
          is_admin: boolean
          plan: Database["public"]["Enums"]["plan"]
          specials: string
          synopsis_mode: string
          timezone: string | null
          trial_ends_at: string | null
          user_id: string
        }
        Insert: {
          bulk_mark_specials?: boolean
          calendar_token?: string
          created_at?: string
          display_name?: string | null
          is_admin?: boolean
          plan?: Database["public"]["Enums"]["plan"]
          specials?: string
          synopsis_mode?: string
          timezone?: string | null
          trial_ends_at?: string | null
          user_id: string
        }
        Update: {
          bulk_mark_specials?: boolean
          calendar_token?: string
          created_at?: string
          display_name?: string | null
          is_admin?: boolean
          plan?: Database["public"]["Enums"]["plan"]
          specials?: string
          synopsis_mode?: string
          timezone?: string | null
          trial_ends_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      ratings: {
        Row: {
          created_at: string
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          import_job_id: number | null
          score: number
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          import_job_id?: number | null
          score: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          entity_id?: number
          entity_type?: Database["public"]["Enums"]["entity_type"]
          import_job_id?: number | null
          score?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ratings_import_job_id_user_id_fkey"
            columns: ["import_job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      seasons: {
        Row: {
          id: number
          name: string | null
          number: number
          poster_url: string | null
          series_id: number
        }
        Insert: {
          id?: never
          name?: string | null
          number: number
          poster_url?: string | null
          series_id: number
        }
        Update: {
          id?: never
          name?: string | null
          number?: number
          poster_url?: string | null
          series_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "seasons_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seasons_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      series: {
        Row: {
          backdrop_url: string | null
          created_at: string
          fetched_at: string | null
          first_aired: string | null
          genres: string[]
          id: number
          name: string
          overview: string | null
          poster_url: string | null
          provider_updated_at: string | null
          refresh_failed_at: string | null
          runtime_min: number | null
          score: number | null
          status: string | null
        }
        Insert: {
          backdrop_url?: string | null
          created_at?: string
          fetched_at?: string | null
          first_aired?: string | null
          genres?: string[]
          id?: never
          name: string
          overview?: string | null
          poster_url?: string | null
          provider_updated_at?: string | null
          refresh_failed_at?: string | null
          runtime_min?: number | null
          score?: number | null
          status?: string | null
        }
        Update: {
          backdrop_url?: string | null
          created_at?: string
          fetched_at?: string | null
          first_aired?: string | null
          genres?: string[]
          id?: never
          name?: string
          overview?: string | null
          poster_url?: string | null
          provider_updated_at?: string | null
          refresh_failed_at?: string | null
          runtime_min?: number | null
          score?: number | null
          status?: string | null
        }
        Relationships: []
      }
      sync_state: {
        Row: {
          cursor_at: string
          provider: Database["public"]["Enums"]["metadata_provider"]
          updated_at: string
        }
        Insert: {
          cursor_at: string
          provider: Database["public"]["Enums"]["metadata_provider"]
          updated_at?: string
        }
        Update: {
          cursor_at?: string
          provider?: Database["public"]["Enums"]["metadata_provider"]
          updated_at?: string
        }
        Relationships: []
      }
      watches: {
        Row: {
          created_at: string
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          id: number
          import_job_id: number | null
          user_id: string
          watched_at: string | null
        }
        Insert: {
          created_at?: string
          entity_id: number
          entity_type: Database["public"]["Enums"]["entity_type"]
          id?: never
          import_job_id?: number | null
          user_id: string
          watched_at?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: number
          entity_type?: Database["public"]["Enums"]["entity_type"]
          id?: never
          import_job_id?: number | null
          user_id?: string
          watched_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "watches_import_job_id_user_id_fkey"
            columns: ["import_job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
    }
    Views: {
      import_reconciliation: {
        Row: {
          job_id: number | null
          matched: number | null
          pending: number | null
          series_id: number | null
          series_name: string | null
          tvdb_series_id: number | null
          unmatched: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "import_watch_intents_job_id_user_id_fkey"
            columns: ["job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "import_watch_intents_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_watch_intents_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      import_waiting: {
        Row: {
          bundle: string | null
          candidates: number[] | null
          entity_id: number | null
          entity_type: Database["public"]["Enums"]["entity_type"] | null
          episode: number | null
          episode_title: string | null
          group_no: number | null
          id: number | null
          job_id: number | null
          match: string | null
          position: number | null
          season: number | null
          series_id: number | null
          title: string | null
          type: string | null
          user_id: string | null
          watched_on: string | null
          why: string | null
          year: number | null
        }
        Insert: {
          bundle?: never
          candidates?: number[] | null
          entity_id?: number | null
          entity_type?: Database["public"]["Enums"]["entity_type"] | null
          episode?: number | null
          episode_title?: string | null
          group_no?: number | null
          id?: number | null
          job_id?: number | null
          match?: string | null
          position?: number | null
          season?: number | null
          series_id?: number | null
          title?: string | null
          type?: string | null
          user_id?: string | null
          watched_on?: string | null
          why?: string | null
          year?: number | null
        }
        Update: {
          bundle?: never
          candidates?: number[] | null
          entity_id?: number | null
          entity_type?: Database["public"]["Enums"]["entity_type"] | null
          episode?: number | null
          episode_title?: string | null
          group_no?: number | null
          id?: number | null
          job_id?: number | null
          match?: string | null
          position?: number | null
          season?: number | null
          series_id?: number | null
          title?: string | null
          type?: string | null
          user_id?: string | null
          watched_on?: string | null
          why?: string | null
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "import_rows_job_id_user_id_fkey"
            columns: ["job_id", "user_id"]
            isOneToOne: false
            referencedRelation: "import_jobs"
            referencedColumns: ["id", "user_id"]
          },
          {
            foreignKeyName: "import_rows_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "import_rows_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      movies_seen: {
        Row: {
          movie_id: number | null
          name: string | null
          overview: string | null
          poster_url: string | null
          rating: number | null
          released: string | null
          runtime_min: number | null
          user_id: string | null
        }
        Relationships: []
      }
      season_progress: {
        Row: {
          aired_count: number | null
          episode_count: number | null
          runtime_min: number | null
          season_number: number | null
          seen_count: number | null
          seen_runtime_min: number | null
          series_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      series_progress: {
        Row: {
          aired_episodes: number | null
          first_aired: string | null
          followed: boolean | null
          name: string | null
          overview: string | null
          poster_url: string | null
          rating: number | null
          runtime_min: number | null
          series_id: number | null
          status: string | null
          unwatched_episodes: number | null
          user_id: string | null
          watched_episodes: number | null
        }
        Relationships: []
      }
      watch_totals: {
        Row: {
          episode_minutes: number | null
          episodes_seen: number | null
          minutes_watched: number | null
          movie_minutes: number | null
          movies_seen: number | null
          user_id: string | null
        }
        Relationships: []
      }
      watched_episodes: {
        Row: {
          episode_id: number | null
          season_number: number | null
          series_id: number | null
          user_id: string | null
          watched_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: "episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "episodes_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "series_progress"
            referencedColumns: ["series_id"]
          },
        ]
      }
      watched_releases: {
        Row: {
          decade: number | null
          genres: string[] | null
          kind: string | null
          name: string | null
          poster_url: string | null
          runtime_min: number | null
          title_id: number | null
          user_id: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      calendar_feed: { Args: { p_token: string }; Returns: Json }
      ensure_email_identity: { Args: never; Returns: undefined }
      export_user_data: { Args: never; Returns: Json }
      import_add_rows: {
        Args: { p_job_id: number; p_row_ids?: number[]; p_user_id: string }
        Returns: number
      }
      import_answer_rows: {
        Args: {
          p_add: boolean
          p_job_id: number
          p_rows: Json
          p_user_id: string
        }
        Returns: undefined
      }
      import_drop_rows: {
        Args: { p_job_id: number; p_row_ids?: number[]; p_user_id: string }
        Returns: number
      }
      import_end_matching: { Args: { p_job_id: number }; Returns: boolean }
      import_fail_group: {
        Args: { p_group_no: number; p_job_id: number; p_max: number }
        Returns: undefined
      }
      import_follow: {
        Args: { p_job_id: number; p_series_ids: number[]; p_user_id: string }
        Returns: undefined
      }
      import_inbox: { Args: { p_job_id: number }; Returns: Json }
      import_materialise_series: {
        Args: { p_job_id: number; p_series_id: number }
        Returns: Json
      }
      import_next_groups: {
        Args: { p_after: number; p_job_id: number; p_limit: number }
        Returns: {
          group_no: number
          rows: Json
        }[]
      }
      import_overview: {
        Args: never
        Returns: {
          added: number
          counts: Json
          created_at: string
          id: number
          kind: string
          source: string
          status: string
          waiting: number
        }[]
      }
      import_pending_series: {
        Args: { p_job_id: number; p_limit: number }
        Returns: {
          followed: boolean
          series_id: number
        }[]
      }
      import_save_matches: {
        Args: { p_job_id: number; p_rows: Json }
        Returns: undefined
      }
      import_set_matches: {
        Args: { p_from: string; p_job_id: number; p_rows: Json }
        Returns: undefined
      }
      import_settle: { Args: { p_job_id: number }; Returns: undefined }
      import_sweep: { Args: never; Returns: undefined }
      import_take_answers: {
        Args: {
          p_job_id: number
          p_max_rounds: number
          p_rows: Json
          p_user_id: string
        }
        Returns: number
      }
      import_undo: {
        Args: { p_job_id: number; p_user_id: string }
        Returns: boolean
      }
      invalidate_followed_series: { Args: never; Returns: number }
      mark_episodes_seen: {
        Args: { p_season_number?: number; p_series_id: number }
        Returns: undefined
      }
      rederive_providers: { Args: { p_user_id: string }; Returns: undefined }
      regenerate_calendar_token: { Args: never; Returns: string }
      release_era_titles: {
        Args: { p_decade?: number; p_genre?: string }
        Returns: {
          episodes: number
          kind: string
          minutes: number
          name: string
          poster_url: string
          title_id: number
        }[]
      }
      release_eras: {
        Args: never
        Returns: {
          decade: number
          genre: string
          minutes: number
        }[]
      }
      release_timeline: {
        Args: { p_bars?: number }
        Returns: {
          from_date: string
          minutes: number
          to_date: string
        }[]
      }
      remove_email_login: { Args: never; Returns: undefined }
      resolve_entities: {
        Args: {
          p_entities: Json
          p_provider: Database["public"]["Enums"]["metadata_provider"]
        }
        Returns: Json
      }
      resolve_entity: {
        Args: {
          p_entity_type: Database["public"]["Enums"]["entity_type"]
          p_name: string
          p_provider: Database["public"]["Enums"]["metadata_provider"]
          p_provider_id: string
        }
        Returns: number
      }
      set_title_scores: { Args: { p_scores: Json }; Returns: undefined }
      stale_followed_series: {
        Args: { p_limit: number }
        Returns: {
          id: number
          name: string
        }[]
      }
      unmark_episodes_seen: {
        Args: { p_season_number?: number; p_series_id: number }
        Returns: undefined
      }
      up_next: {
        Args: {
          p_aired: string
          p_before: boolean
          p_id: number
          p_include_watched?: boolean
          p_limit?: number
          p_rating_max?: number
          p_rating_min?: number
          p_runtime_max?: number
          p_runtime_min?: number
          p_status?: string[]
        }
        Returns: {
          aired: string
          episode_id: number
          episode_name: string
          episode_number: number
          overview: string
          poster_url: string
          runtime_min: number
          season_number: number
          series_id: number
          series_name: string
          watched: boolean
        }[]
      }
    }
    Enums: {
      credit_role: "actor" | "director" | "creator" | "writer"
      entity_type: "series" | "season" | "episode" | "movie" | "person"
      metadata_provider: "tvdb"
      plan: "comp" | "free" | "paid"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      credit_role: ["actor", "director", "creator", "writer"],
      entity_type: ["series", "season", "episode", "movie", "person"],
      metadata_provider: ["tvdb"],
      plan: ["comp", "free", "paid"],
    },
  },
} as const

