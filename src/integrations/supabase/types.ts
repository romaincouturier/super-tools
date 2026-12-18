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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      academy_newsletter_consents: {
        Row: {
          consent_text: string
          course_id: string | null
          course_title: string
          created_at: string
          email: string
          granted: boolean
          id: string
          origin: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          consent_text: string
          course_id?: string | null
          course_title: string
          created_at?: string
          email: string
          granted: boolean
          id?: string
          origin: string
          user_id?: string | null
        }
        Update: {
          consent_text?: string
          course_id?: string | null
          course_title?: string
          created_at?: string
          email?: string
          granted?: boolean
          id?: string
          origin?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "academy_newsletter_consents_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_logs: {
        Row: {
          action_type: string
          created_at: string
          details: Json | null
          id: string
          recipient_email: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          details?: Json | null
          id?: string
          recipient_email: string
          user_id?: string | null
        }
        Update: {
          action_type?: string
          created_at?: string
          details?: Json | null
          id?: string
          recipient_email?: string
          user_id?: string | null
        }
        Relationships: []
      }
      admin_documents: {
        Row: {
          analysis_status: string | null
          analyzed_at: string | null
          category: string | null
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          is_favorite: boolean
          mime_type: string | null
          source_gmail_message_id: string | null
          storage_path: string | null
          summary: string | null
          tags: string[] | null
          uploaded_at: string | null
          valid_until: string | null
          year: number | null
        }
        ComputedFields: never
        Insert: {
          analysis_status?: string | null
          analyzed_at?: string | null
          category?: string | null
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          is_favorite?: boolean
          mime_type?: string | null
          source_gmail_message_id?: string | null
          storage_path?: string | null
          summary?: string | null
          tags?: string[] | null
          uploaded_at?: string | null
          valid_until?: string | null
          year?: number | null
        }
        Update: {
          analysis_status?: string | null
          analyzed_at?: string | null
          category?: string | null
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          is_favorite?: boolean
          mime_type?: string | null
          source_gmail_message_id?: string | null
          storage_path?: string | null
          summary?: string | null
          tags?: string[] | null
          uploaded_at?: string | null
          valid_until?: string | null
          year?: number | null
        }
        Relationships: []
      }
      agent_conversations: {
        Row: {
          created_at: string
          id: string
          messages: NonNullable<Json>
          title: string | null
          total_input_tokens: number
          total_output_tokens: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          title?: string | null
          total_input_tokens?: number
          total_output_tokens?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          title?: string | null
          total_input_tokens?: number
          total_output_tokens?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      agent_embedding_cache: {
        Row: {
          created_at: string
          embedding: NonNullable<Json>
          query_hash: string
          query_text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          embedding: NonNullable<Json>
          query_hash: string
          query_text: string
        }
        Update: {
          created_at?: string
          embedding?: NonNullable<Json>
          query_hash?: string
          query_text?: string
        }
        Relationships: []
      }
      agent_feedback: {
        Row: {
          assistant_response: string
          conversation_id: string | null
          created_at: string
          id: string
          rating: string
          user_id: string
          user_prompt: string
        }
        ComputedFields: never
        Insert: {
          assistant_response: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          rating: string
          user_id: string
          user_prompt: string
        }
        Update: {
          assistant_response?: string
          conversation_id?: string | null
          created_at?: string
          id?: string
          rating?: string
          user_id?: string
          user_prompt?: string
        }
        Relationships: [
          {
            foreignKeyName: "agent_feedback_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "agent_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      agent_query_audit_log: {
        Row: {
          created_at: string
          error_message: string | null
          execution_ms: number | null
          explanation: string | null
          id: string
          query_text: string
          row_count: number | null
          success: boolean
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          execution_ms?: number | null
          explanation?: string | null
          id?: string
          query_text: string
          row_count?: number | null
          success?: boolean
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          execution_ms?: number | null
          explanation?: string | null
          id?: string
          query_text?: string
          row_count?: number | null
          success?: boolean
          user_id?: string | null
        }
        Relationships: []
      }
      agent_schema_registry: {
        Row: {
          columns: NonNullable<Json>
          created_at: string
          description: string | null
          display_order: number
          hidden_columns: string[]
          id: string
          is_queryable: boolean
          table_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          columns?: NonNullable<Json>
          created_at?: string
          description?: string | null
          display_order?: number
          hidden_columns?: string[]
          id?: string
          is_queryable?: boolean
          table_name: string
          updated_at?: string
        }
        Update: {
          columns?: NonNullable<Json>
          created_at?: string
          description?: string | null
          display_order?: number
          hidden_columns?: string[]
          id?: string
          is_queryable?: boolean
          table_name?: string
          updated_at?: string
        }
        Relationships: []
      }
      ai_brand_settings: {
        Row: {
          content: string
          id: string
          setting_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          id?: string
          setting_type: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string
          id?: string
          setting_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      api_keys: {
        Row: {
          created_at: string | null
          created_by: string | null
          expires_at: string | null
          id: string
          is_active: boolean | null
          key_hash: string
          key_prefix: string
          last_used_at: string | null
          name: string
          permissions: string[] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          key_hash: string
          key_prefix: string
          last_used_at?: string | null
          name: string
          permissions?: string[] | null
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          expires_at?: string | null
          id?: string
          is_active?: boolean | null
          key_hash?: string
          key_prefix?: string
          last_used_at?: string | null
          name?: string
          permissions?: string[] | null
        }
        Relationships: []
      }
      api_request_logs: {
        Row: {
          api_key_id: string | null
          created_at: string | null
          endpoint: string
          id: string
          ip_address: string | null
          method: string
          request_body: Json | null
          response_body: Json | null
          status_code: number | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          api_key_id?: string | null
          created_at?: string | null
          endpoint: string
          id?: string
          ip_address?: string | null
          method: string
          request_body?: Json | null
          response_body?: Json | null
          status_code?: number | null
          user_agent?: string | null
        }
        Update: {
          api_key_id?: string | null
          created_at?: string | null
          endpoint?: string
          id?: string
          ip_address?: string | null
          method?: string
          request_body?: Json | null
          response_body?: Json | null
          status_code?: number | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "api_request_logs_api_key_id_fkey"
            columns: ["api_key_id"]
            isOneToOne: false
            referencedRelation: "api_keys"
            referencedColumns: ["id"]
          },
        ]
      }
      api_usage_events: {
        Row: {
          audio_seconds: number | null
          cache_read_tokens: number
          cache_write_tokens: number
          cost_usd: number
          created_at: string
          duration_ms: number | null
          error_message: string | null
          external_id: string | null
          id: string
          input_tokens: number
          metadata: NonNullable<Json>
          model: string | null
          operation: string | null
          origin: string
          output_tokens: number
          provider: string
          status: string
          trigger_source: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          audio_seconds?: number | null
          cache_read_tokens?: number
          cache_write_tokens?: number
          cost_usd?: number
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          input_tokens?: number
          metadata?: NonNullable<Json>
          model?: string | null
          operation?: string | null
          origin: string
          output_tokens?: number
          provider: string
          status?: string
          trigger_source?: string
          user_id?: string | null
        }
        Update: {
          audio_seconds?: number | null
          cache_read_tokens?: number
          cache_write_tokens?: number
          cost_usd?: number
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          external_id?: string | null
          id?: string
          input_tokens?: number
          metadata?: NonNullable<Json>
          model?: string | null
          operation?: string | null
          origin?: string
          output_tokens?: number
          provider?: string
          status?: string
          trigger_source?: string
          user_id?: string | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          created_at: string
          description: string | null
          id: string
          setting_key: string
          setting_value: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key: string
          setting_value?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          setting_key?: string
          setting_value?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      attendance_signatures: {
        Row: {
          audit_metadata: Json | null
          created_at: string
          email_opened_at: string | null
          email_sent_at: string | null
          id: string
          ip_address: string | null
          journey_events: Json | null
          participant_id: string
          period: string
          proof_file_url: string | null
          proof_hash: string | null
          schedule_date: string
          signature_data: string | null
          signed_at: string | null
          token: string
          training_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          audit_metadata?: Json | null
          created_at?: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          participant_id: string
          period: string
          proof_file_url?: string | null
          proof_hash?: string | null
          schedule_date: string
          signature_data?: string | null
          signed_at?: string | null
          token: string
          training_id: string
          user_agent?: string | null
        }
        Update: {
          audit_metadata?: Json | null
          created_at?: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          participant_id?: string
          period?: string
          proof_file_url?: string | null
          proof_hash?: string | null
          schedule_date?: string
          signature_data?: string | null
          signed_at?: string | null
          token?: string
          training_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_signatures_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_signatures_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_question_evidence: {
        Row: {
          answer: string
          audit_run_id: string | null
          checked_at: string
          evidence_details: Json | null
          evidence_summary: string
          evidence_urls: string[]
          id: string
          indicator: number
          question_id: string
          recorded_at: string
          recorded_by: string | null
          source_label: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          audit_run_id?: string | null
          checked_at: string
          evidence_details?: Json | null
          evidence_summary: string
          evidence_urls?: string[]
          id?: string
          indicator: number
          question_id: string
          recorded_at?: string
          recorded_by?: string | null
          source_label: string
          source_type: string
        }
        Update: {
          answer?: string
          audit_run_id?: string | null
          checked_at?: string
          evidence_details?: Json | null
          evidence_summary?: string
          evidence_urls?: string[]
          id?: string
          indicator?: number
          question_id?: string
          recorded_at?: string
          recorded_by?: string | null
          source_label?: string
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_question_evidence_audit_run_id_fkey"
            columns: ["audit_run_id"]
            isOneToOne: false
            referencedRelation: "audit_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_runs: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          created_by: string | null
          facts: NonNullable<Json>
          findings: NonNullable<Json>
          finished_at: string | null
          framework_version: string
          id: string
          label: string | null
          notes: string | null
          sample_training_ids: string[]
          started_at: string
          summary_email_error: string | null
          summary_email_sent_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          facts?: NonNullable<Json>
          findings?: NonNullable<Json>
          finished_at?: string | null
          framework_version?: string
          id?: string
          label?: string | null
          notes?: string | null
          sample_training_ids?: string[]
          started_at?: string
          summary_email_error?: string | null
          summary_email_sent_at?: string | null
          updated_at?: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          facts?: NonNullable<Json>
          findings?: NonNullable<Json>
          finished_at?: string | null
          framework_version?: string
          id?: string
          label?: string | null
          notes?: string | null
          sample_training_ids?: string[]
          started_at?: string
          summary_email_error?: string | null
          summary_email_sent_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      author_onboarding_files: {
        Row: {
          created_at: string
          id: string
          invitation_id: string
          kind: string
          mime_type: string
          original_name: string | null
          sha256: string | null
          size_bytes: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitation_id: string
          kind: string
          mime_type: string
          original_name?: string | null
          sha256?: string | null
          size_bytes: number
          storage_path: string
        }
        Update: {
          created_at?: string
          id?: string
          invitation_id?: string
          kind?: string
          mime_type?: string
          original_name?: string | null
          sha256?: string | null
          size_bytes?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "author_onboarding_files_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "author_onboarding_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      author_onboarding_invitations: {
        Row: {
          author_id: string
          commission_rate: number
          created_at: string
          expires_at: string
          game_id: string
          id: string
          invitation_sent_at: string | null
          invited_by: string | null
          opened_at: string | null
          recipient_email: string
          revoked_at: string | null
          submitted_at: string | null
          token_hash: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          commission_rate?: number
          created_at?: string
          expires_at?: string
          game_id: string
          id?: string
          invitation_sent_at?: string | null
          invited_by?: string | null
          opened_at?: string | null
          recipient_email: string
          revoked_at?: string | null
          submitted_at?: string | null
          token_hash: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          commission_rate?: number
          created_at?: string
          expires_at?: string
          game_id?: string
          id?: string
          invitation_sent_at?: string | null
          invited_by?: string | null
          opened_at?: string | null
          recipient_email?: string
          revoked_at?: string | null
          submitted_at?: string | null
          token_hash?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "author_onboarding_invitations_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "game_authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "author_onboarding_invitations_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      author_onboarding_responses: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          invitation_id: string
          submitted_at: string | null
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          invitation_id: string
          submitted_at?: string | null
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          invitation_id?: string
          submitted_at?: string | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "author_onboarding_responses_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: true
            referencedRelation: "author_onboarding_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      backup_runs: {
        Row: {
          chunks_done: number
          created_at: string
          cursor_index: number
          db_finished_at: string | null
          db_status: string | null
          drive_file_ids: NonNullable<Json>
          drive_folder_id: string | null
          errors: NonNullable<Json>
          finished_at: string | null
          id: string
          last_activity_at: string
          phase: string
          run_date: string
          started_at: string
          status: string
          storage_finished_at: string | null
          storage_folder_id: string | null
          storage_status: string | null
          table_row_counts: NonNullable<Json>
          totals: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chunks_done?: number
          created_at?: string
          cursor_index?: number
          db_finished_at?: string | null
          db_status?: string | null
          drive_file_ids?: NonNullable<Json>
          drive_folder_id?: string | null
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          last_activity_at?: string
          phase?: string
          run_date?: string
          started_at?: string
          status?: string
          storage_finished_at?: string | null
          storage_folder_id?: string | null
          storage_status?: string | null
          table_row_counts?: NonNullable<Json>
          totals?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          chunks_done?: number
          created_at?: string
          cursor_index?: number
          db_finished_at?: string | null
          db_status?: string | null
          drive_file_ids?: NonNullable<Json>
          drive_folder_id?: string | null
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          last_activity_at?: string
          phase?: string
          run_date?: string
          started_at?: string
          status?: string
          storage_finished_at?: string | null
          storage_folder_id?: string | null
          storage_status?: string | null
          table_row_counts?: NonNullable<Json>
          totals?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      backup_storage_manifest: {
        Row: {
          backed_up_at: string
          bucket: string
          drive_file_id: string | null
          etag: string | null
          path: string
          size_bytes: number | null
          source_updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          bucket: string
          drive_file_id?: string | null
          etag?: string | null
          path: string
          size_bytes?: number | null
          source_updated_at?: string | null
        }
        Update: {
          backed_up_at?: string
          bucket?: string
          drive_file_id?: string | null
          etag?: string | null
          path?: string
          size_bytes?: number | null
          source_updated_at?: string | null
        }
        Relationships: []
      }
      balance_sheets: {
        Row: {
          annee: number
          created_at: string
          data: NonNullable<Json>
          extracted_at: string
          id: string
          pdf_filename: string | null
          pdf_storage_path: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          annee: number
          created_at?: string
          data: NonNullable<Json>
          extracted_at?: string
          id?: string
          pdf_filename?: string | null
          pdf_storage_path?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          annee?: number
          created_at?: string
          data?: NonNullable<Json>
          extracted_at?: string
          id?: string
          pdf_filename?: string | null
          pdf_storage_path?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      billing_plans: {
        Row: {
          created_at: string
          currency: string
          display_order: number
          features: NonNullable<Json>
          id: string
          is_active: boolean
          max_emails_per_month: number | null
          max_participants: number | null
          max_storage_mb: number | null
          max_trainings: number | null
          name: string
          price_monthly: number
          price_yearly: number | null
          slug: string
          stripe_price_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          display_order?: number
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_emails_per_month?: number | null
          max_participants?: number | null
          max_storage_mb?: number | null
          max_trainings?: number | null
          name: string
          price_monthly?: number
          price_yearly?: number | null
          slug: string
          stripe_price_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency?: string
          display_order?: number
          features?: NonNullable<Json>
          id?: string
          is_active?: boolean
          max_emails_per_month?: number | null
          max_participants?: number | null
          max_storage_mb?: number | null
          max_trainings?: number | null
          name?: string
          price_monthly?: number
          price_yearly?: number | null
          slug?: string
          stripe_price_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      book_albums: {
        Row: {
          cover_url: string | null
          created_at: string
          description: string | null
          id: string
          sort_order: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cover_url?: string | null
          created_at?: string
          description?: string | null
          id?: string
          sort_order?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      book_analysis_control: {
        Row: {
          id: boolean
          lease_id: string | null
          lease_until: string | null
          pause_reason: string | null
          resume_after: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          lease_id?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          resume_after?: string | null
        }
        Update: {
          id?: boolean
          lease_id?: string | null
          lease_until?: string | null
          pause_reason?: string | null
          resume_after?: string | null
        }
        Relationships: []
      }
      book_analysis_jobs: {
        Row: {
          created_at: string
          error_message: string | null
          finished_at: string | null
          mode: string
          production_id: string
          requested_by: string | null
          run_id: string | null
          snapshot: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          mode?: string
          production_id: string
          requested_by?: string | null
          run_id?: string | null
          snapshot?: Json | null
          status?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          finished_at?: string | null
          mode?: string
          production_id?: string
          requested_by?: string | null
          run_id?: string | null
          snapshot?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_analysis_jobs_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: true
            referencedRelation: "book_productions"
            referencedColumns: ["id"]
          },
        ]
      }
      book_analytics_events: {
        Row: {
          event_type: string
          id: string
          link_id: string
          production_id: string | null
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          event_type: string
          id?: string
          link_id: string
          production_id?: string | null
          viewed_at?: string
        }
        Update: {
          event_type?: string
          id?: string
          link_id?: string
          production_id?: string | null
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_analytics_events_link_id_fkey"
            columns: ["link_id"]
            isOneToOne: false
            referencedRelation: "book_share_links"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_analytics_events_production_id_fkey"
            columns: ["production_id"]
            isOneToOne: false
            referencedRelation: "book_productions"
            referencedColumns: ["id"]
          },
        ]
      }
      book_productions: {
        Row: {
          album_id: string
          created_at: string
          exif_date: string | null
          exif_height: number | null
          exif_width: number | null
          file_type: string
          file_url: string
          id: string
          notes: string | null
          original_filename: string | null
          sort_order: number
          source_media_id: string | null
          tags: string[]
          thumbnail_url: string | null
          title: string
          title_manual: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          created_at?: string
          exif_date?: string | null
          exif_height?: number | null
          exif_width?: number | null
          file_type: string
          file_url: string
          id?: string
          notes?: string | null
          original_filename?: string | null
          sort_order?: number
          source_media_id?: string | null
          tags?: string[]
          thumbnail_url?: string | null
          title: string
          title_manual?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          album_id?: string
          created_at?: string
          exif_date?: string | null
          exif_height?: number | null
          exif_width?: number | null
          file_type?: string
          file_url?: string
          id?: string
          notes?: string | null
          original_filename?: string | null
          sort_order?: number
          source_media_id?: string | null
          tags?: string[]
          thumbnail_url?: string | null
          title?: string
          title_manual?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_productions_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "book_albums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "book_productions_source_media_id_fkey"
            columns: ["source_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
        ]
      }
      book_profiles: {
        Row: {
          bio: string | null
          created_at: string
          id: string
          photo_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          id?: string
          photo_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bio?: string | null
          created_at?: string
          id?: string
          photo_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      book_share_links: {
        Row: {
          album_id: string
          created_at: string
          id: string
          prospect_name: string
          revoked_at: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          album_id: string
          created_at?: string
          id?: string
          prospect_name: string
          revoked_at?: string | null
          token?: string
          user_id: string
        }
        Update: {
          album_id?: string
          created_at?: string
          id?: string
          prospect_name?: string
          revoked_at?: string | null
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "book_share_links_album_id_fkey"
            columns: ["album_id"]
            isOneToOne: false
            referencedRelation: "book_albums"
            referencedColumns: ["id"]
          },
        ]
      }
      bpf_reports: {
        Row: {
          annee: number
          bilan_comptable_pdf_url: string | null
          charges_achats_prestations: number | null
          charges_salaires_formateurs: number | null
          charges_total: number | null
          chiffre_affaires_global: number | null
          created_at: string | null
          id: string
          notes: string | null
          produits_ligne1: number | null
          produits_ligne10: number | null
          produits_ligne11: number | null
          produits_ligne3: number | null
          produits_ligne4: number | null
          produits_ligne5: number | null
          produits_ligne6: number | null
          produits_ligne7: number | null
          produits_ligne8: number | null
          produits_ligne9: number | null
          produits_opco_a: number | null
          produits_opco_b: number | null
          produits_opco_c: number | null
          produits_opco_d: number | null
          produits_opco_e: number | null
          produits_opco_f: number | null
          produits_opco_g: number | null
          produits_opco_h: number | null
          updated_at: string | null
          use_auto_calculation: boolean | null
        }
        ComputedFields: never
        Insert: {
          annee: number
          bilan_comptable_pdf_url?: string | null
          charges_achats_prestations?: number | null
          charges_salaires_formateurs?: number | null
          charges_total?: number | null
          chiffre_affaires_global?: number | null
          created_at?: string | null
          id?: string
          notes?: string | null
          produits_ligne1?: number | null
          produits_ligne10?: number | null
          produits_ligne11?: number | null
          produits_ligne3?: number | null
          produits_ligne4?: number | null
          produits_ligne5?: number | null
          produits_ligne6?: number | null
          produits_ligne7?: number | null
          produits_ligne8?: number | null
          produits_ligne9?: number | null
          produits_opco_a?: number | null
          produits_opco_b?: number | null
          produits_opco_c?: number | null
          produits_opco_d?: number | null
          produits_opco_e?: number | null
          produits_opco_f?: number | null
          produits_opco_g?: number | null
          produits_opco_h?: number | null
          updated_at?: string | null
          use_auto_calculation?: boolean | null
        }
        Update: {
          annee?: number
          bilan_comptable_pdf_url?: string | null
          charges_achats_prestations?: number | null
          charges_salaires_formateurs?: number | null
          charges_total?: number | null
          chiffre_affaires_global?: number | null
          created_at?: string | null
          id?: string
          notes?: string | null
          produits_ligne1?: number | null
          produits_ligne10?: number | null
          produits_ligne11?: number | null
          produits_ligne3?: number | null
          produits_ligne4?: number | null
          produits_ligne5?: number | null
          produits_ligne6?: number | null
          produits_ligne7?: number | null
          produits_ligne8?: number | null
          produits_ligne9?: number | null
          produits_opco_a?: number | null
          produits_opco_b?: number | null
          produits_opco_c?: number | null
          produits_opco_d?: number | null
          produits_opco_e?: number | null
          produits_opco_f?: number | null
          produits_opco_g?: number | null
          produits_opco_h?: number | null
          updated_at?: string | null
          use_auto_calculation?: boolean | null
        }
        Relationships: []
      }
      breakeven_scenarios: {
        Row: {
          avg_unit_price: number
          created_at: string
          fixed_costs: number
          id: string
          monthly_units: number
          name: string
          notes: string | null
          updated_at: string
          user_id: string
          variable_cost_rate: number
        }
        ComputedFields: never
        Insert: {
          avg_unit_price?: number
          created_at?: string
          fixed_costs?: number
          id?: string
          monthly_units?: number
          name: string
          notes?: string | null
          updated_at?: string
          user_id: string
          variable_cost_rate?: number
        }
        Update: {
          avg_unit_price?: number
          created_at?: string
          fixed_costs?: number
          id?: string
          monthly_units?: number
          name?: string
          notes?: string | null
          updated_at?: string
          user_id?: string
          variable_cost_rate?: number
        }
        Relationships: []
      }
      brevo_list_syncs: {
        Row: {
          alerted_at: string | null
          attempts: number
          course_id: string | null
          created_at: string
          detail: string | null
          done_at: string | null
          email: string
          id: string
          last_attempt_at: string | null
          last_error: string | null
          list_id: number
          reason: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string | null
          attempts?: number
          course_id?: string | null
          created_at?: string
          detail?: string | null
          done_at?: string | null
          email: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          list_id: number
          reason: string
          status?: string
          updated_at?: string
        }
        Update: {
          alerted_at?: string | null
          attempts?: number
          course_id?: string | null
          created_at?: string
          detail?: string | null
          done_at?: string | null
          email?: string
          id?: string
          last_attempt_at?: string | null
          last_error?: string | null
          list_id?: number
          reason?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "brevo_list_syncs_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      cashflow_forecast: {
        Row: {
          amount: number
          category: string
          created_at: string
          id: string
          is_recurring: boolean
          month: string
          notes: string | null
          source: string
          source_ref: string | null
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category: string
          created_at?: string
          id?: string
          is_recurring?: boolean
          month: string
          notes?: string | null
          source?: string
          source_ref?: string | null
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          id?: string
          is_recurring?: boolean
          month?: string
          notes?: string | null
          source?: string
          source_ref?: string | null
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chatbot_conversations: {
        Row: {
          answer: string
          created_at: string | null
          feedback: string | null
          id: string
          question: string
          sources: string[] | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string | null
          feedback?: string | null
          id?: string
          question: string
          sources?: string[] | null
          user_id?: string | null
        }
        Update: {
          answer?: string
          created_at?: string | null
          feedback?: string | null
          id?: string
          question?: string
          sources?: string[] | null
          user_id?: string | null
        }
        Relationships: []
      }
      chatbot_knowledge_base: {
        Row: {
          category: string
          content: string
          created_at: string | null
          id: string
          is_active: boolean | null
          keywords: string[] | null
          priority: number | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          priority?: number | null
          title: string
          updated_at?: string | null
        }
        Update: {
          category?: string
          content?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          keywords?: string[] | null
          priority?: number | null
          title?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      checklist_template_items: {
        Row: {
          created_at: string
          day_offset: number
          id: string
          label: string
          legacy_field: string | null
          notify_days_before: number | null
          position: number
          template_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_offset?: number
          id?: string
          label: string
          legacy_field?: string | null
          notify_days_before?: number | null
          position?: number
          template_id: string
        }
        Update: {
          created_at?: string
          day_offset?: number
          id?: string
          label?: string
          legacy_field?: string | null
          notify_days_before?: number | null
          position?: number
          template_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "checklist_template_items_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "checklist_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      checklist_templates: {
        Row: {
          created_at: string
          entity_type: string | null
          id: string
          is_global: boolean
          name: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_type?: string | null
          id?: string
          is_global?: boolean
          name: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          entity_type?: string | null
          id?: string
          is_global?: boolean
          name?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checklist_templates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_pearls: {
        Row: {
          archived: boolean
          author_company: string | null
          author_name: string | null
          created_at: string
          created_by: string | null
          gmail_thread_id: string | null
          id: string
          image_path: string | null
          is_anonymous: boolean
          is_positive: boolean
          legacy_notion_id: string | null
          message: string
          message_fr: string | null
          mission_id: string | null
          pearl_date: string
          pearl_time: string | null
          source: string
          title: string | null
          training_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          author_company?: string | null
          author_name?: string | null
          created_at?: string
          created_by?: string | null
          gmail_thread_id?: string | null
          id?: string
          image_path?: string | null
          is_anonymous?: boolean
          is_positive?: boolean
          legacy_notion_id?: string | null
          message: string
          message_fr?: string | null
          mission_id?: string | null
          pearl_date?: string
          pearl_time?: string | null
          source?: string
          title?: string | null
          training_id?: string | null
          updated_at?: string
        }
        Update: {
          archived?: boolean
          author_company?: string | null
          author_name?: string | null
          created_at?: string
          created_by?: string | null
          gmail_thread_id?: string | null
          id?: string
          image_path?: string | null
          is_anonymous?: boolean
          is_positive?: boolean
          legacy_notion_id?: string | null
          message?: string
          message_fr?: string | null
          mission_id?: string | null
          pearl_date?: string
          pearl_time?: string | null
          source?: string
          title?: string | null
          training_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_pearls_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_pearls_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      coaching_bookings: {
        Row: {
          confirmed_at: string | null
          created_at: string
          duration_minutes: number | null
          id: string
          instructor_notes: string | null
          learner_notes: string | null
          meeting_url: string | null
          participant_id: string
          requested_date: string
          status: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          instructor_notes?: string | null
          learner_notes?: string | null
          meeting_url?: string | null
          participant_id: string
          requested_date: string
          status?: string
          training_id: string
          updated_at?: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          instructor_notes?: string | null
          learner_notes?: string | null
          meeting_url?: string | null
          participant_id?: string
          requested_date?: string
          status?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaching_bookings_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_bookings_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      coaching_summaries: {
        Row: {
          action_items: Json | null
          booking_id: string | null
          created_at: string
          created_by: string | null
          generated_by: string | null
          id: string
          key_topics: Json | null
          participant_id: string | null
          summary_text: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          action_items?: Json | null
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          generated_by?: string | null
          id?: string
          key_topics?: Json | null
          participant_id?: string | null
          summary_text: string
          training_id: string
        }
        Update: {
          action_items?: Json | null
          booking_id?: string | null
          created_at?: string
          created_by?: string | null
          generated_by?: string | null
          id?: string
          key_topics?: Json | null
          participant_id?: string | null
          summary_text?: string
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coaching_summaries_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "coaching_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_summaries_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaching_summaries_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_coach_contexts: {
        Row: {
          content: string
          context_type: string
          created_at: string
          created_by: string | null
          id: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          content?: string
          context_type: string
          created_at?: string
          created_by?: string | null
          id?: string
          updated_at?: string
          year: number
        }
        Update: {
          content?: string
          context_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      community_read_state: {
        Row: {
          last_seen_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_seen_at?: string
          user_id: string
        }
        Update: {
          last_seen_at?: string
          user_id?: string
        }
        Relationships: []
      }
      community_themes: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      content_cards: {
        Row: {
          card_type: string
          column_id: string
          created_at: string
          created_by: string | null
          deadline: string | null
          description: string | null
          display_order: number
          emoji: string | null
          id: string
          image_url: string | null
          org_id: string | null
          pdf_name: string | null
          pdf_url: string | null
          tags: Json | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          card_type?: string
          column_id: string
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          description?: string | null
          display_order?: number
          emoji?: string | null
          id?: string
          image_url?: string | null
          org_id?: string | null
          pdf_name?: string | null
          pdf_url?: string | null
          tags?: Json | null
          title: string
          updated_at?: string
        }
        Update: {
          card_type?: string
          column_id?: string
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          description?: string | null
          display_order?: number
          emoji?: string | null
          id?: string
          image_url?: string | null
          org_id?: string | null
          pdf_name?: string | null
          pdf_url?: string | null
          tags?: Json | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_cards_column_id_fkey"
            columns: ["column_id"]
            isOneToOne: false
            referencedRelation: "content_columns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_cards_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      content_columns: {
        Row: {
          assigned_user_ids: string[]
          created_at: string
          created_by: string | null
          display_order: number
          id: string
          is_system: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_ids?: string[]
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          is_system?: boolean
          name: string
        }
        Update: {
          assigned_user_ids?: string[]
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          is_system?: boolean
          name?: string
        }
        Relationships: []
      }
      content_notifications: {
        Row: {
          card_id: string | null
          created_at: string
          id: string
          message: string
          read_at: string | null
          reference_id: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id?: string | null
          created_at?: string
          id?: string
          message: string
          read_at?: string | null
          reference_id: string
          type: Database["public"]["Enums"]["notification_type"]
          user_id: string
        }
        Update: {
          card_id?: string | null
          created_at?: string
          id?: string
          message?: string
          read_at?: string | null
          reference_id?: string
          type?: Database["public"]["Enums"]["notification_type"]
          user_id?: string
        }
        Relationships: []
      }
      content_reviews: {
        Row: {
          card_id: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          external_url: string | null
          general_opinion: string | null
          id: string
          reminder_sent_at: string | null
          reviewer_email: string | null
          reviewer_id: string
          status: Database["public"]["Enums"]["review_status"]
        }
        ComputedFields: never
        Insert: {
          card_id: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          external_url?: string | null
          general_opinion?: string | null
          id?: string
          reminder_sent_at?: string | null
          reviewer_email?: string | null
          reviewer_id: string
          status?: Database["public"]["Enums"]["review_status"]
        }
        Update: {
          card_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          external_url?: string | null
          general_opinion?: string | null
          id?: string
          reminder_sent_at?: string | null
          reviewer_email?: string | null
          reviewer_id?: string
          status?: Database["public"]["Enums"]["review_status"]
        }
        Relationships: [
          {
            foreignKeyName: "content_reviews_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "content_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      convention_signatures: {
        Row: {
          audit_metadata: Json | null
          client_name: string
          confirmation_email_sent_at: string | null
          created_at: string
          email_opened_at: string | null
          email_sent_at: string | null
          expires_at: string | null
          formation_name: string
          id: string
          ip_address: string | null
          journey_events: Json | null
          pdf_hash: string | null
          pdf_url: string
          proof_file_url: string | null
          proof_hash: string | null
          recipient_email: string
          recipient_name: string | null
          signature_data: string | null
          signed_at: string | null
          signed_pdf_url: string | null
          status: string
          token: string
          training_id: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          audit_metadata?: Json | null
          client_name: string
          confirmation_email_sent_at?: string | null
          created_at?: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          formation_name: string
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          pdf_hash?: string | null
          pdf_url: string
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email: string
          recipient_name?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          status?: string
          token: string
          training_id: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          audit_metadata?: Json | null
          client_name?: string
          confirmation_email_sent_at?: string | null
          created_at?: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          formation_name?: string
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          pdf_hash?: string | null
          pdf_url?: string
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email?: string
          recipient_name?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          status?: string
          token?: string
          training_id?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "convention_signatures_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      course_community_themes: {
        Row: {
          course_id: string
          created_at: string
          theme_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          theme_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          theme_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_community_themes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_community_themes_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "community_themes"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_activity_log: {
        Row: {
          action_type: string
          actor_email: string
          card_id: string
          created_at: string
          id: string
          metadata: Json | null
          new_value: string | null
          old_value: string | null
        }
        ComputedFields: never
        Insert: {
          action_type: string
          actor_email: string
          card_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          action_type?: string
          actor_email?: string
          card_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_activity_log_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_attachments: {
        Row: {
          card_id: string
          created_at: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
        }
        Update: {
          card_id?: string
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_attachments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_card_emails: {
        Row: {
          attachment_names: string[] | null
          attachment_paths: string[] | null
          body_html: string
          card_id: string
          click_count: number
          clicked_at: string | null
          delivered_at: string | null
          delivery_status: string
          id: string
          open_count: number
          opened_at: string | null
          recipient_email: string
          resend_email_id: string | null
          sender_email: string
          sent_at: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          attachment_names?: string[] | null
          attachment_paths?: string[] | null
          body_html: string
          card_id: string
          click_count?: number
          clicked_at?: string | null
          delivered_at?: string | null
          delivery_status?: string
          id?: string
          open_count?: number
          opened_at?: string | null
          recipient_email: string
          resend_email_id?: string | null
          sender_email: string
          sent_at?: string
          subject: string
        }
        Update: {
          attachment_names?: string[] | null
          attachment_paths?: string[] | null
          body_html?: string
          card_id?: string
          click_count?: number
          clicked_at?: string | null
          delivered_at?: string | null
          delivery_status?: string
          id?: string
          open_count?: number
          opened_at?: string | null
          recipient_email?: string
          resend_email_id?: string | null
          sender_email?: string
          sent_at?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_card_emails_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_card_tags: {
        Row: {
          card_id: string
          created_at: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          tag_id: string
        }
        Update: {
          card_id?: string
          created_at?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_card_tags_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_card_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "crm_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_card_transcripts: {
        Row: {
          card_id: string
          created_at: string
          created_by: string | null
          id: string
          transcript_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          transcript_id: string
        }
        Update: {
          card_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          transcript_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_card_transcripts_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_card_transcripts_transcript_id_fkey"
            columns: ["transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_cards: {
        Row: {
          acquisition_source: string | null
          address: string | null
          assigned_to: string | null
          brief_questions: Json | null
          city: string | null
          column_id: string
          company: string | null
          confidence_score: number | null
          country: string | null
          created_at: string
          description_html: string | null
          email: string | null
          emoji: string | null
          estimated_value: number | null
          expected_close_date: string | null
          first_name: string | null
          gender: string | null
          id: string
          last_name: string | null
          linked_mission_id: string | null
          linkedin_url: string | null
          loss_reason: string | null
          loss_reason_detail: string | null
          lost_at: string | null
          next_action_done: boolean | null
          next_action_text: string | null
          next_action_type: string | null
          org_id: string | null
          phone: string | null
          phone_2: string | null
          position: number
          postal_code: string | null
          quote_url: string | null
          raw_input: string | null
          sales_status: string
          service_type: string | null
          siren: string | null
          source_metadata: NonNullable<Json>
          status_operational: string
          title: string
          updated_at: string
          waiting_next_action_date: string | null
          waiting_next_action_text: string | null
          website_url: string | null
          won_at: string | null
        }
        ComputedFields: never
        Insert: {
          acquisition_source?: string | null
          address?: string | null
          assigned_to?: string | null
          brief_questions?: Json | null
          city?: string | null
          column_id: string
          company?: string | null
          confidence_score?: number | null
          country?: string | null
          created_at?: string
          description_html?: string | null
          email?: string | null
          emoji?: string | null
          estimated_value?: number | null
          expected_close_date?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          last_name?: string | null
          linked_mission_id?: string | null
          linkedin_url?: string | null
          loss_reason?: string | null
          loss_reason_detail?: string | null
          lost_at?: string | null
          next_action_done?: boolean | null
          next_action_text?: string | null
          next_action_type?: string | null
          org_id?: string | null
          phone?: string | null
          phone_2?: string | null
          position?: number
          postal_code?: string | null
          quote_url?: string | null
          raw_input?: string | null
          sales_status?: string
          service_type?: string | null
          siren?: string | null
          source_metadata?: NonNullable<Json>
          status_operational?: string
          title: string
          updated_at?: string
          waiting_next_action_date?: string | null
          waiting_next_action_text?: string | null
          website_url?: string | null
          won_at?: string | null
        }
        Update: {
          acquisition_source?: string | null
          address?: string | null
          assigned_to?: string | null
          brief_questions?: Json | null
          city?: string | null
          column_id?: string
          company?: string | null
          confidence_score?: number | null
          country?: string | null
          created_at?: string
          description_html?: string | null
          email?: string | null
          emoji?: string | null
          estimated_value?: number | null
          expected_close_date?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string
          last_name?: string | null
          linked_mission_id?: string | null
          linkedin_url?: string | null
          loss_reason?: string | null
          loss_reason_detail?: string | null
          lost_at?: string | null
          next_action_done?: boolean | null
          next_action_text?: string | null
          next_action_type?: string | null
          org_id?: string | null
          phone?: string | null
          phone_2?: string | null
          position?: number
          postal_code?: string | null
          quote_url?: string | null
          raw_input?: string | null
          sales_status?: string
          service_type?: string | null
          siren?: string | null
          source_metadata?: NonNullable<Json>
          status_operational?: string
          title?: string
          updated_at?: string
          waiting_next_action_date?: string | null
          waiting_next_action_text?: string | null
          website_url?: string | null
          won_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "crm_cards_column_id_fkey"
            columns: ["column_id"]
            isOneToOne: false
            referencedRelation: "crm_columns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crm_cards_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_columns: {
        Row: {
          created_at: string
          id: string
          is_archived: boolean
          name: string
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_archived?: boolean
          name: string
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_archived?: boolean
          name?: string
          position?: number
          updated_at?: string
        }
        Relationships: []
      }
      crm_comments: {
        Row: {
          author_email: string
          card_id: string
          content: string
          created_at: string
          id: string
          import_key: string | null
          is_deleted: boolean
        }
        ComputedFields: never
        Insert: {
          author_email: string
          card_id: string
          content: string
          created_at?: string
          id?: string
          import_key?: string | null
          is_deleted?: boolean
        }
        Update: {
          author_email?: string
          card_id?: string
          content?: string
          created_at?: string
          id?: string
          import_key?: string | null
          is_deleted?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "crm_comments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_revenue_targets: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          period_start: string
          period_type: string
          target_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          period_start: string
          period_type: string
          target_amount?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          period_start?: string
          period_type?: string
          target_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      crm_scheduled_emails: {
        Row: {
          attachments: Json | null
          body_html: string
          card_id: string
          created_at: string | null
          error_message: string | null
          id: string
          recipient_email: string
          scheduled_at: string
          sender_email: string
          sent_at: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          attachments?: Json | null
          body_html: string
          card_id: string
          created_at?: string | null
          error_message?: string | null
          id?: string
          recipient_email: string
          scheduled_at: string
          sender_email: string
          sent_at?: string | null
          status?: string
          subject: string
        }
        Update: {
          attachments?: Json | null
          body_html?: string
          card_id?: string
          created_at?: string | null
          error_message?: string | null
          id?: string
          recipient_email?: string
          scheduled_at?: string
          sender_email?: string
          sent_at?: string | null
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_scheduled_emails_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_settings: {
        Row: {
          created_at: string
          id: string
          setting_key: string
          setting_value: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          setting_key: string
          setting_value?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          setting_key?: string
          setting_value?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      crm_tags: {
        Row: {
          category: string | null
          color: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          color?: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          category?: string | null
          color?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      daily_action_analytics: {
        Row: {
          action_date: string
          auto_completed_count: number
          category_stats: Json | null
          completed_count: number
          created_at: string
          id: string
          manual_completed_count: number
          total_actions: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_date: string
          auto_completed_count?: number
          category_stats?: Json | null
          completed_count?: number
          created_at?: string
          id?: string
          manual_completed_count?: number
          total_actions?: number
          user_id: string
        }
        Update: {
          action_date?: string
          auto_completed_count?: number
          category_stats?: Json | null
          completed_count?: number
          created_at?: string
          id?: string
          manual_completed_count?: number
          total_actions?: number
          user_id?: string
        }
        Relationships: []
      }
      daily_actions: {
        Row: {
          action_date: string
          auto_completed: boolean
          category: string
          completed_at: string | null
          created_at: string
          description: string | null
          entity_id: string | null
          entity_type: string | null
          id: string
          is_completed: boolean
          link: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_date?: string
          auto_completed?: boolean
          category: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_completed?: boolean
          link?: string | null
          title: string
          user_id: string
        }
        Update: {
          action_date?: string
          auto_completed?: boolean
          category?: string
          completed_at?: string | null
          created_at?: string
          description?: string | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_completed?: boolean
          link?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      db_size_snapshots: {
        Row: {
          created_at: string
          id: string
          snapshot_date: string
          table_sizes: Json | null
          total_size_bytes: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          snapshot_date?: string
          table_sizes?: Json | null
          total_size_bytes: number
        }
        Update: {
          created_at?: string
          id?: string
          snapshot_date?: string
          table_sizes?: Json | null
          total_size_bytes?: number
        }
        Relationships: []
      }
      deposit_reaction_tokens: {
        Row: {
          created_at: string
          deposit_id: string
          expires_at: string
          token: string
          trainer_email: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deposit_id: string
          expires_at: string
          token: string
          trainer_email: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          deposit_id?: string
          expires_at?: string
          token?: string
          trainer_email?: string
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deposit_reaction_tokens_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposit_reaction_tokens_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      devis_order_counters: {
        Row: {
          last_value: number
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          year: number
        }
        Update: {
          last_value?: number
          year?: number
        }
        Relationships: []
      }
      devis_signatures: {
        Row: {
          activity_log_id: string
          audit_metadata: Json | null
          client_name: string
          created_at: string
          crm_card_id: string | null
          devis_type: string
          email_opened_at: string | null
          email_sent_at: string | null
          expires_at: string | null
          formation_name: string
          id: string
          ip_address: string | null
          journey_events: Json | null
          pdf_url: string
          proof_file_url: string | null
          proof_hash: string | null
          recipient_email: string
          recipient_name: string | null
          signature_data: string | null
          signed_at: string | null
          signed_pdf_url: string | null
          status: string
          token: string
          total_amount_ht: number | null
          training_id: string | null
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          activity_log_id: string
          audit_metadata?: Json | null
          client_name: string
          created_at?: string
          crm_card_id?: string | null
          devis_type: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          formation_name: string
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          pdf_url: string
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email: string
          recipient_name?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          status?: string
          token: string
          total_amount_ht?: number | null
          training_id?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          activity_log_id?: string
          audit_metadata?: Json | null
          client_name?: string
          created_at?: string
          crm_card_id?: string | null
          devis_type?: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          formation_name?: string
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          pdf_url?: string
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email?: string
          recipient_name?: string | null
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          status?: string
          token?: string
          total_amount_ht?: number | null
          training_id?: string | null
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devis_signatures_activity_log_id_fkey"
            columns: ["activity_log_id"]
            isOneToOne: false
            referencedRelation: "activity_logs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devis_signatures_crm_card_id_fkey"
            columns: ["crm_card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devis_signatures_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      distribution_contract_counters: {
        Row: {
          last_value: number
          year: number
        }
        ComputedFields: never
        Insert: {
          last_value?: number
          year: number
        }
        Update: {
          last_value?: number
          year?: number
        }
        Relationships: []
      }
      distribution_contract_signatures: {
        Row: {
          audit_metadata: Json | null
          author_id: string
          confirmation_email_sent_at: string | null
          contrat_reference: string
          created_at: string
          delegate_token_hash: string | null
          delegated_at: string | null
          delegated_by_email: string | null
          delegated_by_name: string | null
          email_sent_at: string | null
          expires_at: string
          game_id: string
          game_name: string | null
          id: string
          invitation_id: string
          ip_address: string | null
          journey_events: Json | null
          last_reminder_at: string | null
          original_recipient_email: string | null
          original_recipient_name: string | null
          otp_attempts: number
          otp_expires_at: string | null
          otp_hash: string | null
          otp_last_sent_at: string | null
          otp_sent_count: number
          otp_verified_at: string | null
          payload: NonNullable<Json>
          pdf_document_id: string | null
          pdf_hash: string | null
          pdf_url: string | null
          proof_file_url: string | null
          proof_hash: string | null
          recipient_email: string
          recipient_name: string | null
          reminder_count: number
          signature_data: string | null
          signed_at: string | null
          signed_pdf_hash: string | null
          signed_pdf_url: string | null
          signer_role: string | null
          status: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          audit_metadata?: Json | null
          author_id: string
          confirmation_email_sent_at?: string | null
          contrat_reference: string
          created_at?: string
          delegate_token_hash?: string | null
          delegated_at?: string | null
          delegated_by_email?: string | null
          delegated_by_name?: string | null
          email_sent_at?: string | null
          expires_at?: string
          game_id: string
          game_name?: string | null
          id?: string
          invitation_id: string
          ip_address?: string | null
          journey_events?: Json | null
          last_reminder_at?: string | null
          original_recipient_email?: string | null
          original_recipient_name?: string | null
          otp_attempts?: number
          otp_expires_at?: string | null
          otp_hash?: string | null
          otp_last_sent_at?: string | null
          otp_sent_count?: number
          otp_verified_at?: string | null
          payload?: NonNullable<Json>
          pdf_document_id?: string | null
          pdf_hash?: string | null
          pdf_url?: string | null
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email: string
          recipient_name?: string | null
          reminder_count?: number
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_hash?: string | null
          signed_pdf_url?: string | null
          signer_role?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          audit_metadata?: Json | null
          author_id?: string
          confirmation_email_sent_at?: string | null
          contrat_reference?: string
          created_at?: string
          delegate_token_hash?: string | null
          delegated_at?: string | null
          delegated_by_email?: string | null
          delegated_by_name?: string | null
          email_sent_at?: string | null
          expires_at?: string
          game_id?: string
          game_name?: string | null
          id?: string
          invitation_id?: string
          ip_address?: string | null
          journey_events?: Json | null
          last_reminder_at?: string | null
          original_recipient_email?: string | null
          original_recipient_name?: string | null
          otp_attempts?: number
          otp_expires_at?: string | null
          otp_hash?: string | null
          otp_last_sent_at?: string | null
          otp_sent_count?: number
          otp_verified_at?: string | null
          payload?: NonNullable<Json>
          pdf_document_id?: string | null
          pdf_hash?: string | null
          pdf_url?: string | null
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email?: string
          recipient_name?: string | null
          reminder_count?: number
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_hash?: string | null
          signed_pdf_url?: string | null
          signer_role?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "distribution_contract_signatures_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "game_authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "distribution_contract_signatures_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "distribution_contract_signatures_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: false
            referencedRelation: "author_onboarding_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      document_embeddings: {
        Row: {
          chunk_index: number
          content: string
          created_at: string
          embedding: string | null
          id: string
          metadata: NonNullable<Json>
          source_date: string | null
          source_id: string
          source_title: string | null
          source_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chunk_index?: number
          content: string
          created_at?: string
          embedding?: string | null
          id?: string
          metadata?: NonNullable<Json>
          source_date?: string | null
          source_id: string
          source_title?: string | null
          source_type: string
          updated_at?: string
        }
        Update: {
          chunk_index?: number
          content?: string
          created_at?: string
          embedding?: string | null
          id?: string
          metadata?: NonNullable<Json>
          source_date?: string | null
          source_id?: string
          source_title?: string | null
          source_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      edge_function_health: {
        Row: {
          checked_at: string
          function_name: string
          id: string
          response_time_ms: number
          status: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          function_name: string
          id?: string
          response_time_ms?: number
          status?: string
        }
        Update: {
          checked_at?: string
          function_name?: string
          id?: string
          response_time_ms?: number
          status?: string
        }
        Relationships: []
      }
      editorial_recommendations: {
        Row: {
          action_recommandee: string
          action_secondaire: string | null
          besoin_cible: string
          card_id: string | null
          cibles: string[]
          contenus_existants_proches: NonNullable<Json>
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          decision_reason: string | null
          donnees_performance: NonNullable<Json>
          embedding: string | null
          format_recommande: string | null
          id: string
          justification: string
          model: string | null
          niveau_couverture: string | null
          niveau_demande: string | null
          prochaine_etape: string | null
          risque_redondance: string | null
          score_besoin: number | null
          score_commercial: number | null
          score_creativite: number | null
          score_priorite: number | null
          score_seo: number | null
          sensible: boolean
          signal_count: number
          signal_text: string
          source_type: string
          status: string
          theme_id: string | null
          titre_provisoire: string
          training_id: string | null
          transcript_id: string | null
          type_besoin: string | null
          univers: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action_recommandee?: string
          action_secondaire?: string | null
          besoin_cible?: string
          card_id?: string | null
          cibles?: string[]
          contenus_existants_proches?: NonNullable<Json>
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          decision_reason?: string | null
          donnees_performance?: NonNullable<Json>
          embedding?: string | null
          format_recommande?: string | null
          id?: string
          justification?: string
          model?: string | null
          niveau_couverture?: string | null
          niveau_demande?: string | null
          prochaine_etape?: string | null
          risque_redondance?: string | null
          score_besoin?: number | null
          score_commercial?: number | null
          score_creativite?: number | null
          score_priorite?: number | null
          score_seo?: number | null
          sensible?: boolean
          signal_count?: number
          signal_text?: string
          source_type: string
          status?: string
          theme_id?: string | null
          titre_provisoire?: string
          training_id?: string | null
          transcript_id?: string | null
          type_besoin?: string | null
          univers?: string | null
          updated_at?: string
        }
        Update: {
          action_recommandee?: string
          action_secondaire?: string | null
          besoin_cible?: string
          card_id?: string | null
          cibles?: string[]
          contenus_existants_proches?: NonNullable<Json>
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          decision_reason?: string | null
          donnees_performance?: NonNullable<Json>
          embedding?: string | null
          format_recommande?: string | null
          id?: string
          justification?: string
          model?: string | null
          niveau_couverture?: string | null
          niveau_demande?: string | null
          prochaine_etape?: string | null
          risque_redondance?: string | null
          score_besoin?: number | null
          score_commercial?: number | null
          score_creativite?: number | null
          score_priorite?: number | null
          score_seo?: number | null
          sensible?: boolean
          signal_count?: number
          signal_text?: string
          source_type?: string
          status?: string
          theme_id?: string | null
          titre_provisoire?: string
          training_id?: string | null
          transcript_id?: string | null
          type_besoin?: string | null
          univers?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "editorial_recommendations_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "content_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "editorial_recommendations_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "editorial_themes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "editorial_recommendations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "editorial_recommendations_transcript_id_fkey"
            columns: ["transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      editorial_theme_sources: {
        Row: {
          created_at: string
          id: string
          label: string
          signal_text: string
          source_id: string
          source_type: string
          theme_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string
          signal_text?: string
          source_id: string
          source_type: string
          theme_id: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          signal_text?: string
          source_id?: string
          source_type?: string
          theme_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "editorial_theme_sources_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "editorial_themes"
            referencedColumns: ["id"]
          },
        ]
      }
      editorial_themes: {
        Row: {
          created_at: string
          embedding: string | null
          id: string
          label: string
          last_reinforced_at: string
          recommendation_id: string | null
          signal_count: number
          univers: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          embedding?: string | null
          id?: string
          label?: string
          last_reinforced_at?: string
          recommendation_id?: string | null
          signal_count?: number
          univers?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          embedding?: string | null
          id?: string
          label?: string
          last_reinforced_at?: string
          recommendation_id?: string | null
          signal_count?: number
          univers?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "editorial_themes_recommendation_id_fkey"
            columns: ["recommendation_id"]
            isOneToOne: false
            referencedRelation: "editorial_recommendations"
            referencedColumns: ["id"]
          },
        ]
      }
      elementor_webhook_inbox: {
        Row: {
          card_id: string | null
          error_message: string | null
          id: string
          processed_at: string | null
          received_at: string
          status: string
          submission: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          card_id?: string | null
          error_message?: string | null
          id?: string
          processed_at?: string | null
          received_at?: string
          status?: string
          submission: NonNullable<Json>
        }
        Update: {
          card_id?: string | null
          error_message?: string | null
          id?: string
          processed_at?: string | null
          received_at?: string
          status?: string
          submission?: NonNullable<Json>
        }
        Relationships: []
      }
      email_snippets: {
        Row: {
          category: string | null
          content: string
          created_at: string | null
          id: string
          name: string
          position: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          content: string
          created_at?: string | null
          id?: string
          name: string
          position?: number | null
          updated_at?: string | null
        }
        Update: {
          category?: string | null
          content?: string
          created_at?: string | null
          id?: string
          name?: string
          position?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      email_templates: {
        Row: {
          created_at: string
          html_content: string
          id: string
          improvement_count: number
          is_default: boolean
          last_improved_at: string | null
          subject: string
          template_name: string
          template_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          html_content: string
          id?: string
          improvement_count?: number
          is_default?: boolean
          last_improved_at?: string | null
          subject: string
          template_name: string
          template_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          html_content?: string
          id?: string
          improvement_count?: number
          is_default?: boolean
          last_improved_at?: string | null
          subject?: string
          template_name?: string
          template_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      evaluation_analyses: {
        Row: {
          created_at: string
          created_by: string | null
          evaluations_count: number
          id: string
          recommendations: NonNullable<Json>
          strengths: NonNullable<Json>
          summary: string | null
          training_id: string
          weaknesses: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          evaluations_count?: number
          id?: string
          recommendations?: NonNullable<Json>
          strengths?: NonNullable<Json>
          summary?: string | null
          training_id: string
          weaknesses?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          evaluations_count?: number
          id?: string
          recommendations?: NonNullable<Json>
          strengths?: NonNullable<Json>
          summary?: string | null
          training_id?: string
          weaknesses?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_analyses_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      event_documents: {
        Row: {
          created_at: string
          event_id: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          mime_type: string | null
          storage_path: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          mime_type?: string | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string
          event_id?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          mime_type?: string | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_documents_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_media: {
        Row: {
          created_at: string
          created_by: string | null
          event_id: string
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          mime_type: string | null
          position: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          event_id: string
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          mime_type?: string | null
          position?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_id?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          mime_type?: string | null
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_media_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_shares: {
        Row: {
          event_id: string
          id: string
          recipient_email: string
          recipient_name: string | null
          shared_at: string
          shared_by: string | null
        }
        ComputedFields: never
        Insert: {
          event_id: string
          id?: string
          recipient_email: string
          recipient_name?: string | null
          shared_at?: string
          shared_by?: string | null
        }
        Update: {
          event_id?: string
          id?: string
          recipient_email?: string
          recipient_name?: string | null
          shared_at?: string
          shared_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_shares_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_transcripts: {
        Row: {
          created_at: string
          created_by: string | null
          event_id: string
          id: string
          transcript_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          event_id: string
          id?: string
          transcript_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_id?: string
          id?: string
          transcript_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_transcripts_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_transcripts_transcript_id_fkey"
            columns: ["transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          assigned_to: string | null
          cancellation_reason: string | null
          cfp_deadline: string | null
          cfp_submitted_at: string | null
          cfp_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          event_date: string
          event_end_time: string | null
          event_time: string | null
          event_type: string
          event_url: string | null
          hotel_booked: boolean | null
          id: string
          location: string | null
          location_type: string
          notes: string | null
          org_id: string | null
          private_group_url: string | null
          restaurant_booked: boolean | null
          room_rental_booked: boolean | null
          status: string
          summary_notes: string | null
          title: string
          train_booked: boolean | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          cancellation_reason?: string | null
          cfp_deadline?: string | null
          cfp_submitted_at?: string | null
          cfp_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date: string
          event_end_time?: string | null
          event_time?: string | null
          event_type?: string
          event_url?: string | null
          hotel_booked?: boolean | null
          id?: string
          location?: string | null
          location_type?: string
          notes?: string | null
          org_id?: string | null
          private_group_url?: string | null
          restaurant_booked?: boolean | null
          room_rental_booked?: boolean | null
          status?: string
          summary_notes?: string | null
          title: string
          train_booked?: boolean | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          cancellation_reason?: string | null
          cfp_deadline?: string | null
          cfp_submitted_at?: string | null
          cfp_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          event_date?: string
          event_end_time?: string | null
          event_time?: string | null
          event_type?: string
          event_url?: string | null
          hotel_booked?: boolean | null
          id?: string
          location?: string | null
          location_type?: string
          notes?: string | null
          org_id?: string | null
          private_group_url?: string | null
          restaurant_booked?: boolean | null
          room_rental_booked?: boolean | null
          status?: string
          summary_notes?: string | null
          title?: string
          train_booked?: boolean | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      execution_attestations: {
        Row: {
          amount_ht: number | null
          certification_text: string
          client_address: string | null
          client_name: string | null
          content_hash: string | null
          created_at: string
          created_by: string | null
          days_count: number | null
          device_info: Json | null
          email_sent_at: string | null
          end_date: string | null
          expires_at: string | null
          free_text: string | null
          id: string
          ip_address: string | null
          is_public_entity: boolean
          journey_events: NonNullable<Json>
          link_validity_days: number
          location: string | null
          mission_id: string | null
          participants_count: number | null
          provider_address: string | null
          provider_name: string | null
          provider_nda: string | null
          provider_siren: string | null
          public_contract_reference: string | null
          public_entity_name: string | null
          refusal_reason: string | null
          refused_at: string | null
          sent_at: string | null
          signature_image: string | null
          signed_at: string | null
          signed_pdf_hash: string | null
          signed_pdf_path: string | null
          signed_signer_function: string | null
          signed_signer_name: string | null
          signer_email: string | null
          signer_function: string | null
          signer_name: string | null
          source_type: string
          start_date: string | null
          status: string
          subject: string | null
          token_hash: string | null
          training_id: string | null
          updated_at: string
          updated_by: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          amount_ht?: number | null
          certification_text?: string
          client_address?: string | null
          client_name?: string | null
          content_hash?: string | null
          created_at?: string
          created_by?: string | null
          days_count?: number | null
          device_info?: Json | null
          email_sent_at?: string | null
          end_date?: string | null
          expires_at?: string | null
          free_text?: string | null
          id?: string
          ip_address?: string | null
          is_public_entity?: boolean
          journey_events?: NonNullable<Json>
          link_validity_days?: number
          location?: string | null
          mission_id?: string | null
          participants_count?: number | null
          provider_address?: string | null
          provider_name?: string | null
          provider_nda?: string | null
          provider_siren?: string | null
          public_contract_reference?: string | null
          public_entity_name?: string | null
          refusal_reason?: string | null
          refused_at?: string | null
          sent_at?: string | null
          signature_image?: string | null
          signed_at?: string | null
          signed_pdf_hash?: string | null
          signed_pdf_path?: string | null
          signed_signer_function?: string | null
          signed_signer_name?: string | null
          signer_email?: string | null
          signer_function?: string | null
          signer_name?: string | null
          source_type: string
          start_date?: string | null
          status?: string
          subject?: string | null
          token_hash?: string | null
          training_id?: string | null
          updated_at?: string
          updated_by?: string | null
          user_agent?: string | null
        }
        Update: {
          amount_ht?: number | null
          certification_text?: string
          client_address?: string | null
          client_name?: string | null
          content_hash?: string | null
          created_at?: string
          created_by?: string | null
          days_count?: number | null
          device_info?: Json | null
          email_sent_at?: string | null
          end_date?: string | null
          expires_at?: string | null
          free_text?: string | null
          id?: string
          ip_address?: string | null
          is_public_entity?: boolean
          journey_events?: NonNullable<Json>
          link_validity_days?: number
          location?: string | null
          mission_id?: string | null
          participants_count?: number | null
          provider_address?: string | null
          provider_name?: string | null
          provider_nda?: string | null
          provider_siren?: string | null
          public_contract_reference?: string | null
          public_entity_name?: string | null
          refusal_reason?: string | null
          refused_at?: string | null
          sent_at?: string | null
          signature_image?: string | null
          signed_at?: string | null
          signed_pdf_hash?: string | null
          signed_pdf_path?: string | null
          signed_signer_function?: string | null
          signed_signer_name?: string | null
          signer_email?: string | null
          signer_function?: string | null
          signer_name?: string | null
          source_type?: string
          start_date?: string | null
          status?: string
          subject?: string | null
          token_hash?: string | null
          training_id?: string | null
          updated_at?: string
          updated_by?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "execution_attestations_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "execution_attestations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      failed_emails: {
        Row: {
          created_at: string | null
          email_type: string | null
          error_message: string | null
          html_content: string
          id: string
          last_retry_at: string | null
          original_sent_at: string | null
          participant_id: string | null
          recipient_email: string
          retry_count: number | null
          status: string | null
          subject: string
          training_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email_type?: string | null
          error_message?: string | null
          html_content: string
          id?: string
          last_retry_at?: string | null
          original_sent_at?: string | null
          participant_id?: string | null
          recipient_email: string
          retry_count?: number | null
          status?: string | null
          subject: string
          training_id?: string | null
        }
        Update: {
          created_at?: string | null
          email_type?: string | null
          error_message?: string | null
          html_content?: string
          id?: string
          last_retry_at?: string | null
          original_sent_at?: string | null
          participant_id?: string | null
          recipient_email?: string
          retry_count?: number | null
          status?: string | null
          subject?: string
          training_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "failed_emails_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "failed_emails_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      faq_items: {
        Row: {
          answer: string
          created_at: string
          id: string
          is_active: boolean
          position: number
          question: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string
          id?: string
          is_active?: boolean
          position?: number
          question: string
          updated_at?: string
        }
        Update: {
          answer?: string
          created_at?: string
          id?: string
          is_active?: boolean
          position?: number
          question?: string
          updated_at?: string
        }
        Relationships: []
      }
      feature_usage: {
        Row: {
          created_at: string
          feature_category: string
          feature_name: string
          id: string
          metadata: Json | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          feature_category: string
          feature_name: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          feature_category?: string
          feature_name?: string
          id?: string
          metadata?: Json | null
          user_id?: string | null
        }
        Relationships: []
      }
      formation_configs: {
        Row: {
          access_delay: string | null
          accessibility_terms: string | null
          available_formulas: string[] | null
          code_specialite_nsf: string | null
          created_at: string
          description: string | null
          display_order: number
          duree_heures: number
          elearning_access_email_content: string | null
          expertise: string | null
          format_formation: string | null
          formation_name: string
          funding_terms: string | null
          id: string
          is_active: boolean
          is_default: boolean
          is_featured: boolean
          is_permanent: boolean
          label_specialite_nsf: string | null
          learndash_course_id: number | null
          no_prerequisites: boolean
          objectives: string[] | null
          org_id: string | null
          prerequisites: string[] | null
          prix: number
          programme_url: string | null
          recognition_type: string | null
          required_equipment: string | null
          supertilt_link: string | null
          supports_url: string | null
          updated_at: string
          woocommerce_product_id: number | null
        }
        ComputedFields: never
        Insert: {
          access_delay?: string | null
          accessibility_terms?: string | null
          available_formulas?: string[] | null
          code_specialite_nsf?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          duree_heures?: number
          elearning_access_email_content?: string | null
          expertise?: string | null
          format_formation?: string | null
          formation_name: string
          funding_terms?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_featured?: boolean
          is_permanent?: boolean
          label_specialite_nsf?: string | null
          learndash_course_id?: number | null
          no_prerequisites?: boolean
          objectives?: string[] | null
          org_id?: string | null
          prerequisites?: string[] | null
          prix?: number
          programme_url?: string | null
          recognition_type?: string | null
          required_equipment?: string | null
          supertilt_link?: string | null
          supports_url?: string | null
          updated_at?: string
          woocommerce_product_id?: number | null
        }
        Update: {
          access_delay?: string | null
          accessibility_terms?: string | null
          available_formulas?: string[] | null
          code_specialite_nsf?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          duree_heures?: number
          elearning_access_email_content?: string | null
          expertise?: string | null
          format_formation?: string | null
          formation_name?: string
          funding_terms?: string | null
          id?: string
          is_active?: boolean
          is_default?: boolean
          is_featured?: boolean
          is_permanent?: boolean
          label_specialite_nsf?: string | null
          learndash_course_id?: number | null
          no_prerequisites?: boolean
          objectives?: string[] | null
          org_id?: string | null
          prerequisites?: string[] | null
          prix?: number
          programme_url?: string | null
          recognition_type?: string | null
          required_equipment?: string | null
          supertilt_link?: string | null
          supports_url?: string | null
          updated_at?: string
          woocommerce_product_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "formation_configs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      formation_dates: {
        Row: {
          created_at: string
          date_label: string
          id: string
          is_default: boolean
          is_permanent: boolean
          location: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_label: string
          id?: string
          is_default?: boolean
          is_permanent?: boolean
          location?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_label?: string
          id?: string
          is_default?: boolean
          is_permanent?: boolean
          location?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      formation_formulas: {
        Row: {
          coaching_sessions_count: number
          created_at: string
          display_order: number
          duree_heures: number | null
          elearning_access_email_content: string | null
          formation_config_id: string
          id: string
          learndash_course_id: number | null
          name: string
          prix: number | null
          supports_url: string | null
          updated_at: string
          woocommerce_product_id: number | null
        }
        ComputedFields: never
        Insert: {
          coaching_sessions_count?: number
          created_at?: string
          display_order?: number
          duree_heures?: number | null
          elearning_access_email_content?: string | null
          formation_config_id: string
          id?: string
          learndash_course_id?: number | null
          name: string
          prix?: number | null
          supports_url?: string | null
          updated_at?: string
          woocommerce_product_id?: number | null
        }
        Update: {
          coaching_sessions_count?: number
          created_at?: string
          display_order?: number
          duree_heures?: number | null
          elearning_access_email_content?: string | null
          formation_config_id?: string
          id?: string
          learndash_course_id?: number | null
          name?: string
          prix?: number | null
          supports_url?: string | null
          updated_at?: string
          woocommerce_product_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "formation_formulas_formation_config_id_fkey"
            columns: ["formation_config_id"]
            isOneToOne: false
            referencedRelation: "formation_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      formulaire_rate_limits: {
        Row: {
          id: string
          ip_address: string
          requested_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          ip_address: string
          requested_at?: string
        }
        Update: {
          id?: string
          ip_address?: string
          requested_at?: string
        }
        Relationships: []
      }
      game_authors: {
        Row: {
          company: string | null
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          last_name: string | null
          legal_name: string | null
          legal_rep_name: string | null
          name: string
          notes: string | null
          onboarding_status: string | null
          phone: string | null
          postal_address: string | null
          royalty_rate: number
          secondary_email: string | null
          siren: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          legal_name?: string | null
          legal_rep_name?: string | null
          name: string
          notes?: string | null
          onboarding_status?: string | null
          phone?: string | null
          postal_address?: string | null
          royalty_rate?: number
          secondary_email?: string | null
          siren?: string | null
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          legal_name?: string | null
          legal_rep_name?: string | null
          name?: string
          notes?: string | null
          onboarding_status?: string | null
          phone?: string | null
          postal_address?: string | null
          royalty_rate?: number
          secondary_email?: string | null
          siren?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      game_expenses: {
        Row: {
          amount_ht: number | null
          amount_ttc: number | null
          comment: string | null
          created_at: string
          description: string | null
          expense_date: string
          expense_type: string
          game_id: string
          id: string
          purchased_by: string | null
          quantity: number
          supplier: string | null
          supplier_url: string | null
          updated_at: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          amount_ht?: number | null
          amount_ttc?: number | null
          comment?: string | null
          created_at?: string
          description?: string | null
          expense_date: string
          expense_type?: string
          game_id: string
          id?: string
          purchased_by?: string | null
          quantity?: number
          supplier?: string | null
          supplier_url?: string | null
          updated_at?: string
          vat_rate?: number
        }
        Update: {
          amount_ht?: number | null
          amount_ttc?: number | null
          comment?: string | null
          created_at?: string
          description?: string | null
          expense_date?: string
          expense_type?: string
          game_id?: string
          id?: string
          purchased_by?: string | null
          quantity?: number
          supplier?: string | null
          supplier_url?: string | null
          updated_at?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_expenses_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_price_options: {
        Row: {
          created_at: string
          display_order: number
          game_id: string
          id: string
          label: string
          offer_type: string
          prix: number
          updated_at: string
          woocommerce_variation_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          game_id: string
          id?: string
          label?: string
          offer_type: string
          prix?: number
          updated_at?: string
          woocommerce_variation_id?: number | null
        }
        Update: {
          created_at?: string
          display_order?: number
          game_id?: string
          id?: string
          label?: string
          offer_type?: string
          prix?: number
          updated_at?: string
          woocommerce_variation_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "game_price_options_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_quote_defaults: {
        Row: {
          amount: number
          key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      game_restock_action_files: {
        Row: {
          action_id: string
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          mime_type: string | null
        }
        ComputedFields: never
        Insert: {
          action_id: string
          created_at?: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          mime_type?: string | null
        }
        Update: {
          action_id?: string
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          mime_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_restock_action_files_action_id_fkey"
            columns: ["action_id"]
            isOneToOne: false
            referencedRelation: "game_restock_actions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_restock_actions: {
        Row: {
          created_at: string
          game_id: string
          id: string
          instructions: string | null
          label: string
          position: number
          unit_price_ht: number | null
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_id: string
          id?: string
          instructions?: string | null
          label: string
          position?: number
          unit_price_ht?: number | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          created_at?: string
          game_id?: string
          id?: string
          instructions?: string | null
          label?: string
          position?: number
          unit_price_ht?: number | null
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_restock_actions_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_restock_items: {
        Row: {
          completed_at: string | null
          created_at: string
          estimated_delivery_date: string | null
          final_cost_ht: number | null
          final_cost_ttc: number | null
          id: string
          instructions: string | null
          label: string
          position: number
          restock_id: string
          status: string
          template_action_id: string | null
          unit_price_ht: number | null
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          estimated_delivery_date?: string | null
          final_cost_ht?: number | null
          final_cost_ttc?: number | null
          id?: string
          instructions?: string | null
          label: string
          position?: number
          restock_id: string
          status?: string
          template_action_id?: string | null
          unit_price_ht?: number | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          estimated_delivery_date?: string | null
          final_cost_ht?: number | null
          final_cost_ttc?: number | null
          id?: string
          instructions?: string | null
          label?: string
          position?: number
          restock_id?: string
          status?: string
          template_action_id?: string | null
          unit_price_ht?: number | null
          updated_at?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_restock_items_restock_id_fkey"
            columns: ["restock_id"]
            isOneToOne: false
            referencedRelation: "game_restocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_restock_items_template_action_id_fkey"
            columns: ["template_action_id"]
            isOneToOne: false
            referencedRelation: "game_restock_actions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_restocks: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string | null
          game_id: string
          id: string
          notes: string | null
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          game_id: string
          id?: string
          notes?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          game_id?: string
          id?: string
          notes?: string | null
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_restocks_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      game_sales: {
        Row: {
          amount_ht: number | null
          bank_fees: number | null
          created_at: string
          currency: string
          customer_email: string | null
          customer_name: string | null
          game_id: string | null
          id: string
          net_amount: number | null
          quantity: number
          raw_order: Json | null
          royalty_amount: number
          sale_date: string
          status: string
          total_amount: number
          unit_price: number
          vat_amount: number | null
          woocommerce_order_id: string
        }
        ComputedFields: never
        Insert: {
          amount_ht?: number | null
          bank_fees?: number | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          game_id?: string | null
          id?: string
          net_amount?: number | null
          quantity?: number
          raw_order?: Json | null
          royalty_amount?: number
          sale_date: string
          status?: string
          total_amount?: number
          unit_price?: number
          vat_amount?: number | null
          woocommerce_order_id: string
        }
        Update: {
          amount_ht?: number | null
          bank_fees?: number | null
          created_at?: string
          currency?: string
          customer_email?: string | null
          customer_name?: string | null
          game_id?: string | null
          id?: string
          net_amount?: number | null
          quantity?: number
          raw_order?: Json | null
          royalty_amount?: number
          sale_date?: string
          status?: string
          total_amount?: number
          unit_price?: number
          vat_amount?: number | null
          woocommerce_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_sales_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          author_id: string | null
          bilan_url: string | null
          commission_fixed: number | null
          commission_formula: string | null
          commission_rate: number | null
          commission_type: string | null
          cost_price: number | null
          cover_url: string | null
          created_at: string
          credits: string | null
          current_stock: number | null
          custom_message: string | null
          description: string | null
          game_type: string
          id: string
          include_stripe_fees: boolean
          is_partner: boolean
          location_contract_url: string | null
          location_duree_jours: number | null
          location_duree_libelle: string | null
          location_enabled: boolean
          location_prix_remplacement: number | null
          location_tarif_ht: number | null
          location_tarif_retard_mois: number | null
          location_variation_id: number | null
          logo_url: string | null
          min_stock: number | null
          onboarding_status: string | null
          package_dimensions: string | null
          partner_email: string | null
          partner_name: string | null
          pdfmonkey_template_id: string | null
          photo_paths: string[]
          pitch: string | null
          processing_instructions: string | null
          proposed_price_ht: number | null
          restock_contact_email: string | null
          restock_items: string | null
          restock_supplier_urls: string | null
          restock_threshold: number | null
          secondary_author_email: string | null
          shipping_delay: string | null
          shipping_fee: number | null
          signed_contract_path: string | null
          signed_contract_uploaded_at: string | null
          status: string
          stock: number
          title: string
          updated_at: string
          video_url: string | null
          weight_g: number | null
          woocommerce_product_id: number | null
          woocommerce_product_url: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          bilan_url?: string | null
          commission_fixed?: number | null
          commission_formula?: string | null
          commission_rate?: number | null
          commission_type?: string | null
          cost_price?: number | null
          cover_url?: string | null
          created_at?: string
          credits?: string | null
          current_stock?: number | null
          custom_message?: string | null
          description?: string | null
          game_type?: string
          id?: string
          include_stripe_fees?: boolean
          is_partner?: boolean
          location_contract_url?: string | null
          location_duree_jours?: number | null
          location_duree_libelle?: string | null
          location_enabled?: boolean
          location_prix_remplacement?: number | null
          location_tarif_ht?: number | null
          location_tarif_retard_mois?: number | null
          location_variation_id?: number | null
          logo_url?: string | null
          min_stock?: number | null
          onboarding_status?: string | null
          package_dimensions?: string | null
          partner_email?: string | null
          partner_name?: string | null
          pdfmonkey_template_id?: string | null
          photo_paths?: string[]
          pitch?: string | null
          processing_instructions?: string | null
          proposed_price_ht?: number | null
          restock_contact_email?: string | null
          restock_items?: string | null
          restock_supplier_urls?: string | null
          restock_threshold?: number | null
          secondary_author_email?: string | null
          shipping_delay?: string | null
          shipping_fee?: number | null
          signed_contract_path?: string | null
          signed_contract_uploaded_at?: string | null
          status?: string
          stock?: number
          title: string
          updated_at?: string
          video_url?: string | null
          weight_g?: number | null
          woocommerce_product_id?: number | null
          woocommerce_product_url?: string | null
        }
        Update: {
          author_id?: string | null
          bilan_url?: string | null
          commission_fixed?: number | null
          commission_formula?: string | null
          commission_rate?: number | null
          commission_type?: string | null
          cost_price?: number | null
          cover_url?: string | null
          created_at?: string
          credits?: string | null
          current_stock?: number | null
          custom_message?: string | null
          description?: string | null
          game_type?: string
          id?: string
          include_stripe_fees?: boolean
          is_partner?: boolean
          location_contract_url?: string | null
          location_duree_jours?: number | null
          location_duree_libelle?: string | null
          location_enabled?: boolean
          location_prix_remplacement?: number | null
          location_tarif_ht?: number | null
          location_tarif_retard_mois?: number | null
          location_variation_id?: number | null
          logo_url?: string | null
          min_stock?: number | null
          onboarding_status?: string | null
          package_dimensions?: string | null
          partner_email?: string | null
          partner_name?: string | null
          pdfmonkey_template_id?: string | null
          photo_paths?: string[]
          pitch?: string | null
          processing_instructions?: string | null
          proposed_price_ht?: number | null
          restock_contact_email?: string | null
          restock_items?: string | null
          restock_supplier_urls?: string | null
          restock_threshold?: number | null
          secondary_author_email?: string | null
          shipping_delay?: string | null
          shipping_fee?: number | null
          signed_contract_path?: string | null
          signed_contract_uploaded_at?: string | null
          status?: string
          stock?: number
          title?: string
          updated_at?: string
          video_url?: string | null
          weight_g?: number | null
          woocommerce_product_id?: number | null
          woocommerce_product_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "games_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "game_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      google_calendar_tokens: {
        Row: {
          access_token: string
          created_at: string
          id: string
          refresh_token: string
          token_expires_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          id?: string
          refresh_token: string
          token_expires_at: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          id?: string
          refresh_token?: string
          token_expires_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_drive_tokens: {
        Row: {
          access_token: string
          access_token_encrypted: string | null
          created_at: string
          id: string
          refresh_token: string
          refresh_token_encrypted: string | null
          token_expires_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          access_token_encrypted?: string | null
          created_at?: string
          id?: string
          refresh_token: string
          refresh_token_encrypted?: string | null
          token_expires_at: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          access_token_encrypted?: string | null
          created_at?: string
          id?: string
          refresh_token?: string
          refresh_token_encrypted?: string | null
          token_expires_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      google_tokens: {
        Row: {
          access_token: string
          created_at: string
          id: string
          refresh_token: string | null
          token_expires_at: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token: string
          created_at?: string
          id?: string
          refresh_token?: string | null
          token_expires_at: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_token?: string
          created_at?: string
          id?: string
          refresh_token?: string | null
          token_expires_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      group_matching_configs: {
        Row: {
          created_at: string
          group_size: number
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_size?: number
          id?: string
          post_id: string
        }
        Update: {
          created_at?: string
          group_size?: number
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_matching_configs_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_matching_configs_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      group_matching_groups: {
        Row: {
          created_at: string
          email_sent_at: string | null
          id: string
          post_id: string
          wave: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_sent_at?: string | null
          id?: string
          post_id: string
          wave?: number
        }
        Update: {
          created_at?: string
          email_sent_at?: string | null
          id?: string
          post_id?: string
          wave?: number
        }
        Relationships: [
          {
            foreignKeyName: "group_matching_groups_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_matching_groups_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      group_matching_members: {
        Row: {
          created_at: string
          group_id: string
          id: string
          learner_email: string
          registration_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          learner_email: string
          registration_id: string
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          learner_email?: string
          registration_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_matching_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "group_matching_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_matching_members_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "group_matching_registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      group_matching_registrations: {
        Row: {
          created_at: string
          id: string
          learner_email: string
          post_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          learner_email: string
          post_id: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          learner_email?: string
          post_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_matching_registrations_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_matching_registrations_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      gsc_metrics_daily: {
        Row: {
          clicks: number
          ctr: number
          date: string
          dimension: string
          id: string
          impressions: number
          key_1: string
          key_2: string
          position: number
          search_type: string
          site_url: string
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          clicks?: number
          ctr?: number
          date: string
          dimension: string
          id?: string
          impressions?: number
          key_1?: string
          key_2?: string
          position?: number
          search_type?: string
          site_url: string
          synced_at?: string
        }
        Update: {
          clicks?: number
          ctr?: number
          date?: string
          dimension?: string
          id?: string
          impressions?: number
          key_1?: string
          key_2?: string
          position?: number
          search_type?: string
          site_url?: string
          synced_at?: string
        }
        Relationships: []
      }
      gsc_sitemaps: {
        Row: {
          contents: Json | null
          errors: number
          id: string
          is_pending: boolean
          is_sitemaps_index: boolean
          last_downloaded: string | null
          last_submitted: string | null
          path: string
          site_url: string
          synced_at: string
          type: string | null
          warnings: number
        }
        ComputedFields: never
        Insert: {
          contents?: Json | null
          errors?: number
          id?: string
          is_pending?: boolean
          is_sitemaps_index?: boolean
          last_downloaded?: string | null
          last_submitted?: string | null
          path: string
          site_url: string
          synced_at?: string
          type?: string | null
          warnings?: number
        }
        Update: {
          contents?: Json | null
          errors?: number
          id?: string
          is_pending?: boolean
          is_sitemaps_index?: boolean
          last_downloaded?: string | null
          last_submitted?: string | null
          path?: string
          site_url?: string
          synced_at?: string
          type?: string | null
          warnings?: number
        }
        Relationships: []
      }
      gsc_url_inspections: {
        Row: {
          coverage_state: string | null
          crawled_as: string | null
          error: string | null
          google_canonical: string | null
          id: string
          indexing_state: string | null
          inspected_at: string
          last_crawl_time: string | null
          page_fetch_state: string | null
          referring_urls: string[]
          rich_result_issues: Json | null
          rich_result_types: string[]
          rich_results_verdict: string | null
          robots_txt_state: string | null
          site_url: string
          sitemaps: string[]
          url: string
          user_canonical: string | null
          verdict: string | null
        }
        ComputedFields: never
        Insert: {
          coverage_state?: string | null
          crawled_as?: string | null
          error?: string | null
          google_canonical?: string | null
          id?: string
          indexing_state?: string | null
          inspected_at?: string
          last_crawl_time?: string | null
          page_fetch_state?: string | null
          referring_urls?: string[]
          rich_result_issues?: Json | null
          rich_result_types?: string[]
          rich_results_verdict?: string | null
          robots_txt_state?: string | null
          site_url: string
          sitemaps?: string[]
          url: string
          user_canonical?: string | null
          verdict?: string | null
        }
        Update: {
          coverage_state?: string | null
          crawled_as?: string | null
          error?: string | null
          google_canonical?: string | null
          id?: string
          indexing_state?: string | null
          inspected_at?: string
          last_crawl_time?: string | null
          page_fetch_state?: string | null
          referring_urls?: string[]
          rich_result_issues?: Json | null
          rich_result_types?: string[]
          rich_results_verdict?: string | null
          robots_txt_state?: string | null
          site_url?: string
          sitemaps?: string[]
          url?: string
          user_canonical?: string | null
          verdict?: string | null
        }
        Relationships: []
      }
      handicap_partners: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          email: string | null
          handicap_type: string
          id: string
          is_active: boolean
          last_contact_date: string | null
          notes: string | null
          organisation: string
          phone: string | null
          updated_at: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          handicap_type?: string
          id?: string
          is_active?: boolean
          last_contact_date?: string | null
          notes?: string | null
          organisation: string
          phone?: string | null
          updated_at?: string
          url?: string | null
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          handicap_type?: string
          id?: string
          is_active?: boolean
          last_contact_date?: string | null
          notes?: string | null
          organisation?: string
          phone?: string | null
          updated_at?: string
          url?: string | null
        }
        Relationships: []
      }
      idea_votes: {
        Row: {
          created_at: string
          idea_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          idea_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          idea_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "idea_votes_idea_id_fkey"
            columns: ["idea_id"]
            isOneToOne: false
            referencedRelation: "ideas"
            referencedColumns: ["id"]
          },
        ]
      }
      ideas: {
        Row: {
          ai_category: string | null
          ai_effort: string | null
          ai_enriched_at: string | null
          ai_impact: string | null
          ai_summary: string | null
          created_at: string
          created_by: string | null
          description: string | null
          embedding: string | null
          id: string
          image_url: string | null
          org_id: string | null
          promoted_to_improvement_id: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_category?: string | null
          ai_effort?: string | null
          ai_enriched_at?: string | null
          ai_impact?: string | null
          ai_summary?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          embedding?: string | null
          id?: string
          image_url?: string | null
          org_id?: string | null
          promoted_to_improvement_id?: string | null
          status?: string
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          ai_category?: string | null
          ai_effort?: string | null
          ai_enriched_at?: string | null
          ai_impact?: string | null
          ai_summary?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          embedding?: string | null
          id?: string
          image_url?: string | null
          org_id?: string | null
          promoted_to_improvement_id?: string | null
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ideas_promoted_to_improvement_id_fkey"
            columns: ["promoted_to_improvement_id"]
            isOneToOne: false
            referencedRelation: "improvements"
            referencedColumns: ["id"]
          },
        ]
      }
      identity_resolution_log: {
        Row: {
          email_hash: string
          id: string
          ip_address: string
          resolved_at: string
          state: string
        }
        ComputedFields: never
        Insert: {
          email_hash: string
          id?: string
          ip_address?: string
          resolved_at?: string
          state: string
        }
        Update: {
          email_hash?: string
          id?: string
          ip_address?: string
          resolved_at?: string
          state?: string
        }
        Relationships: []
      }
      improvements: {
        Row: {
          category: string
          completed_at: string | null
          created_at: string
          created_by: string | null
          deadline: string | null
          description: string
          id: string
          org_id: string | null
          priority: string | null
          responsible: string | null
          source_analysis_id: string | null
          source_description: string | null
          source_id: string | null
          source_type: string | null
          status: string
          title: string
          training_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          description: string
          id?: string
          org_id?: string | null
          priority?: string | null
          responsible?: string | null
          source_analysis_id?: string | null
          source_description?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          title: string
          training_id?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          deadline?: string | null
          description?: string
          id?: string
          org_id?: string | null
          priority?: string | null
          responsible?: string | null
          source_analysis_id?: string | null
          source_description?: string | null
          source_id?: string | null
          source_type?: string | null
          status?: string
          title?: string
          training_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "improvements_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "improvements_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      inbound_emails: {
        Row: {
          attachments: Json | null
          bcc: string[] | null
          cc: string[] | null
          created_at: string | null
          from_email: string
          from_name: string | null
          headers: Json | null
          html_body: string | null
          id: string
          linked_participant_id: string | null
          linked_training_id: string | null
          message_id: string | null
          notes: string | null
          processed_at: string | null
          received_at: string | null
          reply_to: string | null
          status: string | null
          subject: string | null
          text_body: string | null
          to_email: string
        }
        ComputedFields: never
        Insert: {
          attachments?: Json | null
          bcc?: string[] | null
          cc?: string[] | null
          created_at?: string | null
          from_email: string
          from_name?: string | null
          headers?: Json | null
          html_body?: string | null
          id?: string
          linked_participant_id?: string | null
          linked_training_id?: string | null
          message_id?: string | null
          notes?: string | null
          processed_at?: string | null
          received_at?: string | null
          reply_to?: string | null
          status?: string | null
          subject?: string | null
          text_body?: string | null
          to_email: string
        }
        Update: {
          attachments?: Json | null
          bcc?: string[] | null
          cc?: string[] | null
          created_at?: string | null
          from_email?: string
          from_name?: string | null
          headers?: Json | null
          html_body?: string | null
          id?: string
          linked_participant_id?: string | null
          linked_training_id?: string | null
          message_id?: string | null
          notes?: string | null
          processed_at?: string | null
          received_at?: string | null
          reply_to?: string | null
          status?: string | null
          subject?: string | null
          text_body?: string | null
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "inbound_emails_linked_participant_id_fkey"
            columns: ["linked_participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inbound_emails_linked_training_id_fkey"
            columns: ["linked_training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      indexation_queue: {
        Row: {
          created_at: string
          id: string
          operation: string
          processed_at: string | null
          source_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          operation?: string
          processed_at?: string | null
          source_id: string
          source_type: string
        }
        Update: {
          created_at?: string
          id?: string
          operation?: string
          processed_at?: string | null
          source_id?: string
          source_type?: string
        }
        Relationships: []
      }
      learner_access_jobs: {
        Row: {
          account_created: boolean
          batch_id: string
          created_at: string
          email: string
          error_message: string | null
          id: string
          processed_at: string | null
          requested_by: string
          result_kind: string | null
          status: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          account_created?: boolean
          batch_id: string
          created_at?: string
          email: string
          error_message?: string | null
          id?: string
          processed_at?: string | null
          requested_by: string
          result_kind?: string | null
          status?: string
          training_id: string
        }
        Update: {
          account_created?: boolean
          batch_id?: string
          created_at?: string
          email?: string
          error_message?: string | null
          id?: string
          processed_at?: string | null
          requested_by?: string
          result_kind?: string | null
          status?: string
          training_id?: string
        }
        Relationships: []
      }
      learner_alias_secret: {
        Row: {
          id: boolean
          salt: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          salt: string
        }
        Update: {
          id?: boolean
          salt?: string
        }
        Relationships: []
      }
      learner_notifications: {
        Row: {
          body: string
          created_at: string
          id: string
          is_read: boolean
          learner_email: string
          link: string | null
          reference_id: string | null
          title: string
          type: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          learner_email: string
          link?: string | null
          reference_id?: string | null
          title: string
          type: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_read?: boolean
          learner_email?: string
          link?: string | null
          reference_id?: string | null
          title?: string
          type?: string
        }
        Relationships: []
      }
      learner_profiles: {
        Row: {
          email: string
          email_notif_important: boolean
          email_notif_live: boolean
          email_notif_work_comment: boolean
          email_notif_work_reply: boolean
          first_name: string | null
          fonction: string | null
          last_name: string | null
          photo_url: string | null
          shared_work_notice_seen_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          email: string
          email_notif_important?: boolean
          email_notif_live?: boolean
          email_notif_work_comment?: boolean
          email_notif_work_reply?: boolean
          first_name?: string | null
          fonction?: string | null
          last_name?: string | null
          photo_url?: string | null
          shared_work_notice_seen_at?: string | null
          updated_at?: string
        }
        Update: {
          email?: string
          email_notif_important?: boolean
          email_notif_live?: boolean
          email_notif_work_comment?: boolean
          email_notif_work_reply?: boolean
          first_name?: string | null
          fonction?: string | null
          last_name?: string | null
          photo_url?: string | null
          shared_work_notice_seen_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      live_reminder_sends: {
        Row: {
          created_at: string
          live_meeting_id: string
          participant_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          live_meeting_id: string
          participant_id: string
          source: string
        }
        Update: {
          created_at?: string
          live_meeting_id?: string
          participant_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "live_reminder_sends_live_meeting_id_fkey"
            columns: ["live_meeting_id"]
            isOneToOne: false
            referencedRelation: "training_live_meetings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "live_reminder_sends_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_assignment_submissions: {
        Row: {
          comment: string | null
          feedback: string | null
          file_name: string | null
          file_size: number | null
          file_url: string | null
          graded_at: string | null
          graded_by: string | null
          id: string
          learner_email: string
          lesson_id: string
          score: number | null
          status: string
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          feedback?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          learner_email: string
          lesson_id: string
          score?: number | null
          status?: string
          submitted_at?: string
        }
        Update: {
          comment?: string | null
          feedback?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          learner_email?: string
          lesson_id?: string
          score?: number | null
          status?: string
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_assignment_submissions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_assignments: {
        Row: {
          allow_late_submission: boolean | null
          allowed_file_types: string[] | null
          course_id: string
          created_at: string
          due_after_days: number | null
          id: string
          instructions_html: string | null
          max_file_size_mb: number | null
          max_score: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_late_submission?: boolean | null
          allowed_file_types?: string[] | null
          course_id: string
          created_at?: string
          due_after_days?: number | null
          id?: string
          instructions_html?: string | null
          max_file_size_mb?: number | null
          max_score?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          allow_late_submission?: boolean | null
          allowed_file_types?: string[] | null
          course_id?: string
          created_at?: string
          due_after_days?: number | null
          id?: string
          instructions_html?: string | null
          max_file_size_mb?: number | null
          max_score?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_assignments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_audio_archives: {
        Row: {
          archived_at: string | null
          attempts: number
          course_id: string | null
          created_at: string
          drive_file_id: string | null
          drive_file_name: string | null
          drive_folder_name: string | null
          last_error: string | null
          media_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          attempts?: number
          course_id?: string | null
          created_at?: string
          drive_file_id?: string | null
          drive_file_name?: string | null
          drive_folder_name?: string | null
          last_error?: string | null
          media_id: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          attempts?: number
          course_id?: string | null
          created_at?: string
          drive_file_id?: string | null
          drive_file_name?: string | null
          drive_folder_name?: string | null
          last_error?: string | null
          media_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_audio_archives_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: true
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_badge_awards: {
        Row: {
          awarded_at: string
          badge_icon: string | null
          badge_id: string | null
          badge_name: string
          badge_type: string
          course_id: string
          id: string
          learner_email: string
          metadata: Json | null
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string
          badge_icon?: string | null
          badge_id?: string | null
          badge_name: string
          badge_type?: string
          course_id: string
          id?: string
          learner_email: string
          metadata?: Json | null
        }
        Update: {
          awarded_at?: string
          badge_icon?: string | null
          badge_id?: string | null
          badge_name?: string
          badge_type?: string
          course_id?: string
          id?: string
          learner_email?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_badge_awards_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "lms_badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_badge_awards_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_badges: {
        Row: {
          badge_type: string
          created_at: string
          criteria: Json | null
          description: string | null
          icon_url: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          badge_type?: string
          created_at?: string
          criteria?: Json | null
          description?: string | null
          icon_url?: string | null
          id?: string
          name: string
        }
        Update: {
          badge_type?: string
          created_at?: string
          criteria?: Json | null
          description?: string | null
          icon_url?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      lms_course_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          parent_id: string | null
          position: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
          position?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          position?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_course_folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "lms_course_folders"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_courses: {
        Row: {
          access_type: string
          brevo_list_id: number | null
          community_is_private: boolean
          community_preview_count: number
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          difficulty_level: string | null
          estimated_duration_minutes: number | null
          expertise: string | null
          folder_id: string | null
          formation_config_id: string | null
          home_config: NonNullable<Json>
          id: string
          is_featured: boolean
          landing_position: number | null
          org_id: string | null
          public_tagline: string | null
          start_reminder_since: string | null
          status: string
          tags: string[] | null
          title: string
          updated_at: string
          welcome_text: string | null
          welcome_video_url: string | null
        }
        ComputedFields: never
        Insert: {
          access_type?: string
          brevo_list_id?: number | null
          community_is_private?: boolean
          community_preview_count?: number
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          difficulty_level?: string | null
          estimated_duration_minutes?: number | null
          expertise?: string | null
          folder_id?: string | null
          formation_config_id?: string | null
          home_config?: NonNullable<Json>
          id?: string
          is_featured?: boolean
          landing_position?: number | null
          org_id?: string | null
          public_tagline?: string | null
          start_reminder_since?: string | null
          status?: string
          tags?: string[] | null
          title: string
          updated_at?: string
          welcome_text?: string | null
          welcome_video_url?: string | null
        }
        Update: {
          access_type?: string
          brevo_list_id?: number | null
          community_is_private?: boolean
          community_preview_count?: number
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          difficulty_level?: string | null
          estimated_duration_minutes?: number | null
          expertise?: string | null
          folder_id?: string | null
          formation_config_id?: string | null
          home_config?: NonNullable<Json>
          id?: string
          is_featured?: boolean
          landing_position?: number | null
          org_id?: string | null
          public_tagline?: string | null
          start_reminder_since?: string | null
          status?: string
          tags?: string[] | null
          title?: string
          updated_at?: string
          welcome_text?: string | null
          welcome_video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_courses_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "lms_course_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_courses_formation_config_id_fkey"
            columns: ["formation_config_id"]
            isOneToOne: false
            referencedRelation: "formation_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_courses_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_deposit_comments: {
        Row: {
          author_email: string
          content: string
          created_at: string
          deposit_id: string
          id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          content: string
          created_at?: string
          deposit_id: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          author_email?: string
          content?: string
          created_at?: string
          deposit_id?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_deposit_comments_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_deposit_comments_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_deposit_feedback: {
        Row: {
          author_id: string | null
          content: string
          created_at: string
          deposit_id: string
          email_sent: boolean
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          content: string
          created_at?: string
          deposit_id: string
          email_sent?: boolean
          id?: string
          updated_at?: string
        }
        Update: {
          author_id?: string | null
          content?: string
          created_at?: string
          deposit_id?: string
          email_sent?: boolean
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_deposit_feedback_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_deposit_feedback_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_deposit_reactions: {
        Row: {
          author_email: string
          created_at: string
          deposit_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          created_at?: string
          deposit_id: string
          id?: string
        }
        Update: {
          author_email?: string
          created_at?: string
          deposit_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_deposit_reactions_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_deposit_reactions_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_enrollments: {
        Row: {
          completed_at: string | null
          completion_percentage: number | null
          course_id: string
          enrolled_at: string
          id: string
          learner_email: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completion_percentage?: number | null
          course_id: string
          enrolled_at?: string
          id?: string
          learner_email: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          completion_percentage?: number | null
          course_id?: string
          enrolled_at?: string
          id?: string
          learner_email?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_forum_posts: {
        Row: {
          author_email: string
          content_html: string
          created_at: string
          forum_id: string
          id: string
          is_deleted: boolean | null
          is_pinned: boolean | null
          parent_post_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          content_html: string
          created_at?: string
          forum_id: string
          id?: string
          is_deleted?: boolean | null
          is_pinned?: boolean | null
          parent_post_id?: string | null
          updated_at?: string
        }
        Update: {
          author_email?: string
          content_html?: string
          created_at?: string
          forum_id?: string
          id?: string
          is_deleted?: boolean | null
          is_pinned?: boolean | null
          parent_post_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_forum_posts_forum_id_fkey"
            columns: ["forum_id"]
            isOneToOne: false
            referencedRelation: "lms_forums"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_forum_posts_parent_post_id_fkey"
            columns: ["parent_post_id"]
            isOneToOne: false
            referencedRelation: "lms_forum_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_forums: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          is_locked: boolean | null
          title: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_locked?: boolean | null
          title: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_locked?: boolean | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_forums_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_lesson_blocks: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          hidden: boolean
          id: string
          kind: string
          lesson_id: string
          parent_block_id: string | null
          position: number
          source_media_id: string | null
          source_transcript_id: string | null
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: NonNullable<Json>
          created_at?: string
          hidden?: boolean
          id?: string
          kind?: string
          lesson_id: string
          parent_block_id?: string | null
          position?: number
          source_media_id?: string | null
          source_transcript_id?: string | null
          type: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          hidden?: boolean
          id?: string
          kind?: string
          lesson_id?: string
          parent_block_id?: string | null
          position?: number
          source_media_id?: string | null
          source_transcript_id?: string | null
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_lesson_blocks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lesson_blocks_parent_block_id_fkey"
            columns: ["parent_block_id"]
            isOneToOne: false
            referencedRelation: "lms_lesson_blocks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lesson_blocks_source_media_id_fkey"
            columns: ["source_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lesson_blocks_source_transcript_id_fkey"
            columns: ["source_transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_lesson_comments: {
        Row: {
          content: string
          course_id: string
          created_at: string
          id: string
          learner_email: string
          learner_name: string | null
          lesson_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          course_id: string
          created_at?: string
          id?: string
          learner_email: string
          learner_name?: string | null
          lesson_id: string
        }
        Update: {
          content?: string
          course_id?: string
          created_at?: string
          id?: string
          learner_email?: string
          learner_name?: string | null
          lesson_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_lesson_comments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lesson_comments_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_lesson_snapshots: {
        Row: {
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          id: string
          lesson_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          lesson_id: string
          source?: string
        }
        Update: {
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          id?: string
          lesson_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_lesson_snapshots_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_lessons: {
        Row: {
          assignment_id: string | null
          computed_kind: string | null
          content_html: string | null
          created_at: string
          duration_computed_at: string | null
          duration_is_manual: boolean
          estimated_minutes: number | null
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          image_url: string | null
          is_mandatory: boolean | null
          lesson_type: string
          module_id: string
          position: number
          quiz_id: string | null
          source_transcript_id: string | null
          title: string
          updated_at: string
          video_duration_seconds: number | null
          video_durations: NonNullable<Json>
          video_url: string | null
          work_deposit_config: NonNullable<Json>
          work_deposit_enabled: boolean
        }
        ComputedFields: never
        Insert: {
          assignment_id?: string | null
          computed_kind?: string | null
          content_html?: string | null
          created_at?: string
          duration_computed_at?: string | null
          duration_is_manual?: boolean
          estimated_minutes?: number | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          image_url?: string | null
          is_mandatory?: boolean | null
          lesson_type?: string
          module_id: string
          position?: number
          quiz_id?: string | null
          source_transcript_id?: string | null
          title: string
          updated_at?: string
          video_duration_seconds?: number | null
          video_durations?: NonNullable<Json>
          video_url?: string | null
          work_deposit_config?: NonNullable<Json>
          work_deposit_enabled?: boolean
        }
        Update: {
          assignment_id?: string | null
          computed_kind?: string | null
          content_html?: string | null
          created_at?: string
          duration_computed_at?: string | null
          duration_is_manual?: boolean
          estimated_minutes?: number | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          image_url?: string | null
          is_mandatory?: boolean | null
          lesson_type?: string
          module_id?: string
          position?: number
          quiz_id?: string | null
          source_transcript_id?: string | null
          title?: string
          updated_at?: string
          video_duration_seconds?: number | null
          video_durations?: NonNullable<Json>
          video_url?: string | null
          work_deposit_config?: NonNullable<Json>
          work_deposit_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "lms_lessons_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "lms_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "lms_modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lessons_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "lms_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_lessons_source_transcript_id_fkey"
            columns: ["source_transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_messages: {
        Row: {
          content: string
          course_id: string
          created_at: string
          id: string
          is_read: boolean
          learner_email: string
          sender_email: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          content: string
          course_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          learner_email: string
          sender_email: string
          sender_role: string
        }
        Update: {
          content?: string
          course_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          learner_email?: string
          sender_email?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_messages_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_modules: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          is_prerequisite_gated: boolean | null
          is_special_section: boolean
          position: number
          prerequisite_module_id: string | null
          title: string
          unlock_after_days: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_prerequisite_gated?: boolean | null
          is_special_section?: boolean
          position?: number
          prerequisite_module_id?: string | null
          title: string
          unlock_after_days?: number | null
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_prerequisite_gated?: boolean | null
          is_special_section?: boolean
          position?: number
          prerequisite_module_id?: string | null
          title?: string
          unlock_after_days?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_modules_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_modules_prerequisite_module_id_fkey"
            columns: ["prerequisite_module_id"]
            isOneToOne: false
            referencedRelation: "lms_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_page_views: {
        Row: {
          course_id: string
          id: string
          learner_email: string
          lesson_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          id?: string
          learner_email: string
          lesson_id: string
          viewed_at?: string
        }
        Update: {
          course_id?: string
          id?: string
          learner_email?: string
          lesson_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_page_views_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_page_views_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_progress: {
        Row: {
          completed_at: string | null
          course_id: string
          created_at: string
          id: string
          last_position: string | null
          learner_email: string
          lesson_id: string
          status: string
          time_spent_seconds: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          course_id: string
          created_at?: string
          id?: string
          last_position?: string | null
          learner_email: string
          lesson_id: string
          status?: string
          time_spent_seconds?: number | null
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          course_id?: string
          created_at?: string
          id?: string
          last_position?: string | null
          learner_email?: string
          lesson_id?: string
          status?: string
          time_spent_seconds?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_progress_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_quiz_attempts: {
        Row: {
          answers: Json | null
          completed_at: string | null
          id: string
          learner_email: string
          max_score: number | null
          passed: boolean | null
          percentage: number | null
          quiz_id: string
          score: number | null
          started_at: string
          time_spent_seconds: number | null
        }
        ComputedFields: never
        Insert: {
          answers?: Json | null
          completed_at?: string | null
          id?: string
          learner_email: string
          max_score?: number | null
          passed?: boolean | null
          percentage?: number | null
          quiz_id: string
          score?: number | null
          started_at?: string
          time_spent_seconds?: number | null
        }
        Update: {
          answers?: Json | null
          completed_at?: string | null
          id?: string
          learner_email?: string
          max_score?: number | null
          passed?: boolean | null
          percentage?: number | null
          quiz_id?: string
          score?: number | null
          started_at?: string
          time_spent_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "lms_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_quiz_questions: {
        Row: {
          correct_answer: string | null
          created_at: string
          difficulty_level: string | null
          explanation: string | null
          feedback_correct: string | null
          feedback_incorrect: string | null
          hint: string | null
          id: string
          media_url: string | null
          multi_select: boolean
          notion: string | null
          options: Json | null
          points: number | null
          position: number
          question_text: string
          question_type: string
          quiz_id: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          correct_answer?: string | null
          created_at?: string
          difficulty_level?: string | null
          explanation?: string | null
          feedback_correct?: string | null
          feedback_incorrect?: string | null
          hint?: string | null
          id?: string
          media_url?: string | null
          multi_select?: boolean
          notion?: string | null
          options?: Json | null
          points?: number | null
          position?: number
          question_text: string
          question_type?: string
          quiz_id: string
          title?: string | null
        }
        Update: {
          correct_answer?: string | null
          created_at?: string
          difficulty_level?: string | null
          explanation?: string | null
          feedback_correct?: string | null
          feedback_incorrect?: string | null
          hint?: string | null
          id?: string
          media_url?: string | null
          multi_select?: boolean
          notion?: string | null
          options?: Json | null
          points?: number | null
          position?: number
          question_text?: string
          question_type?: string
          quiz_id?: string
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "lms_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_quizzes: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          max_attempts: number | null
          passing_score: number | null
          show_correct_answers: boolean | null
          shuffle_questions: boolean | null
          time_limit_minutes: number | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          max_attempts?: number | null
          passing_score?: number | null
          show_correct_answers?: boolean | null
          shuffle_questions?: boolean | null
          time_limit_minutes?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          max_attempts?: number | null
          passing_score?: number | null
          show_correct_answers?: boolean | null
          shuffle_questions?: boolean | null
          time_limit_minutes?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_start_reminders: {
        Row: {
          course_id: string
          created_at: string
          enrollment_id: string
          error_message: string | null
          learner_email: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          enrollment_id: string
          error_message?: string | null
          learner_email: string
          sent_at?: string | null
        }
        Update: {
          course_id?: string
          created_at?: string
          enrollment_id?: string
          error_message?: string | null
          learner_email?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_start_reminders_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_start_reminders_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: true
            referencedRelation: "lms_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_submissions: {
        Row: {
          assignment_id: string
          comment: string | null
          feedback_html: string | null
          file_name: string | null
          file_url: string | null
          id: string
          learner_email: string
          reviewed_at: string | null
          reviewed_by: string | null
          score: number | null
          status: string
          submitted_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          comment?: string | null
          feedback_html?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          learner_email: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number | null
          status?: string
          submitted_at?: string
          updated_at?: string
        }
        Update: {
          assignment_id?: string
          comment?: string | null
          feedback_html?: string | null
          file_name?: string | null
          file_url?: string | null
          id?: string
          learner_email?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number | null
          status?: string
          submitted_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_submissions_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "lms_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_user_badges: {
        Row: {
          badge_id: string
          earned_at: string
          id: string
          learner_email: string
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          earned_at?: string
          id?: string
          learner_email: string
        }
        Update: {
          badge_id?: string
          earned_at?: string
          id?: string
          learner_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "lms_user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "lms_badges"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_work_deposits: {
        Row: {
          author_display_name: string | null
          comment: string | null
          course_id: string | null
          created_at: string
          file_mime: string | null
          file_name: string | null
          file_rotation: number
          file_size: number | null
          file_url: string | null
          id: string
          learner_email: string
          lesson_id: string | null
          module_id: string | null
          pedagogical_status: string
          publication_status: string
          trainer_notified_at: string | null
          trainer_notify_requested_at: string | null
          updated_at: string
          visibility: string
          visibility_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_display_name?: string | null
          comment?: string | null
          course_id?: string | null
          created_at?: string
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number
          file_size?: number | null
          file_url?: string | null
          id?: string
          learner_email: string
          lesson_id?: string | null
          module_id?: string | null
          pedagogical_status?: string
          publication_status?: string
          trainer_notified_at?: string | null
          trainer_notify_requested_at?: string | null
          updated_at?: string
          visibility?: string
          visibility_changed_at?: string | null
        }
        Update: {
          author_display_name?: string | null
          comment?: string | null
          course_id?: string | null
          created_at?: string
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number
          file_size?: number | null
          file_url?: string | null
          id?: string
          learner_email?: string
          lesson_id?: string | null
          module_id?: string | null
          pedagogical_status?: string
          publication_status?: string
          trainer_notified_at?: string | null
          trainer_notify_requested_at?: string | null
          updated_at?: string
          visibility?: string
          visibility_changed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_work_deposits_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_work_deposits_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_work_deposits_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "lms_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      location_contract_signatures: {
        Row: {
          audit_metadata: Json | null
          confirmation_email_sent_at: string | null
          contrat_reference: string | null
          created_at: string
          email_opened_at: string | null
          email_sent_at: string | null
          expires_at: string | null
          game_name: string | null
          id: string
          ip_address: string | null
          journey_events: Json | null
          last_reminder_at: string | null
          location_extension_id: string | null
          order_item_id: string | null
          pdf_hash: string | null
          pdf_url: string | null
          proof_file_url: string | null
          proof_hash: string | null
          recipient_email: string
          recipient_name: string | null
          reminder_count: number
          signature_data: string | null
          signed_at: string | null
          signed_pdf_url: string | null
          status: string
          token: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          audit_metadata?: Json | null
          confirmation_email_sent_at?: string | null
          contrat_reference?: string | null
          created_at?: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          game_name?: string | null
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          last_reminder_at?: string | null
          location_extension_id?: string | null
          order_item_id?: string | null
          pdf_hash?: string | null
          pdf_url?: string | null
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email: string
          recipient_name?: string | null
          reminder_count?: number
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          status?: string
          token?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          audit_metadata?: Json | null
          confirmation_email_sent_at?: string | null
          contrat_reference?: string | null
          created_at?: string
          email_opened_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          game_name?: string | null
          id?: string
          ip_address?: string | null
          journey_events?: Json | null
          last_reminder_at?: string | null
          location_extension_id?: string | null
          order_item_id?: string | null
          pdf_hash?: string | null
          pdf_url?: string | null
          proof_file_url?: string | null
          proof_hash?: string | null
          recipient_email?: string
          recipient_name?: string | null
          reminder_count?: number
          signature_data?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          status?: string
          token?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "location_contract_signatures_location_extension_id_fkey"
            columns: ["location_extension_id"]
            isOneToOne: false
            referencedRelation: "location_extensions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "location_contract_signatures_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      location_extensions: {
        Row: {
          amount_ht: number
          contract_document_id: string | null
          contract_file_url: string | null
          contrat_reference: string
          created_at: string
          created_by: string | null
          end_date: string
          id: string
          invoice_number: string | null
          invoice_url: string | null
          order_item_id: string
          pennylane_invoice_id: string | null
          sequence: number
          signature_sent_at: string | null
          signature_status: string | null
          signed_at: string | null
          signed_pdf_url: string | null
          start_date: string
          updated_at: string
          vat_rate: string
        }
        ComputedFields: never
        Insert: {
          amount_ht: number
          contract_document_id?: string | null
          contract_file_url?: string | null
          contrat_reference: string
          created_at?: string
          created_by?: string | null
          end_date: string
          id?: string
          invoice_number?: string | null
          invoice_url?: string | null
          order_item_id: string
          pennylane_invoice_id?: string | null
          sequence: number
          signature_sent_at?: string | null
          signature_status?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          start_date: string
          updated_at?: string
          vat_rate?: string
        }
        Update: {
          amount_ht?: number
          contract_document_id?: string | null
          contract_file_url?: string | null
          contrat_reference?: string
          created_at?: string
          created_by?: string | null
          end_date?: string
          id?: string
          invoice_number?: string | null
          invoice_url?: string | null
          order_item_id?: string
          pennylane_invoice_id?: string | null
          sequence?: number
          signature_sent_at?: string | null
          signature_status?: string | null
          signed_at?: string | null
          signed_pdf_url?: string | null
          start_date?: string
          updated_at?: string
          vat_rate?: string
        }
        Relationships: [
          {
            foreignKeyName: "location_extensions_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      login_attempts: {
        Row: {
          attempted_at: string
          email: string
          id: string
          ip_address: string
          success: boolean
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          email: string
          id?: string
          ip_address: string
          success?: boolean
          user_agent?: string | null
        }
        Update: {
          attempted_at?: string
          email?: string
          id?: string
          ip_address?: string
          success?: boolean
          user_agent?: string | null
        }
        Relationships: []
      }
      logistics_checklist_items: {
        Row: {
          created_at: string
          done_at: string | null
          due_date: string | null
          entity_id: string
          entity_type: string
          id: string
          is_done: boolean
          item_key: string | null
          label: string
          legacy_field: string | null
          notify_days_before: number | null
          position: number
          trip_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          entity_id: string
          entity_type: string
          id?: string
          is_done?: boolean
          item_key?: string | null
          label: string
          legacy_field?: string | null
          notify_days_before?: number | null
          position?: number
          trip_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          entity_id?: string
          entity_type?: string
          id?: string
          is_done?: boolean
          item_key?: string | null
          label?: string
          legacy_field?: string | null
          notify_days_before?: number | null
          position?: number
          trip_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "logistics_checklist_items_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "travel_trips"
            referencedColumns: ["id"]
          },
        ]
      }
      mcp_oauth_records: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          expires_at: string | null
          id: string
          kind: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          kind: string
          token_hash?: string | null
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          expires_at?: string | null
          id?: string
          kind?: string
          token_hash?: string | null
        }
        Relationships: []
      }
      media: {
        Row: {
          assemblyai_transcript_id: string | null
          content_hash: string | null
          created_at: string | null
          created_by: string | null
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          is_deliverable: boolean
          mime_type: string | null
          org_id: string | null
          position: number
          source_id: string
          source_ref: string | null
          source_type: string
          tags: string[] | null
          thumbnail_url: string | null
          transcript: string | null
          transcription_audio_seconds: number | null
          transcription_error: string | null
          transcription_started_at: string | null
          transcription_status: string | null
          transcription_updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assemblyai_transcript_id?: string | null
          content_hash?: string | null
          created_at?: string | null
          created_by?: string | null
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          is_deliverable?: boolean
          mime_type?: string | null
          org_id?: string | null
          position?: number
          source_id: string
          source_ref?: string | null
          source_type: string
          tags?: string[] | null
          thumbnail_url?: string | null
          transcript?: string | null
          transcription_audio_seconds?: number | null
          transcription_error?: string | null
          transcription_started_at?: string | null
          transcription_status?: string | null
          transcription_updated_at?: string | null
        }
        Update: {
          assemblyai_transcript_id?: string | null
          content_hash?: string | null
          created_at?: string | null
          created_by?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          is_deliverable?: boolean
          mime_type?: string | null
          org_id?: string | null
          position?: number
          source_id?: string
          source_ref?: string | null
          source_type?: string
          tags?: string[] | null
          thumbnail_url?: string | null
          transcript?: string | null
          transcription_audio_seconds?: number | null
          transcription_error?: string | null
          transcription_started_at?: string | null
          transcription_status?: string | null
          transcription_updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_actions: {
        Row: {
          created_at: string
          id: string
          mission_id: string
          position: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mission_id: string
          position?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          mission_id?: string
          position?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_actions_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_activities: {
        Row: {
          activity_date: string
          billable_amount: number | null
          created_at: string | null
          credit_id: string | null
          description: string
          duration: number
          duration_type: string
          google_event_id: string | null
          google_event_link: string | null
          id: string
          invoice_number: string | null
          invoice_url: string | null
          is_billed: boolean | null
          mission_id: string
          notes: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          activity_date: string
          billable_amount?: number | null
          created_at?: string | null
          credit_id?: string | null
          description: string
          duration?: number
          duration_type?: string
          google_event_id?: string | null
          google_event_link?: string | null
          id?: string
          invoice_number?: string | null
          invoice_url?: string | null
          is_billed?: boolean | null
          mission_id: string
          notes?: string | null
          updated_at?: string | null
        }
        Update: {
          activity_date?: string
          billable_amount?: number | null
          created_at?: string | null
          credit_id?: string | null
          description?: string
          duration?: number
          duration_type?: string
          google_event_id?: string | null
          google_event_link?: string | null
          id?: string
          invoice_number?: string | null
          invoice_url?: string | null
          is_billed?: boolean | null
          mission_id?: string
          notes?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mission_activities_credit_id_fkey"
            columns: ["credit_id"]
            isOneToOne: false
            referencedRelation: "mission_credits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_activities_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_contacts: {
        Row: {
          access_token: string
          created_at: string
          email: string | null
          first_name: string | null
          formal_address: boolean
          id: string
          is_primary: boolean
          is_sponsor: boolean
          language: string
          last_name: string | null
          mission_id: string
          phone: string | null
          position: number
          role: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          created_at?: string
          email?: string | null
          first_name?: string | null
          formal_address?: boolean
          id?: string
          is_primary?: boolean
          is_sponsor?: boolean
          language?: string
          last_name?: string | null
          mission_id: string
          phone?: string | null
          position?: number
          role?: string | null
          updated_at?: string
        }
        Update: {
          access_token?: string
          created_at?: string
          email?: string | null
          first_name?: string | null
          formal_address?: boolean
          id?: string
          is_primary?: boolean
          is_sponsor?: boolean
          language?: string
          last_name?: string | null
          mission_id?: string
          phone?: string | null
          position?: number
          role?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_contacts_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_credits: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          id: string
          label: string | null
          mission_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          mission_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          mission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_credits_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_deliverable_sends: {
        Row: {
          contact_id: string | null
          email: string
          id: string
          item_keys: string[]
          mission_id: string
          new_item_keys: string[]
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          contact_id?: string | null
          email: string
          id?: string
          item_keys?: string[]
          mission_id: string
          new_item_keys?: string[]
          sent_at?: string
        }
        Update: {
          contact_id?: string | null
          email?: string
          id?: string
          item_keys?: string[]
          mission_id?: string
          new_item_keys?: string[]
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_deliverable_sends_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_documents: {
        Row: {
          assemblyai_transcript_id: string | null
          created_at: string | null
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          is_deliverable: boolean
          mime_type: string | null
          mission_id: string
          processing_completed_at: string | null
          processing_error: string | null
          processing_estimated_seconds: number | null
          processing_progress: number
          processing_started_at: string | null
          processing_status: string
          processing_updated_at: string | null
          transcript_page_id: string | null
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          assemblyai_transcript_id?: string | null
          created_at?: string | null
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          is_deliverable?: boolean
          mime_type?: string | null
          mission_id: string
          processing_completed_at?: string | null
          processing_error?: string | null
          processing_estimated_seconds?: number | null
          processing_progress?: number
          processing_started_at?: string | null
          processing_status?: string
          processing_updated_at?: string | null
          transcript_page_id?: string | null
          uploaded_by?: string | null
        }
        Update: {
          assemblyai_transcript_id?: string | null
          created_at?: string | null
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          is_deliverable?: boolean
          mime_type?: string | null
          mission_id?: string
          processing_completed_at?: string | null
          processing_error?: string | null
          processing_estimated_seconds?: number | null
          processing_progress?: number
          processing_started_at?: string | null
          processing_status?: string
          processing_updated_at?: string | null
          transcript_page_id?: string | null
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mission_documents_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_documents_transcript_page_id_fkey"
            columns: ["transcript_page_id"]
            isOneToOne: false
            referencedRelation: "mission_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_email_drafts: {
        Row: {
          contact_email: string
          contact_name: string | null
          created_at: string
          email_type: string
          html_content: string
          id: string
          mission_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          scheduled_for: string | null
          sent_at: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          contact_email: string
          contact_name?: string | null
          created_at?: string
          email_type: string
          html_content: string
          id?: string
          mission_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          subject: string
        }
        Update: {
          contact_email?: string
          contact_name?: string | null
          created_at?: string
          email_type?: string
          html_content?: string
          id?: string
          mission_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_email_drafts_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_media: {
        Row: {
          created_at: string | null
          created_by: string | null
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          mime_type: string | null
          mission_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          mime_type?: string | null
          mission_id: string
          position?: number
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          mime_type?: string | null
          mission_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "mission_media_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_page_comments: {
        Row: {
          author_contact_id: string | null
          author_email: string | null
          author_name: string
          author_user_id: string | null
          block_id: string | null
          body: string
          created_at: string
          id: string
          is_deleted: boolean
          is_resolved: boolean
          is_staff: boolean
          mission_id: string
          page_id: string
          parent_comment_id: string | null
          quoted_text: string | null
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_contact_id?: string | null
          author_email?: string | null
          author_name: string
          author_user_id?: string | null
          block_id?: string | null
          body: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_resolved?: boolean
          is_staff?: boolean
          mission_id: string
          page_id: string
          parent_comment_id?: string | null
          quoted_text?: string | null
          resolved_at?: string | null
        }
        Update: {
          author_contact_id?: string | null
          author_email?: string | null
          author_name?: string
          author_user_id?: string | null
          block_id?: string | null
          body?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          is_resolved?: boolean
          is_staff?: boolean
          mission_id?: string
          page_id?: string
          parent_comment_id?: string | null
          quoted_text?: string | null
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mission_page_comments_author_contact_id_fkey"
            columns: ["author_contact_id"]
            isOneToOne: false
            referencedRelation: "mission_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_page_comments_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_page_comments_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "mission_pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_page_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "mission_page_comments"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_page_templates: {
        Row: {
          content: string
          created_at: string | null
          created_by: string | null
          description: string | null
          icon: string | null
          id: string
          name: string
          position: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name: string
          position?: number | null
          updated_at?: string | null
        }
        Update: {
          content?: string
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          icon?: string | null
          id?: string
          name?: string
          position?: number | null
          updated_at?: string | null
        }
        Relationships: []
      }
      mission_pages: {
        Row: {
          activity_id: string | null
          comments_enabled: boolean
          content: string | null
          created_at: string | null
          icon: string | null
          id: string
          is_deliverable: boolean
          is_expanded: boolean | null
          mission_id: string
          page_type: string
          parent_page_id: string | null
          position: number
          source_transcript_id: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          activity_id?: string | null
          comments_enabled?: boolean
          content?: string | null
          created_at?: string | null
          icon?: string | null
          id?: string
          is_deliverable?: boolean
          is_expanded?: boolean | null
          mission_id: string
          page_type?: string
          parent_page_id?: string | null
          position?: number
          source_transcript_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Update: {
          activity_id?: string | null
          comments_enabled?: boolean
          content?: string | null
          created_at?: string | null
          icon?: string | null
          id?: string
          is_deliverable?: boolean
          is_expanded?: boolean | null
          mission_id?: string
          page_type?: string
          parent_page_id?: string | null
          position?: number
          source_transcript_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mission_pages_activity_id_fkey"
            columns: ["activity_id"]
            isOneToOne: false
            referencedRelation: "mission_activities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_pages_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_pages_parent_page_id_fkey"
            columns: ["parent_page_id"]
            isOneToOne: false
            referencedRelation: "mission_pages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_pages_source_transcript_id_fkey"
            columns: ["source_transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_survey_answers: {
        Row: {
          id: string
          question_id: string
          response_id: string
          value: string | null
          values: Json | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          question_id: string
          response_id: string
          value?: string | null
          values?: Json | null
        }
        Update: {
          id?: string
          question_id?: string
          response_id?: string
          value?: string | null
          values?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "mission_survey_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "mission_survey_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_survey_answers_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "mission_survey_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_survey_questions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          label: string
          options: Json | null
          position: number
          required: boolean
          settings: Json | null
          survey_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          options?: Json | null
          position?: number
          required?: boolean
          settings?: Json | null
          survey_id: string
          type: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          options?: Json | null
          position?: number
          required?: boolean
          settings?: Json | null
          survey_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_survey_questions_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "mission_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_survey_responses: {
        Row: {
          id: string
          respondent_email: string | null
          respondent_name: string | null
          submitted_at: string
          survey_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          respondent_email?: string | null
          respondent_name?: string | null
          submitted_at?: string
          survey_id: string
        }
        Update: {
          id?: string
          respondent_email?: string | null
          respondent_name?: string | null
          submitted_at?: string
          survey_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "mission_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_surveys: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          intro_message: string | null
          is_active: boolean
          mission_id: string
          mission_page_id: string
          public_token: string
          recipient_emails: NonNullable<Json>
          require_identity: boolean
          thank_you_message: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          intro_message?: string | null
          is_active?: boolean
          mission_id: string
          mission_page_id: string
          public_token?: string
          recipient_emails?: NonNullable<Json>
          require_identity?: boolean
          thank_you_message?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          intro_message?: string | null
          is_active?: boolean
          mission_id?: string
          mission_page_id?: string
          public_token?: string
          recipient_emails?: NonNullable<Json>
          require_identity?: boolean
          thank_you_message?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_surveys_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mission_surveys_mission_page_id_fkey"
            columns: ["mission_page_id"]
            isOneToOne: false
            referencedRelation: "mission_pages"
            referencedColumns: ["id"]
          },
        ]
      }
      missions: {
        Row: {
          archived: boolean
          assigned_to: string | null
          billed_amount: number | null
          client_contact: string | null
          client_name: string | null
          color: string | null
          consumed_amount: number | null
          created_at: string | null
          created_by: string | null
          daily_rate: number | null
          description: string | null
          emoji: string | null
          end_date: string | null
          formal_address: boolean
          hotel_booked: boolean | null
          id: string
          initial_amount: number | null
          invoice_to_issue: boolean
          invoice_to_issue_amount: number | null
          invoice_to_issue_note: string | null
          invoice_to_issue_set_at: string | null
          language: string | null
          location: string | null
          org_id: string | null
          position: number
          share_activities_with_client: boolean
          start_date: string | null
          status: string
          tags: string[] | null
          testimonial_last_sent_at: string | null
          testimonial_status: string | null
          title: string
          total_amount: number | null
          total_days: number | null
          train_booked: boolean | null
          updated_at: string | null
          waiting_next_action_date: string | null
          waiting_next_action_text: string | null
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          assigned_to?: string | null
          billed_amount?: number | null
          client_contact?: string | null
          client_name?: string | null
          color?: string | null
          consumed_amount?: number | null
          created_at?: string | null
          created_by?: string | null
          daily_rate?: number | null
          description?: string | null
          emoji?: string | null
          end_date?: string | null
          formal_address?: boolean
          hotel_booked?: boolean | null
          id?: string
          initial_amount?: number | null
          invoice_to_issue?: boolean
          invoice_to_issue_amount?: number | null
          invoice_to_issue_note?: string | null
          invoice_to_issue_set_at?: string | null
          language?: string | null
          location?: string | null
          org_id?: string | null
          position?: number
          share_activities_with_client?: boolean
          start_date?: string | null
          status?: string
          tags?: string[] | null
          testimonial_last_sent_at?: string | null
          testimonial_status?: string | null
          title: string
          total_amount?: number | null
          total_days?: number | null
          train_booked?: boolean | null
          updated_at?: string | null
          waiting_next_action_date?: string | null
          waiting_next_action_text?: string | null
        }
        Update: {
          archived?: boolean
          assigned_to?: string | null
          billed_amount?: number | null
          client_contact?: string | null
          client_name?: string | null
          color?: string | null
          consumed_amount?: number | null
          created_at?: string | null
          created_by?: string | null
          daily_rate?: number | null
          description?: string | null
          emoji?: string | null
          end_date?: string | null
          formal_address?: boolean
          hotel_booked?: boolean | null
          id?: string
          initial_amount?: number | null
          invoice_to_issue?: boolean
          invoice_to_issue_amount?: number | null
          invoice_to_issue_note?: string | null
          invoice_to_issue_set_at?: string | null
          language?: string | null
          location?: string | null
          org_id?: string | null
          position?: number
          share_activities_with_client?: boolean
          start_date?: string | null
          status?: string
          tags?: string[] | null
          testimonial_last_sent_at?: string | null
          testimonial_status?: string | null
          title?: string
          total_amount?: number | null
          total_days?: number | null
          train_booked?: boolean | null
          updated_at?: string | null
          waiting_next_action_date?: string | null
          waiting_next_action_text?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "missions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      monthly_reports: {
        Row: {
          generated_at: string
          id: string
          month: string
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          generated_at?: string
          id?: string
          month: string
          payload: NonNullable<Json>
          user_id: string
        }
        Update: {
          generated_at?: string
          id?: string
          month?: string
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      network_actions: {
        Row: {
          action_type: string
          contact_id: string
          created_at: string
          done_at: string | null
          id: string
          message_draft: string | null
          result: string | null
          scheduled_week: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          contact_id: string
          created_at?: string
          done_at?: string | null
          id?: string
          message_draft?: string | null
          result?: string | null
          scheduled_week?: string | null
          status?: string
          user_id: string
        }
        Update: {
          action_type?: string
          contact_id?: string
          created_at?: string
          done_at?: string | null
          id?: string
          message_draft?: string | null
          result?: string | null
          scheduled_week?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "network_actions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "network_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      network_contact_transcripts: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          interaction_id: string | null
          transcript_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          interaction_id?: string | null
          transcript_id: string
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          interaction_id?: string | null
          transcript_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "network_contact_transcripts_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "network_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_contact_transcripts_interaction_id_fkey"
            columns: ["interaction_id"]
            isOneToOne: false
            referencedRelation: "network_interactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "network_contact_transcripts_transcript_id_fkey"
            columns: ["transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      network_contacts: {
        Row: {
          context: string | null
          created_at: string
          id: string
          last_contact_date: string | null
          linkedin_url: string | null
          name: string
          notes: string | null
          user_id: string
          warmth: string
        }
        ComputedFields: never
        Insert: {
          context?: string | null
          created_at?: string
          id?: string
          last_contact_date?: string | null
          linkedin_url?: string | null
          name: string
          notes?: string | null
          user_id: string
          warmth?: string
        }
        Update: {
          context?: string | null
          created_at?: string
          id?: string
          last_contact_date?: string | null
          linkedin_url?: string | null
          name?: string
          notes?: string | null
          user_id?: string
          warmth?: string
        }
        Relationships: []
      }
      network_conversation: {
        Row: {
          content: string
          created_at: string
          id: string
          phase: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          phase: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          phase?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      network_interactions: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          interaction_type: string
          notes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          interaction_type: string
          notes?: string | null
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          interaction_type?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "network_interactions_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "network_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_cards: {
        Row: {
          card_id: string
          created_at: string
          display_order: number
          id: string
          newsletter_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          created_at?: string
          display_order?: number
          id?: string
          newsletter_id: string
        }
        Update: {
          card_id?: string
          created_at?: string
          display_order?: number
          id?: string
          newsletter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_cards_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "content_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "newsletter_cards_newsletter_id_fkey"
            columns: ["newsletter_id"]
            isOneToOne: false
            referencedRelation: "newsletters"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_comments: {
        Row: {
          author_id: string | null
          author_name: string
          content: string
          created_at: string
          id: string
          is_deleted: boolean
          newsletter_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name: string
          content: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          newsletter_id: string
        }
        Update: {
          author_id?: string | null
          author_name?: string
          content?: string
          created_at?: string
          id?: string
          is_deleted?: boolean
          newsletter_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_comments_newsletter_id_fkey"
            columns: ["newsletter_id"]
            isOneToOne: false
            referencedRelation: "newsletters"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletters: {
        Row: {
          created_at: string
          id: string
          scheduled_date: string
          sent_at: string | null
          status: string
          title: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          scheduled_date: string
          sent_at?: string | null
          status?: string
          title?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          scheduled_date?: string
          sent_at?: string | null
          status?: string
          title?: string | null
        }
        Relationships: []
      }
      nocrm_import_runs: {
        Row: {
          activities_count: number
          batches_done: number
          comments_path: string
          created_by: string | null
          created_count: number
          cursor: number
          errors: NonNullable<Json>
          finished_at: string | null
          id: string
          lead_limit: number | null
          leads_path: string
          merged_count: number
          mode: string
          notes_count: number
          reconciliation: Json | null
          report: Json | null
          skipped_count: number
          started_at: string
          status: string
          total_leads: number
          updated_at: string
          updated_count: number
        }
        ComputedFields: never
        Insert: {
          activities_count?: number
          batches_done?: number
          comments_path: string
          created_by?: string | null
          created_count?: number
          cursor?: number
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          lead_limit?: number | null
          leads_path: string
          merged_count?: number
          mode: string
          notes_count?: number
          reconciliation?: Json | null
          report?: Json | null
          skipped_count?: number
          started_at?: string
          status?: string
          total_leads?: number
          updated_at?: string
          updated_count?: number
        }
        Update: {
          activities_count?: number
          batches_done?: number
          comments_path?: string
          created_by?: string | null
          created_count?: number
          cursor?: number
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          lead_limit?: number | null
          leads_path?: string
          merged_count?: number
          mode?: string
          notes_count?: number
          reconciliation?: Json | null
          report?: Json | null
          skipped_count?: number
          started_at?: string
          status?: string
          total_leads?: number
          updated_at?: string
          updated_count?: number
        }
        Relationships: []
      }
      okr_check_ins: {
        Row: {
          action_items: string | null
          agenda: string | null
          check_in_date: string
          created_at: string
          created_by_email: string | null
          id: string
          new_confidence: number | null
          new_progress: number | null
          notes: string | null
          objective_id: string
          previous_confidence: number | null
          previous_progress: number | null
        }
        ComputedFields: never
        Insert: {
          action_items?: string | null
          agenda?: string | null
          check_in_date?: string
          created_at?: string
          created_by_email?: string | null
          id?: string
          new_confidence?: number | null
          new_progress?: number | null
          notes?: string | null
          objective_id: string
          previous_confidence?: number | null
          previous_progress?: number | null
        }
        Update: {
          action_items?: string | null
          agenda?: string | null
          check_in_date?: string
          created_at?: string
          created_by_email?: string | null
          id?: string
          new_confidence?: number | null
          new_progress?: number | null
          notes?: string | null
          objective_id?: string
          previous_confidence?: number | null
          previous_progress?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "okr_check_ins_objective_id_fkey"
            columns: ["objective_id"]
            isOneToOne: false
            referencedRelation: "okr_objectives"
            referencedColumns: ["id"]
          },
        ]
      }
      okr_initiatives: {
        Row: {
          created_at: string
          description: string | null
          id: string
          key_result_id: string
          linked_mission_id: string | null
          linked_training_id: string | null
          position: number
          progress_percentage: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          key_result_id: string
          linked_mission_id?: string | null
          linked_training_id?: string | null
          position?: number
          progress_percentage?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          key_result_id?: string
          linked_mission_id?: string | null
          linked_training_id?: string | null
          position?: number
          progress_percentage?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "okr_initiatives_key_result_id_fkey"
            columns: ["key_result_id"]
            isOneToOne: false
            referencedRelation: "okr_key_results"
            referencedColumns: ["id"]
          },
        ]
      }
      okr_key_results: {
        Row: {
          confidence_level: number
          created_at: string
          current_value: number
          description: string | null
          id: string
          objective_id: string
          position: number
          progress_percentage: number
          target_value: number | null
          title: string
          unit: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confidence_level?: number
          created_at?: string
          current_value?: number
          description?: string | null
          id?: string
          objective_id: string
          position?: number
          progress_percentage?: number
          target_value?: number | null
          title: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          confidence_level?: number
          created_at?: string
          current_value?: number
          description?: string | null
          id?: string
          objective_id?: string
          position?: number
          progress_percentage?: number
          target_value?: number | null
          title?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "okr_key_results_objective_id_fkey"
            columns: ["objective_id"]
            isOneToOne: false
            referencedRelation: "okr_objectives"
            referencedColumns: ["id"]
          },
        ]
      }
      okr_objectives: {
        Row: {
          cadence: string
          color: string
          confidence_level: number
          created_at: string
          created_by: string | null
          description: string | null
          favorite_position: number | null
          id: string
          is_favorite: boolean
          next_review_agenda: string | null
          next_review_date: string | null
          owner_email: string | null
          position: number
          progress_percentage: number
          status: string
          target_year: number
          time_target: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cadence?: string
          color?: string
          confidence_level?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          favorite_position?: number | null
          id?: string
          is_favorite?: boolean
          next_review_agenda?: string | null
          next_review_date?: string | null
          owner_email?: string | null
          position?: number
          progress_percentage?: number
          status?: string
          target_year?: number
          time_target?: string
          title: string
          updated_at?: string
        }
        Update: {
          cadence?: string
          color?: string
          confidence_level?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          favorite_position?: number | null
          id?: string
          is_favorite?: boolean
          next_review_agenda?: string | null
          next_review_date?: string | null
          owner_email?: string | null
          position?: number
          progress_percentage?: number
          status?: string
          target_year?: number
          time_target?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      okr_participants: {
        Row: {
          created_at: string
          email: string
          id: string
          name: string | null
          objective_id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          name?: string | null
          objective_id: string
          role?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          name?: string | null
          objective_id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "okr_participants_objective_id_fkey"
            columns: ["objective_id"]
            isOneToOne: false
            referencedRelation: "okr_objectives"
            referencedColumns: ["id"]
          },
        ]
      }
      order_email_log: {
        Row: {
          body: string | null
          cc: string[] | null
          error: string | null
          id: string
          order_item_id: string | null
          sent_at: string
          sent_to: string[] | null
          status: string
          subject: string | null
          template_key: string | null
          wc_order_id: number | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          cc?: string[] | null
          error?: string | null
          id?: string
          order_item_id?: string | null
          sent_at?: string
          sent_to?: string[] | null
          status?: string
          subject?: string | null
          template_key?: string | null
          wc_order_id?: number | null
        }
        Update: {
          body?: string | null
          cc?: string[] | null
          error?: string | null
          id?: string
          order_item_id?: string | null
          sent_at?: string
          sent_to?: string[] | null
          status?: string
          subject?: string | null
          template_key?: string | null
          wc_order_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "order_email_log_order_item_id_fkey"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          archived_at: string | null
          block_reason: string | null
          commission_amount: number | null
          contrat_reference: string | null
          created_at: string
          email_sent_at: string | null
          email_sent_to: string | null
          game_id: string | null
          game_type: string | null
          hand_delivered_at: string | null
          id: string
          invoice_received_at: string | null
          kanban_status: string
          line_total: number | null
          location_contract_file_url: string | null
          location_document_id: string | null
          location_end_date: string | null
          location_returned_at: string | null
          notes: string | null
          product_name: string | null
          quantity: number
          raw_line_item: Json | null
          sendcloud_parcel_id: number | null
          shipped_confirmed_at: string | null
          tracking_number: string | null
          tracking_url: string | null
          unit_price: number | null
          updated_at: string
          validation_status: string
          wc_order_id: number
          wc_product_id: number
          wc_variation_id: number | null
          woocommerce_order_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          block_reason?: string | null
          commission_amount?: number | null
          contrat_reference?: string | null
          created_at?: string
          email_sent_at?: string | null
          email_sent_to?: string | null
          game_id?: string | null
          game_type?: string | null
          hand_delivered_at?: string | null
          id?: string
          invoice_received_at?: string | null
          kanban_status?: string
          line_total?: number | null
          location_contract_file_url?: string | null
          location_document_id?: string | null
          location_end_date?: string | null
          location_returned_at?: string | null
          notes?: string | null
          product_name?: string | null
          quantity?: number
          raw_line_item?: Json | null
          sendcloud_parcel_id?: number | null
          shipped_confirmed_at?: string | null
          tracking_number?: string | null
          tracking_url?: string | null
          unit_price?: number | null
          updated_at?: string
          validation_status?: string
          wc_order_id: number
          wc_product_id: number
          wc_variation_id?: number | null
          woocommerce_order_id?: string | null
        }
        Update: {
          archived_at?: string | null
          block_reason?: string | null
          commission_amount?: number | null
          contrat_reference?: string | null
          created_at?: string
          email_sent_at?: string | null
          email_sent_to?: string | null
          game_id?: string | null
          game_type?: string | null
          hand_delivered_at?: string | null
          id?: string
          invoice_received_at?: string | null
          kanban_status?: string
          line_total?: number | null
          location_contract_file_url?: string | null
          location_document_id?: string | null
          location_end_date?: string | null
          location_returned_at?: string | null
          notes?: string | null
          product_name?: string | null
          quantity?: number
          raw_line_item?: Json | null
          sendcloud_parcel_id?: number | null
          shipped_confirmed_at?: string | null
          tracking_number?: string | null
          tracking_url?: string | null
          unit_price?: number | null
          updated_at?: string
          validation_status?: string
          wc_order_id?: number
          wc_product_id?: number
          wc_variation_id?: number | null
          woocommerce_order_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_woocommerce_order_id_fkey"
            columns: ["woocommerce_order_id"]
            isOneToOne: false
            referencedRelation: "woocommerce_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      org_members: {
        Row: {
          created_at: string | null
          id: string
          org_id: string
          role: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          org_id: string
          role?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          org_id?: string
          role?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string | null
          id: string
          is_default: boolean | null
          logo_url: string | null
          max_active_trainings: number | null
          max_participants: number | null
          name: string
          plan: string | null
          settings: Json | null
          slug: string
          storage_limit_mb: number | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          logo_url?: string | null
          max_active_trainings?: number | null
          max_participants?: number | null
          name: string
          plan?: string | null
          settings?: Json | null
          slug: string
          storage_limit_mb?: number | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          is_default?: boolean | null
          logo_url?: string | null
          max_active_trainings?: number | null
          max_participants?: number | null
          name?: string
          plan?: string | null
          settings?: Json | null
          slug?: string
          storage_limit_mb?: number | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      participant_cold_evaluations: {
        Row: {
          besoins_complementaires: string[]
          commentaires_libres: string | null
          company: string | null
          consent_publication: boolean | null
          created_at: string
          date_envoi: string | null
          date_premiere_ouverture: string | null
          date_relance: string | null
          date_soumission: string | null
          effets_constates: string | null
          email: string
          etat: string
          exemple_application: string | null
          first_name: string | null
          follow_up_done_at: string | null
          freins: string[]
          freins_details: string | null
          frequence_utilisation: string | null
          id: string
          last_name: string | null
          mise_en_pratique: string | null
          niveau_maitrise: number | null
          objectifs_atteints: string | null
          participant_id: string | null
          recommandation: string | null
          temoignage: string | null
          token: string
          training_end_date: string | null
          training_id: string
          training_name: string | null
          training_start_date: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          besoins_complementaires?: string[]
          commentaires_libres?: string | null
          company?: string | null
          consent_publication?: boolean | null
          created_at?: string
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_relance?: string | null
          date_soumission?: string | null
          effets_constates?: string | null
          email: string
          etat?: string
          exemple_application?: string | null
          first_name?: string | null
          follow_up_done_at?: string | null
          freins?: string[]
          freins_details?: string | null
          frequence_utilisation?: string | null
          id?: string
          last_name?: string | null
          mise_en_pratique?: string | null
          niveau_maitrise?: number | null
          objectifs_atteints?: string | null
          participant_id?: string | null
          recommandation?: string | null
          temoignage?: string | null
          token: string
          training_end_date?: string | null
          training_id: string
          training_name?: string | null
          training_start_date?: string | null
          updated_at?: string
        }
        Update: {
          besoins_complementaires?: string[]
          commentaires_libres?: string | null
          company?: string | null
          consent_publication?: boolean | null
          created_at?: string
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_relance?: string | null
          date_soumission?: string | null
          effets_constates?: string | null
          email?: string
          etat?: string
          exemple_application?: string | null
          first_name?: string | null
          follow_up_done_at?: string | null
          freins?: string[]
          freins_details?: string | null
          frequence_utilisation?: string | null
          id?: string
          last_name?: string | null
          mise_en_pratique?: string | null
          niveau_maitrise?: number | null
          objectifs_atteints?: string | null
          participant_id?: string | null
          recommandation?: string | null
          temoignage?: string | null
          token?: string
          training_end_date?: string | null
          training_id?: string
          training_name?: string | null
          training_start_date?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "participant_cold_evaluations_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "participant_cold_evaluations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      participant_files: {
        Row: {
          file_name: string
          file_url: string
          id: string
          participant_id: string
          uploaded_at: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          file_url: string
          id?: string
          participant_id: string
          uploaded_at?: string
        }
        Update: {
          file_name?: string
          file_url?: string
          id?: string
          participant_id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "participant_files_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_access_tokens: {
        Row: {
          created_at: string
          expires_at: string | null
          game_id: string
          id: string
          label: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          game_id: string
          id?: string
          label?: string | null
          token?: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          game_id?: string
          id?: string
          label?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_access_tokens_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      partner_payments: {
        Row: {
          admin_notes: string | null
          amount: number
          comment: string | null
          created_at: string
          declared_by: string
          game_id: string
          id: string
          payment_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount: number
          comment?: string | null
          created_at?: string
          declared_by?: string
          game_id: string
          id?: string
          payment_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          amount?: number
          comment?: string | null
          created_at?: string
          declared_by?: string
          game_id?: string
          id?: string
          payment_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "partner_payments_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      password_setup_links: {
        Row: {
          created_at: string
          email: string
          expires_at: string
          id: string
          token_hash: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          expires_at: string
          id?: string
          token_hash: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          token_hash?: string
          used_at?: string | null
        }
        Relationships: []
      }
      pictodico_challenges: {
        Row: {
          challenge_date: string
          challenge_end_time: string | null
          challenge_number: number | null
          challenge_time: string
          created_at: string
          event_id: string | null
          id: string
          school_year: string
          theme: string
          theme_description: string | null
          title: string
          updated_at: string
          warmup_picto: string | null
          words: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          challenge_date: string
          challenge_end_time?: string | null
          challenge_number?: number | null
          challenge_time?: string
          created_at?: string
          event_id?: string | null
          id?: string
          school_year: string
          theme: string
          theme_description?: string | null
          title: string
          updated_at?: string
          warmup_picto?: string | null
          words?: NonNullable<Json>
        }
        Update: {
          challenge_date?: string
          challenge_end_time?: string | null
          challenge_number?: number | null
          challenge_time?: string
          created_at?: string
          event_id?: string | null
          id?: string
          school_year?: string
          theme?: string
          theme_description?: string | null
          title?: string
          updated_at?: string
          warmup_picto?: string | null
          words?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "pictodico_challenges_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      pictodico_rate_limit: {
        Row: {
          id: string
          ip_address: string
          requested_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          ip_address: string
          requested_at?: string
        }
        Update: {
          id?: string
          ip_address?: string
          requested_at?: string
        }
        Relationships: []
      }
      pictodico_words: {
        Row: {
          created_at: string
          error_description: string | null
          id: string
          is_chosen: boolean
          language: string
          received_at: string
          request_count: number
          request_type: string | null
          source: string
          source_url: string | null
          word: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_description?: string | null
          id?: string
          is_chosen?: boolean
          language?: string
          received_at?: string
          request_count?: number
          request_type?: string | null
          source: string
          source_url?: string | null
          word: string
        }
        Update: {
          created_at?: string
          error_description?: string | null
          id?: string
          is_chosen?: boolean
          language?: string
          received_at?: string
          request_count?: number
          request_type?: string | null
          source?: string
          source_url?: string | null
          word?: string
        }
        Relationships: []
      }
      polling_cursors: {
        Row: {
          created_at: string
          cursor: string | null
          id: string
          last_error: string | null
          last_synced_at: string | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cursor?: string | null
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          source: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cursor?: string | null
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      post_evaluation_emails: {
        Row: {
          catalog_id: string | null
          created_at: string
          html_content: string
          id: string
          is_active: boolean
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          catalog_id?: string | null
          created_at?: string
          html_content: string
          id?: string
          is_active?: boolean
          subject: string
          updated_at?: string
        }
        Update: {
          catalog_id?: string | null
          created_at?: string
          html_content?: string
          id?: string
          is_active?: boolean
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_evaluation_emails_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "formation_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_poll_options: {
        Row: {
          created_at: string
          id: string
          label: string
          poll_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label: string
          poll_id: string
          position?: number
        }
        Update: {
          created_at?: string
          id?: string
          label?: string
          poll_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "practice_poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "practice_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_poll_votes: {
        Row: {
          author_email: string
          created_at: string
          id: string
          option_id: string
          poll_id: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          created_at?: string
          id?: string
          option_id: string
          poll_id: string
        }
        Update: {
          author_email?: string
          created_at?: string
          id?: string
          option_id?: string
          poll_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "practice_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "practice_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_polls: {
        Row: {
          created_at: string
          id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_polls_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_polls_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_post_comments: {
        Row: {
          author_display_name: string | null
          author_email: string
          content: string
          created_at: string
          id: string
          is_staff_reply: boolean
          post_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_display_name?: string | null
          author_email: string
          content: string
          created_at?: string
          id?: string
          is_staff_reply?: boolean
          post_id: string
          updated_at?: string
        }
        Update: {
          author_display_name?: string | null
          author_email?: string
          content?: string
          created_at?: string
          id?: string
          is_staff_reply?: boolean
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_post_hashtags: {
        Row: {
          created_at: string
          id: string
          post_id: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          tag: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_post_hashtags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_post_hashtags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_post_reactions: {
        Row: {
          author_email: string
          created_at: string
          id: string
          post_id: string
          reaction_type: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          created_at?: string
          id?: string
          post_id: string
          reaction_type?: string
        }
        Update: {
          author_email?: string
          created_at?: string
          id?: string
          post_id?: string
          reaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_posts: {
        Row: {
          author_email: string
          content: string | null
          course_id: string | null
          created_at: string
          deposit_id: string | null
          file_mime: string | null
          file_name: string | null
          file_rotation: number
          file_size: number | null
          file_url: string | null
          id: string
          is_pinned: boolean
          is_staff_treated: boolean
          lesson_id: string | null
          updated_at: string
          visibility_scope: string | null
        }
        ComputedFields: never
        Insert: {
          author_email: string
          content?: string | null
          course_id?: string | null
          created_at?: string
          deposit_id?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_pinned?: boolean
          is_staff_treated?: boolean
          lesson_id?: string | null
          updated_at?: string
          visibility_scope?: string | null
        }
        Update: {
          author_email?: string
          content?: string | null
          course_id?: string | null
          created_at?: string
          deposit_id?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_pinned?: boolean
          is_staff_treated?: boolean
          lesson_id?: string | null
          updated_at?: string
          visibility_scope?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_posts_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: true
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_posts_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: true
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          demo_mode: boolean
          display_name: string | null
          email: string
          first_name: string | null
          id: string
          is_admin: boolean
          job_title: string | null
          last_name: string | null
          org_id: string | null
          photo_url: string | null
          updated_at: string
          user_id: string
          voice_description: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          demo_mode?: boolean
          display_name?: string | null
          email: string
          first_name?: string | null
          id?: string
          is_admin?: boolean
          job_title?: string | null
          last_name?: string | null
          org_id?: string | null
          photo_url?: string | null
          updated_at?: string
          user_id: string
          voice_description?: string | null
        }
        Update: {
          created_at?: string
          demo_mode?: boolean
          display_name?: string | null
          email?: string
          first_name?: string | null
          id?: string
          is_admin?: boolean
          job_title?: string | null
          last_name?: string | null
          org_id?: string | null
          photo_url?: string | null
          updated_at?: string
          user_id?: string
          voice_description?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      program_files: {
        Row: {
          file_name: string
          file_url: string
          id: string
          uploaded_at: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          file_url: string
          id?: string
          uploaded_at?: string
          uploaded_by: string
        }
        Update: {
          file_name?: string
          file_url?: string
          id?: string
          uploaded_at?: string
          uploaded_by?: string
        }
        Relationships: []
      }
      quality_risk_improvements: {
        Row: {
          created_at: string
          created_by: string | null
          improvement_id: string
          risk_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          improvement_id: string
          risk_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          improvement_id?: string
          risk_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quality_risk_improvements_improvement_id_fkey"
            columns: ["improvement_id"]
            isOneToOne: false
            referencedRelation: "improvements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quality_risk_improvements_risk_id_fkey"
            columns: ["risk_id"]
            isOneToOne: false
            referencedRelation: "quality_risks"
            referencedColumns: ["id"]
          },
        ]
      }
      quality_risks: {
        Row: {
          cause: string | null
          created_at: string
          created_by: string | null
          criticality: number | null
          formation_config_id: string | null
          framework_version: string
          id: string
          impact: number
          improvement_id: string | null
          label: string
          modality: string | null
          owner: string | null
          preventive_measure: string | null
          probability: number
          reclamation_id: string | null
          review_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cause?: string | null
          created_at?: string
          created_by?: string | null
          criticality?: never
          formation_config_id?: string | null
          framework_version?: string
          id?: string
          impact?: number
          improvement_id?: string | null
          label: string
          modality?: string | null
          owner?: string | null
          preventive_measure?: string | null
          probability?: number
          reclamation_id?: string | null
          review_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          cause?: string | null
          created_at?: string
          created_by?: string | null
          criticality?: never
          formation_config_id?: string | null
          framework_version?: string
          id?: string
          impact?: number
          improvement_id?: string | null
          label?: string
          modality?: string | null
          owner?: string | null
          preventive_measure?: string | null
          probability?: number
          reclamation_id?: string | null
          review_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "quality_risks_formation_config_id_fkey"
            columns: ["formation_config_id"]
            isOneToOne: false
            referencedRelation: "formation_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quality_risks_improvement_id_fkey"
            columns: ["improvement_id"]
            isOneToOne: false
            referencedRelation: "improvements"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quality_risks_reclamation_id_fkey"
            columns: ["reclamation_id"]
            isOneToOne: false
            referencedRelation: "reclamations"
            referencedColumns: ["id"]
          },
        ]
      }
      questionnaire_besoins: {
        Row: {
          besoins_accessibilite: string | null
          commentaires_libres: string | null
          competences_actuelles: string | null
          competences_visees: string | null
          consentement_rgpd: boolean
          contraintes_orga: string | null
          created_at: string
          date_consentement_rgpd: string | null
          date_derniere_sauvegarde: string | null
          date_envoi: string | null
          date_premiere_ouverture: string | null
          date_soumission: string | null
          date_validation_formateur: string | null
          email: string | null
          etat: string
          experience_details: string | null
          experience_sujet: string | null
          fonction: string | null
          id: string
          learndash_course_id: number | null
          lecture_programme: string | null
          lien_mission: string | null
          modalites_preferences: Json | null
          necessite_amenagement: boolean | null
          necessite_validation_formateur: boolean | null
          niveau_actuel: number | null
          niveau_motivation: number | null
          nom: string | null
          participant_id: string | null
          prenom: string | null
          prerequis_details: string | null
          prerequis_validation: string | null
          societe: string | null
          token: string
          training_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          besoins_accessibilite?: string | null
          commentaires_libres?: string | null
          competences_actuelles?: string | null
          competences_visees?: string | null
          consentement_rgpd?: boolean
          contraintes_orga?: string | null
          created_at?: string
          date_consentement_rgpd?: string | null
          date_derniere_sauvegarde?: string | null
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_soumission?: string | null
          date_validation_formateur?: string | null
          email?: string | null
          etat?: string
          experience_details?: string | null
          experience_sujet?: string | null
          fonction?: string | null
          id?: string
          learndash_course_id?: number | null
          lecture_programme?: string | null
          lien_mission?: string | null
          modalites_preferences?: Json | null
          necessite_amenagement?: boolean | null
          necessite_validation_formateur?: boolean | null
          niveau_actuel?: number | null
          niveau_motivation?: number | null
          nom?: string | null
          participant_id?: string | null
          prenom?: string | null
          prerequis_details?: string | null
          prerequis_validation?: string | null
          societe?: string | null
          token: string
          training_id?: string | null
          updated_at?: string
        }
        Update: {
          besoins_accessibilite?: string | null
          commentaires_libres?: string | null
          competences_actuelles?: string | null
          competences_visees?: string | null
          consentement_rgpd?: boolean
          contraintes_orga?: string | null
          created_at?: string
          date_consentement_rgpd?: string | null
          date_derniere_sauvegarde?: string | null
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_soumission?: string | null
          date_validation_formateur?: string | null
          email?: string | null
          etat?: string
          experience_details?: string | null
          experience_sujet?: string | null
          fonction?: string | null
          id?: string
          learndash_course_id?: number | null
          lecture_programme?: string | null
          lien_mission?: string | null
          modalites_preferences?: Json | null
          necessite_amenagement?: boolean | null
          necessite_validation_formateur?: boolean | null
          niveau_actuel?: number | null
          niveau_motivation?: number | null
          nom?: string | null
          participant_id?: string | null
          prenom?: string | null
          prerequis_details?: string | null
          prerequis_validation?: string | null
          societe?: string | null
          token?: string
          training_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionnaire_besoins_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "questionnaire_besoins_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      questionnaire_events: {
        Row: {
          created_at: string
          id: string
          metadata: Json | null
          questionnaire_id: string
          type_evenement: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          metadata?: Json | null
          questionnaire_id: string
          type_evenement: string
        }
        Update: {
          created_at?: string
          id?: string
          metadata?: Json | null
          questionnaire_id?: string
          type_evenement?: string
        }
        Relationships: [
          {
            foreignKeyName: "questionnaire_events_questionnaire_id_fkey"
            columns: ["questionnaire_id"]
            isOneToOne: false
            referencedRelation: "questionnaire_besoins"
            referencedColumns: ["id"]
          },
        ]
      }
      quote_settings: {
        Row: {
          ape_code: string
          bank_bic: string
          bank_iban: string
          bank_name: string
          company_address: string
          company_city: string
          company_email: string
          company_logo_url: string | null
          company_name: string
          company_phone: string
          company_zip: string
          created_at: string
          default_followup_hourly_rate: number
          default_sale_type: string
          default_unit: string
          default_validity_days: number
          default_vat_rate: number
          early_payment_discount: string
          hourly_price_alert_threshold: number
          id: string
          insurance_coverage_zone: string
          insurance_name: string
          insurance_policy_number: string
          late_penalty_text: string
          legal_form: string
          next_sequence_number: number
          payment_methods: string
          payment_terms_days: number
          payment_terms_text: string
          quote_prefix: string
          rcs_city: string
          rcs_number: string
          recovery_indemnity_amount: number
          rights_transfer_clause: string
          rights_transfer_enabled: boolean
          rights_transfer_rate: number
          share_capital: string
          siren: string
          training_declaration_number: string
          updated_at: string
          vat_exempt: boolean
          vat_exempt_text: string
          vat_number: string
        }
        ComputedFields: never
        Insert: {
          ape_code?: string
          bank_bic?: string
          bank_iban?: string
          bank_name?: string
          company_address?: string
          company_city?: string
          company_email?: string
          company_logo_url?: string | null
          company_name?: string
          company_phone?: string
          company_zip?: string
          created_at?: string
          default_followup_hourly_rate?: number
          default_sale_type?: string
          default_unit?: string
          default_validity_days?: number
          default_vat_rate?: number
          early_payment_discount?: string
          hourly_price_alert_threshold?: number
          id?: string
          insurance_coverage_zone?: string
          insurance_name?: string
          insurance_policy_number?: string
          late_penalty_text?: string
          legal_form?: string
          next_sequence_number?: number
          payment_methods?: string
          payment_terms_days?: number
          payment_terms_text?: string
          quote_prefix?: string
          rcs_city?: string
          rcs_number?: string
          recovery_indemnity_amount?: number
          rights_transfer_clause?: string
          rights_transfer_enabled?: boolean
          rights_transfer_rate?: number
          share_capital?: string
          siren?: string
          training_declaration_number?: string
          updated_at?: string
          vat_exempt?: boolean
          vat_exempt_text?: string
          vat_number?: string
        }
        Update: {
          ape_code?: string
          bank_bic?: string
          bank_iban?: string
          bank_name?: string
          company_address?: string
          company_city?: string
          company_email?: string
          company_logo_url?: string | null
          company_name?: string
          company_phone?: string
          company_zip?: string
          created_at?: string
          default_followup_hourly_rate?: number
          default_sale_type?: string
          default_unit?: string
          default_validity_days?: number
          default_vat_rate?: number
          early_payment_discount?: string
          hourly_price_alert_threshold?: number
          id?: string
          insurance_coverage_zone?: string
          insurance_name?: string
          insurance_policy_number?: string
          late_penalty_text?: string
          legal_form?: string
          next_sequence_number?: number
          payment_methods?: string
          payment_terms_days?: number
          payment_terms_text?: string
          quote_prefix?: string
          rcs_city?: string
          rcs_number?: string
          recovery_indemnity_amount?: number
          rights_transfer_clause?: string
          rights_transfer_enabled?: boolean
          rights_transfer_rate?: number
          share_capital?: string
          siren?: string
          training_declaration_number?: string
          updated_at?: string
          vat_exempt?: boolean
          vat_exempt_text?: string
          vat_number?: string
        }
        Relationships: []
      }
      quotes: {
        Row: {
          challenge_html: string | null
          client_address: string
          client_city: string
          client_company: string
          client_email: string | null
          client_signature_data: string | null
          client_signature_date: string | null
          client_signature_name: string | null
          client_siren: string | null
          client_vat_number: string | null
          client_zip: string
          created_at: string
          crm_card_id: string
          email_body: string | null
          email_sent_at: string | null
          email_subject: string | null
          expiry_date: string
          id: string
          instructions: string | null
          issue_date: string
          line_items: NonNullable<Json>
          loom_script: string | null
          loom_url: string | null
          pdf_path: string | null
          quote_number: string
          rights_transfer_amount: number | null
          rights_transfer_enabled: boolean
          rights_transfer_rate: number | null
          sale_type: string
          status: string
          synthesis: string | null
          total_ht: number
          total_ttc: number
          total_vat: number
          training_followup: Json | null
          travel_data: Json | null
          updated_at: string
          workflow_step: number | null
        }
        ComputedFields: never
        Insert: {
          challenge_html?: string | null
          client_address?: string
          client_city?: string
          client_company?: string
          client_email?: string | null
          client_signature_data?: string | null
          client_signature_date?: string | null
          client_signature_name?: string | null
          client_siren?: string | null
          client_vat_number?: string | null
          client_zip?: string
          created_at?: string
          crm_card_id: string
          email_body?: string | null
          email_sent_at?: string | null
          email_subject?: string | null
          expiry_date: string
          id?: string
          instructions?: string | null
          issue_date?: string
          line_items?: NonNullable<Json>
          loom_script?: string | null
          loom_url?: string | null
          pdf_path?: string | null
          quote_number: string
          rights_transfer_amount?: number | null
          rights_transfer_enabled?: boolean
          rights_transfer_rate?: number | null
          sale_type?: string
          status?: string
          synthesis?: string | null
          total_ht?: number
          total_ttc?: number
          total_vat?: number
          training_followup?: Json | null
          travel_data?: Json | null
          updated_at?: string
          workflow_step?: number | null
        }
        Update: {
          challenge_html?: string | null
          client_address?: string
          client_city?: string
          client_company?: string
          client_email?: string | null
          client_signature_data?: string | null
          client_signature_date?: string | null
          client_signature_name?: string | null
          client_siren?: string | null
          client_vat_number?: string | null
          client_zip?: string
          created_at?: string
          crm_card_id?: string
          email_body?: string | null
          email_sent_at?: string | null
          email_subject?: string | null
          expiry_date?: string
          id?: string
          instructions?: string | null
          issue_date?: string
          line_items?: NonNullable<Json>
          loom_script?: string | null
          loom_url?: string | null
          pdf_path?: string | null
          quote_number?: string
          rights_transfer_amount?: number | null
          rights_transfer_enabled?: boolean
          rights_transfer_rate?: number | null
          sale_type?: string
          status?: string
          synthesis?: string | null
          total_ht?: number
          total_ttc?: number
          total_vat?: number
          training_followup?: Json | null
          travel_data?: Json | null
          updated_at?: string
          workflow_step?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_crm_card_id_fkey"
            columns: ["crm_card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      reclamations: {
        Row: {
          acknowledgement_sent_at: string | null
          actions_decided: string | null
          ai_analysis: string | null
          ai_response_draft: string | null
          canal: string | null
          client_email: string | null
          client_name: string | null
          created_at: string
          created_by: string | null
          date_reclamation: string | null
          description: string | null
          id: string
          mission_id: string | null
          problem_type: string | null
          qualiopi_summary: string | null
          response_date: string | null
          response_sent: string | null
          severity: string | null
          status: string
          token: string
          training_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          acknowledgement_sent_at?: string | null
          actions_decided?: string | null
          ai_analysis?: string | null
          ai_response_draft?: string | null
          canal?: string | null
          client_email?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          date_reclamation?: string | null
          description?: string | null
          id?: string
          mission_id?: string | null
          problem_type?: string | null
          qualiopi_summary?: string | null
          response_date?: string | null
          response_sent?: string | null
          severity?: string | null
          status?: string
          token: string
          training_id?: string | null
          updated_at?: string
        }
        Update: {
          acknowledgement_sent_at?: string | null
          actions_decided?: string | null
          ai_analysis?: string | null
          ai_response_draft?: string | null
          canal?: string | null
          client_email?: string | null
          client_name?: string | null
          created_at?: string
          created_by?: string | null
          date_reclamation?: string | null
          description?: string | null
          id?: string
          mission_id?: string | null
          problem_type?: string | null
          qualiopi_summary?: string | null
          response_date?: string | null
          response_sent?: string | null
          severity?: string | null
          status?: string
          token?: string
          training_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reclamations_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reclamations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      review_comments: {
        Row: {
          assigned_to: string | null
          author_id: string
          card_id: string | null
          comment_type: string | null
          content: string
          created_at: string
          id: string
          image_url: string | null
          mentioned_user_ids: string[] | null
          parent_comment_id: string | null
          proposed_correction: string | null
          resolved_at: string | null
          review_id: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          author_id: string
          card_id?: string | null
          comment_type?: string | null
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          mentioned_user_ids?: string[] | null
          parent_comment_id?: string | null
          proposed_correction?: string | null
          resolved_at?: string | null
          review_id?: string | null
          status?: string | null
        }
        Update: {
          assigned_to?: string | null
          author_id?: string
          card_id?: string | null
          comment_type?: string | null
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          mentioned_user_ids?: string[] | null
          parent_comment_id?: string | null
          proposed_correction?: string | null
          resolved_at?: string | null
          review_id?: string | null
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "review_comments_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "content_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_comments_parent_comment_id_fkey"
            columns: ["parent_comment_id"]
            isOneToOne: false
            referencedRelation: "review_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_comments_review_id_fkey"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "content_reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      scheduled_emails: {
        Row: {
          created_at: string
          email_type: string
          error_message: string | null
          id: string
          participant_id: string | null
          scheduled_for: string
          sent_at: string | null
          status: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email_type: string
          error_message?: string | null
          id?: string
          participant_id?: string | null
          scheduled_for: string
          sent_at?: string | null
          status?: string
          training_id: string
        }
        Update: {
          created_at?: string
          email_type?: string
          error_message?: string | null
          id?: string
          participant_id?: string | null
          scheduled_for?: string
          sent_at?: string | null
          status?: string
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "scheduled_emails_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scheduled_emails_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      sent_emails_log: {
        Row: {
          cc_emails: string[] | null
          email_type: string | null
          html_content: string
          id: string
          participant_id: string | null
          recipient_email: string
          resend_email_id: string | null
          sent_at: string
          subject: string
          training_id: string | null
        }
        ComputedFields: never
        Insert: {
          cc_emails?: string[] | null
          email_type?: string | null
          html_content: string
          id?: string
          participant_id?: string | null
          recipient_email: string
          resend_email_id?: string | null
          sent_at?: string
          subject: string
          training_id?: string | null
        }
        Update: {
          cc_emails?: string[] | null
          email_type?: string | null
          html_content?: string
          id?: string
          participant_id?: string | null
          recipient_email?: string
          resend_email_id?: string | null
          sent_at?: string
          subject?: string
          training_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sent_emails_log_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sent_emails_log_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      session_start_notifications: {
        Row: {
          created_at: string
          id: string
          participants_count: number | null
          period: string
          signature_sent_at: string | null
          trainer_notified_at: string | null
          training_schedule_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          participants_count?: number | null
          period: string
          signature_sent_at?: string | null
          trainer_notified_at?: string | null
          training_schedule_id: string
        }
        Update: {
          created_at?: string
          id?: string
          participants_count?: number | null
          period?: string
          signature_sent_at?: string | null
          trainer_notified_at?: string | null
          training_schedule_id?: string
        }
        Relationships: []
      }
      social_calendar_notes: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          day: string
          id: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          created_by?: string | null
          day: string
          id?: string
          text: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          day?: string
          id?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      social_channels: {
        Row: {
          abbreviation: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          text_limit: number | null
        }
        ComputedFields: never
        Insert: {
          abbreviation: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          text_limit?: number | null
        }
        Update: {
          abbreviation?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          text_limit?: number | null
        }
        Relationships: []
      }
      social_content_group_themes: {
        Row: {
          group_id: string
          theme_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          theme_id: string
        }
        Update: {
          group_id?: string
          theme_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_content_group_themes_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "social_content_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_content_group_themes_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "social_themes"
            referencedColumns: ["id"]
          },
        ]
      }
      social_content_groups: {
        Row: {
          check_links_checked: boolean
          check_proofread: boolean
          check_text_ready: boolean
          check_visual_ready: boolean
          created_at: string
          created_by: string | null
          editorial_category: string | null
          format: string
          id: string
          internal_notes: string | null
          origin: string
          sync: boolean
          theme_id: string | null
          title: string | null
          updated_at: string
          validated_at: string | null
          validated_by: string | null
          visual_composition: string | null
          visual_elements: string | null
          visual_message: string | null
          visual_slides: NonNullable<Json>
          visual_texts: string | null
          visual_type: string | null
        }
        ComputedFields: never
        Insert: {
          check_links_checked?: boolean
          check_proofread?: boolean
          check_text_ready?: boolean
          check_visual_ready?: boolean
          created_at?: string
          created_by?: string | null
          editorial_category?: string | null
          format?: string
          id?: string
          internal_notes?: string | null
          origin?: string
          sync?: boolean
          theme_id?: string | null
          title?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          visual_composition?: string | null
          visual_elements?: string | null
          visual_message?: string | null
          visual_slides?: NonNullable<Json>
          visual_texts?: string | null
          visual_type?: string | null
        }
        Update: {
          check_links_checked?: boolean
          check_proofread?: boolean
          check_text_ready?: boolean
          check_visual_ready?: boolean
          created_at?: string
          created_by?: string | null
          editorial_category?: string | null
          format?: string
          id?: string
          internal_notes?: string | null
          origin?: string
          sync?: boolean
          theme_id?: string | null
          title?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
          visual_composition?: string | null
          visual_elements?: string | null
          visual_message?: string | null
          visual_slides?: NonNullable<Json>
          visual_texts?: string | null
          visual_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_content_groups_theme_id_fkey"
            columns: ["theme_id"]
            isOneToOne: false
            referencedRelation: "social_themes"
            referencedColumns: ["id"]
          },
        ]
      }
      social_content_sources: {
        Row: {
          content_card_id: string | null
          created_at: string
          group_id: string
          id: string
          label: string | null
          position: number
          url: string | null
        }
        ComputedFields: never
        Insert: {
          content_card_id?: string | null
          created_at?: string
          group_id: string
          id?: string
          label?: string | null
          position?: number
          url?: string | null
        }
        Update: {
          content_card_id?: string | null
          created_at?: string
          group_id?: string
          id?: string
          label?: string | null
          position?: number
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_content_sources_content_card_id_fkey"
            columns: ["content_card_id"]
            isOneToOne: false
            referencedRelation: "content_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_content_sources_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "social_content_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      social_post_media: {
        Row: {
          created_at: string
          id: string
          media_id: string
          position: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          media_id: string
          position: number
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          media_id?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_post_media_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "social_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      social_posts: {
        Row: {
          canva_design_id: string | null
          canva_url: string | null
          channel_id: string
          created_at: string
          group_id: string
          id: string
          media_id: string | null
          publication_status: string
          scheduled_at: string | null
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          canva_design_id?: string | null
          canva_url?: string | null
          channel_id: string
          created_at?: string
          group_id: string
          id?: string
          media_id?: string | null
          publication_status?: string
          scheduled_at?: string | null
          text?: string
          updated_at?: string
        }
        Update: {
          canva_design_id?: string | null
          canva_url?: string | null
          channel_id?: string
          created_at?: string
          group_id?: string
          id?: string
          media_id?: string | null
          publication_status?: string
          scheduled_at?: string | null
          text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "social_channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "social_content_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_media_id_fkey"
            columns: ["media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
        ]
      }
      social_themes: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      sponsor_cold_evaluations: {
        Row: {
          attentes_satisfaites: string | null
          axes_amelioration: string | null
          commentaires_libres: string | null
          communication_satisfaisante: boolean | null
          company: string | null
          consent_publication: boolean | null
          created_at: string | null
          date_envoi: string | null
          date_premiere_ouverture: string | null
          date_relance: string | null
          date_soumission: string | null
          description_impact: string | null
          etat: string
          id: string
          impact_competences: string | null
          message_recommandation: string | null
          objectifs_atteints: string | null
          organisation_satisfaisante: boolean | null
          participant_id: string | null
          points_forts: string | null
          recommandation: string | null
          satisfaction_globale: number | null
          sponsor_email: string | null
          sponsor_name: string | null
          token: string
          training_end_date: string | null
          training_id: string
          training_name: string | null
          training_start_date: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          attentes_satisfaites?: string | null
          axes_amelioration?: string | null
          commentaires_libres?: string | null
          communication_satisfaisante?: boolean | null
          company?: string | null
          consent_publication?: boolean | null
          created_at?: string | null
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_relance?: string | null
          date_soumission?: string | null
          description_impact?: string | null
          etat?: string
          id?: string
          impact_competences?: string | null
          message_recommandation?: string | null
          objectifs_atteints?: string | null
          organisation_satisfaisante?: boolean | null
          participant_id?: string | null
          points_forts?: string | null
          recommandation?: string | null
          satisfaction_globale?: number | null
          sponsor_email?: string | null
          sponsor_name?: string | null
          token: string
          training_end_date?: string | null
          training_id: string
          training_name?: string | null
          training_start_date?: string | null
          updated_at?: string | null
        }
        Update: {
          attentes_satisfaites?: string | null
          axes_amelioration?: string | null
          commentaires_libres?: string | null
          communication_satisfaisante?: boolean | null
          company?: string | null
          consent_publication?: boolean | null
          created_at?: string | null
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_relance?: string | null
          date_soumission?: string | null
          description_impact?: string | null
          etat?: string
          id?: string
          impact_competences?: string | null
          message_recommandation?: string | null
          objectifs_atteints?: string | null
          organisation_satisfaisante?: boolean | null
          participant_id?: string | null
          points_forts?: string | null
          recommandation?: string | null
          satisfaction_globale?: number | null
          sponsor_email?: string | null
          sponsor_name?: string | null
          token?: string
          training_end_date?: string | null
          training_id?: string
          training_name?: string | null
          training_start_date?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sponsor_cold_evaluations_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsor_cold_evaluations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      stakeholder_appreciations: {
        Row: {
          axes_amelioration: string | null
          commentaires: string | null
          created_at: string
          created_by: string | null
          date_envoi: string | null
          date_reception: string | null
          id: string
          points_forts: string | null
          satisfaction_globale: number | null
          stakeholder_email: string | null
          stakeholder_name: string
          stakeholder_type: string
          status: string
          token: string
          training_id: string | null
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          axes_amelioration?: string | null
          commentaires?: string | null
          created_at?: string
          created_by?: string | null
          date_envoi?: string | null
          date_reception?: string | null
          id?: string
          points_forts?: string | null
          satisfaction_globale?: number | null
          stakeholder_email?: string | null
          stakeholder_name: string
          stakeholder_type: string
          status?: string
          token: string
          training_id?: string | null
          updated_at?: string
          year?: number
        }
        Update: {
          axes_amelioration?: string | null
          commentaires?: string | null
          created_at?: string
          created_by?: string | null
          date_envoi?: string | null
          date_reception?: string | null
          id?: string
          points_forts?: string | null
          satisfaction_globale?: number | null
          stakeholder_email?: string | null
          stakeholder_name?: string
          stakeholder_type?: string
          status?: string
          token?: string
          training_id?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "stakeholder_appreciations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          org_id: string
          plan_id: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          trial_end: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          org_id: string
          plan_id: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          org_id?: string
          plan_id?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          trial_end?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "billing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      supertilt_actions: {
        Row: {
          assigned_to: string | null
          board: string
          column_id: string | null
          completed_at: string | null
          created_at: string
          deadline: string | null
          description: string | null
          id: string
          is_completed: boolean
          mission_id: string | null
          position: number
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          board?: string
          column_id?: string | null
          completed_at?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          is_completed?: boolean
          mission_id?: string | null
          position?: number
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          board?: string
          column_id?: string | null
          completed_at?: string | null
          created_at?: string
          deadline?: string | null
          description?: string | null
          id?: string
          is_completed?: boolean
          mission_id?: string | null
          position?: number
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "supertilt_actions_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      supertilt_columns: {
        Row: {
          board: string
          created_at: string
          id: string
          name: string
          position: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          board?: string
          created_at?: string
          id?: string
          name: string
          position?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          board?: string
          created_at?: string
          id?: string
          name?: string
          position?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      supertilt_settings: {
        Row: {
          key: string
          updated_at: string
          value: Json | null
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: Json | null
        }
        Update: {
          key?: string
          updated_at?: string
          value?: Json | null
        }
        Relationships: []
      }
      support_ticket_attachments: {
        Row: {
          created_at: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          mime_type: string | null
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          ticket_id: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          mime_type?: string | null
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_attachments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          ai_analysis: Json | null
          archived_at: string | null
          assigned_to: string | null
          branch_url: string | null
          coding_error: string | null
          coding_status: string | null
          coding_summary: string | null
          created_at: string
          description: string
          discussion_requested_at: string | null
          id: string
          learner_category: string | null
          page_url: string | null
          position: number
          priority: string
          resolution_notes: string | null
          resolved_at: string | null
          screenshot_url: string | null
          status: string
          submitted_by: string | null
          submitted_by_email: string | null
          ticket_number: string
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: Json | null
          archived_at?: string | null
          assigned_to?: string | null
          branch_url?: string | null
          coding_error?: string | null
          coding_status?: string | null
          coding_summary?: string | null
          created_at?: string
          description: string
          discussion_requested_at?: string | null
          id?: string
          learner_category?: string | null
          page_url?: string | null
          position?: number
          priority?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          screenshot_url?: string | null
          status?: string
          submitted_by?: string | null
          submitted_by_email?: string | null
          ticket_number: string
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          ai_analysis?: Json | null
          archived_at?: string | null
          assigned_to?: string | null
          branch_url?: string | null
          coding_error?: string | null
          coding_status?: string | null
          coding_summary?: string | null
          created_at?: string
          description?: string
          discussion_requested_at?: string | null
          id?: string
          learner_category?: string | null
          page_url?: string | null
          position?: number
          priority?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          screenshot_url?: string | null
          status?: string
          submitted_by?: string | null
          submitted_by_email?: string | null
          ticket_number?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      tender_documents: {
        Row: {
          ai_analysis: Json | null
          ai_analysis_at: string | null
          ai_analysis_model: string | null
          ai_error: string | null
          created_at: string
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          mime_type: string | null
          storage_path: string
          tender_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          ai_analysis?: Json | null
          ai_analysis_at?: string | null
          ai_analysis_model?: string | null
          ai_error?: string | null
          created_at?: string
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          mime_type?: string | null
          storage_path: string
          tender_id: string
          uploaded_by?: string | null
        }
        Update: {
          ai_analysis?: Json | null
          ai_analysis_at?: string | null
          ai_analysis_model?: string | null
          ai_error?: string | null
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          mime_type?: string | null
          storage_path?: string
          tender_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tender_documents_tender_id_fkey"
            columns: ["tender_id"]
            isOneToOne: false
            referencedRelation: "tender_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      tender_opportunities: {
        Row: {
          acheteur: string | null
          ai_summary: Json | null
          ai_summary_at: string | null
          ai_summary_model: string | null
          code_departement: string[]
          cpv_codes: string[]
          created_at: string
          crm_card_id: string | null
          datelimitereponse: string | null
          dateparution: string | null
          decision: NonNullable<Json>
          dedup_key: string | null
          duplicate_of: string | null
          famille_libelle: string | null
          filter_reason: string | null
          id: string
          matched_on: string[]
          nature: string | null
          no_go_detail: string | null
          no_go_reason: string | null
          objet: string | null
          parse_error: string | null
          raw: Json | null
          reviewed_at: string | null
          reviewed_by: string | null
          score: number
          source: string
          source_email_id: string | null
          source_ref: string
          status: string
          type_marche: string | null
          updated_at: string
          url_avis: string | null
        }
        ComputedFields: never
        Insert: {
          acheteur?: string | null
          ai_summary?: Json | null
          ai_summary_at?: string | null
          ai_summary_model?: string | null
          code_departement?: string[]
          cpv_codes?: string[]
          created_at?: string
          crm_card_id?: string | null
          datelimitereponse?: string | null
          dateparution?: string | null
          decision?: NonNullable<Json>
          dedup_key?: string | null
          duplicate_of?: string | null
          famille_libelle?: string | null
          filter_reason?: string | null
          id?: string
          matched_on?: string[]
          nature?: string | null
          no_go_detail?: string | null
          no_go_reason?: string | null
          objet?: string | null
          parse_error?: string | null
          raw?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number
          source: string
          source_email_id?: string | null
          source_ref: string
          status?: string
          type_marche?: string | null
          updated_at?: string
          url_avis?: string | null
        }
        Update: {
          acheteur?: string | null
          ai_summary?: Json | null
          ai_summary_at?: string | null
          ai_summary_model?: string | null
          code_departement?: string[]
          cpv_codes?: string[]
          created_at?: string
          crm_card_id?: string | null
          datelimitereponse?: string | null
          dateparution?: string | null
          decision?: NonNullable<Json>
          dedup_key?: string | null
          duplicate_of?: string | null
          famille_libelle?: string | null
          filter_reason?: string | null
          id?: string
          matched_on?: string[]
          nature?: string | null
          no_go_detail?: string | null
          no_go_reason?: string | null
          objet?: string | null
          parse_error?: string | null
          raw?: Json | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          score?: number
          source?: string
          source_email_id?: string | null
          source_ref?: string
          status?: string
          type_marche?: string | null
          updated_at?: string
          url_avis?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tender_opportunities_crm_card_id_fkey"
            columns: ["crm_card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tender_opportunities_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "tender_opportunities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tender_opportunities_source_email_id_fkey"
            columns: ["source_email_id"]
            isOneToOne: false
            referencedRelation: "inbound_emails"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonial_requests: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          created_at: string
          done_at: string | null
          done_by: string | null
          id: string
          mission_id: string | null
          note: string | null
          source: string
          source_draft_id: string | null
          status: string
          training_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          mission_id?: string | null
          note?: string | null
          source?: string
          source_draft_id?: string | null
          status?: string
          training_id?: string | null
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          mission_id?: string | null
          note?: string | null
          source?: string
          source_draft_id?: string | null
          status?: string
          training_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "testimonial_requests_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      testimonials: {
        Row: {
          client_name: string | null
          company: string | null
          created_at: string
          drive_file_id: string | null
          drive_file_name: string | null
          id: string
          metadata: NonNullable<Json>
          published_at: string | null
          raw_transcript: string | null
          reviewer_notes: string | null
          service_type: string | null
          source_transcript_id: string | null
          status: string
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          client_name?: string | null
          company?: string | null
          created_at?: string
          drive_file_id?: string | null
          drive_file_name?: string | null
          id?: string
          metadata?: NonNullable<Json>
          published_at?: string | null
          raw_transcript?: string | null
          reviewer_notes?: string | null
          service_type?: string | null
          source_transcript_id?: string | null
          status?: string
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          client_name?: string | null
          company?: string | null
          created_at?: string
          drive_file_id?: string | null
          drive_file_name?: string | null
          id?: string
          metadata?: NonNullable<Json>
          published_at?: string | null
          raw_transcript?: string | null
          reviewer_notes?: string | null
          service_type?: string | null
          source_transcript_id?: string | null
          status?: string
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "testimonials_source_transcript_id_fkey"
            columns: ["source_transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          created_at: string
          description: string
          duration_minutes: number
          entry_date: string
          github_pr_number: number | null
          github_pr_url: string | null
          id: string
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          duration_minutes: number
          entry_date: string
          github_pr_number?: number | null
          github_pr_url?: string | null
          id?: string
          source?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          duration_minutes?: number
          entry_date?: string
          github_pr_number?: number | null
          github_pr_url?: string | null
          id?: string
          source?: string
          updated_at?: string
        }
        Relationships: []
      }
      trainer_attendance_signatures: {
        Row: {
          created_at: string | null
          id: string
          period: string
          schedule_date: string
          signature_data: string | null
          signed_at: string | null
          trainer_name: string | null
          training_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          period: string
          schedule_date: string
          signature_data?: string | null
          signed_at?: string | null
          trainer_name?: string | null
          training_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          period?: string
          schedule_date?: string
          signature_data?: string | null
          signed_at?: string | null
          trainer_name?: string | null
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_attendance_signatures_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      trainer_documents: {
        Row: {
          created_at: string
          document_type: string
          file_name: string
          file_url: string
          id: string
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          document_type?: string
          file_name: string
          file_url: string
          id?: string
          trainer_id: string
        }
        Update: {
          created_at?: string
          document_type?: string
          file_name?: string
          file_url?: string
          id?: string
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_documents_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
        ]
      }
      trainer_evaluations: {
        Row: {
          axes_amelioration: string | null
          commentaires: string | null
          created_at: string
          created_by: string | null
          date_submitted: string | null
          email_sent_at: string | null
          id: string
          points_forts: string | null
          satisfaction_globale: number | null
          status: string
          token: string
          trainer_email: string | null
          trainer_name: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          axes_amelioration?: string | null
          commentaires?: string | null
          created_at?: string
          created_by?: string | null
          date_submitted?: string | null
          email_sent_at?: string | null
          id?: string
          points_forts?: string | null
          satisfaction_globale?: number | null
          status?: string
          token: string
          trainer_email?: string | null
          trainer_name: string
          training_id: string
          updated_at?: string
        }
        Update: {
          axes_amelioration?: string | null
          commentaires?: string | null
          created_at?: string
          created_by?: string | null
          date_submitted?: string | null
          email_sent_at?: string | null
          id?: string
          points_forts?: string | null
          satisfaction_globale?: number | null
          status?: string
          token?: string
          trainer_email?: string | null
          trainer_name?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_evaluations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      trainer_training_adequacy: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          trainer_id: string
          training_id: string
          validated_at: string
          validated_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          trainer_id: string
          training_id: string
          validated_at?: string
          validated_by: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          trainer_id?: string
          training_id?: string
          validated_at?: string
          validated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_training_adequacy_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainer_training_adequacy_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      trainers: {
        Row: {
          booking_url: string | null
          competences: string[] | null
          created_at: string
          cv_url: string | null
          diplomes_certifications: string | null
          email: string
          first_name: string
          formations_suivies: Json | null
          id: string
          is_default: boolean | null
          last_name: string
          linkedin_url: string | null
          phone: string | null
          photo_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_url?: string | null
          competences?: string[] | null
          created_at?: string
          cv_url?: string | null
          diplomes_certifications?: string | null
          email: string
          first_name: string
          formations_suivies?: Json | null
          id?: string
          is_default?: boolean | null
          last_name: string
          linkedin_url?: string | null
          phone?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Update: {
          booking_url?: string | null
          competences?: string[] | null
          created_at?: string
          cv_url?: string | null
          diplomes_certifications?: string | null
          email?: string
          first_name?: string
          formations_suivies?: Json | null
          id?: string
          is_default?: boolean | null
          last_name?: string
          linkedin_url?: string | null
          phone?: string | null
          photo_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      training_actions: {
        Row: {
          assigned_user_email: string
          assigned_user_name: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          description: string
          due_date: string
          id: string
          reminder_sent_at: string | null
          status: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_email: string
          assigned_user_name?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description: string
          due_date: string
          id?: string
          reminder_sent_at?: string | null
          status?: string
          training_id: string
        }
        Update: {
          assigned_user_email?: string
          assigned_user_name?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          description?: string
          due_date?: string
          id?: string
          reminder_sent_at?: string | null
          status?: string
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_actions_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_coaching_slots: {
        Row: {
          created_at: string
          duration_minutes: number
          id: string
          meeting_url: string | null
          notes: string | null
          participant_id: string | null
          scheduled_at: string
          status: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_minutes?: number
          id?: string
          meeting_url?: string | null
          notes?: string | null
          participant_id?: string | null
          scheduled_at: string
          status?: string
          training_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_minutes?: number
          id?: string
          meeting_url?: string | null
          notes?: string | null
          participant_id?: string | null
          scheduled_at?: string
          status?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_coaching_slots_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_coaching_slots_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_documents: {
        Row: {
          created_at: string | null
          file_name: string
          file_size: number | null
          file_url: string
          id: string
          training_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          file_name: string
          file_size?: number | null
          file_url: string
          id?: string
          training_id: string
          uploaded_by?: string | null
        }
        Update: {
          created_at?: string | null
          file_name?: string
          file_size?: number | null
          file_url?: string
          id?: string
          training_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "training_documents_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_evaluations: {
        Row: {
          amelioration_suggeree: string | null
          appreciation_generale: number | null
          appreciations_prises_en_compte: string | null
          certificate_url: string | null
          company: string | null
          conditions_info_satisfaisantes: boolean | null
          consent_publication: boolean | null
          created_at: string
          date_envoi: string | null
          date_premiere_ouverture: string | null
          date_soumission: string | null
          delai_application: string | null
          email: string | null
          equilibre_theorie_pratique: string | null
          etat: string
          first_name: string | null
          formation_adaptee_public: boolean | null
          freins_application: string | null
          id: string
          last_name: string | null
          learndash_course_id: number | null
          message_recommandation: string | null
          objectif_prioritaire: string | null
          objectifs_evaluation: Json | null
          participant_id: string | null
          qualification_intervenant_adequate: boolean | null
          recommandation: string | null
          remarques_libres: string | null
          rythme: string | null
          site_comment_published_at: string | null
          site_comment_published_by: string | null
          token: string
          training_id: string | null
          updated_at: string
          woocommerce_product_id: number | null
        }
        ComputedFields: never
        Insert: {
          amelioration_suggeree?: string | null
          appreciation_generale?: number | null
          appreciations_prises_en_compte?: string | null
          certificate_url?: string | null
          company?: string | null
          conditions_info_satisfaisantes?: boolean | null
          consent_publication?: boolean | null
          created_at?: string
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_soumission?: string | null
          delai_application?: string | null
          email?: string | null
          equilibre_theorie_pratique?: string | null
          etat?: string
          first_name?: string | null
          formation_adaptee_public?: boolean | null
          freins_application?: string | null
          id?: string
          last_name?: string | null
          learndash_course_id?: number | null
          message_recommandation?: string | null
          objectif_prioritaire?: string | null
          objectifs_evaluation?: Json | null
          participant_id?: string | null
          qualification_intervenant_adequate?: boolean | null
          recommandation?: string | null
          remarques_libres?: string | null
          rythme?: string | null
          site_comment_published_at?: string | null
          site_comment_published_by?: string | null
          token: string
          training_id?: string | null
          updated_at?: string
          woocommerce_product_id?: number | null
        }
        Update: {
          amelioration_suggeree?: string | null
          appreciation_generale?: number | null
          appreciations_prises_en_compte?: string | null
          certificate_url?: string | null
          company?: string | null
          conditions_info_satisfaisantes?: boolean | null
          consent_publication?: boolean | null
          created_at?: string
          date_envoi?: string | null
          date_premiere_ouverture?: string | null
          date_soumission?: string | null
          delai_application?: string | null
          email?: string | null
          equilibre_theorie_pratique?: string | null
          etat?: string
          first_name?: string | null
          formation_adaptee_public?: boolean | null
          freins_application?: string | null
          id?: string
          last_name?: string | null
          learndash_course_id?: number | null
          message_recommandation?: string | null
          objectif_prioritaire?: string | null
          objectifs_evaluation?: Json | null
          participant_id?: string | null
          qualification_intervenant_adequate?: boolean | null
          recommandation?: string | null
          remarques_libres?: string | null
          rythme?: string | null
          site_comment_published_at?: string | null
          site_comment_published_by?: string | null
          token?: string
          training_id?: string | null
          updated_at?: string
          woocommerce_product_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "training_evaluations_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_evaluations_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_feedbacks: {
        Row: {
          author_name: string | null
          author_role: string
          consent_publication: boolean
          content: string
          created_at: string
          created_by: string | null
          follow_up: string | null
          follow_up_done_at: string | null
          gmail_message_id: string | null
          id: string
          participant_id: string | null
          received_at: string
          source: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_name?: string | null
          author_role?: string
          consent_publication?: boolean
          content: string
          created_at?: string
          created_by?: string | null
          follow_up?: string | null
          follow_up_done_at?: string | null
          gmail_message_id?: string | null
          id?: string
          participant_id?: string | null
          received_at?: string
          source?: string
          training_id: string
          updated_at?: string
        }
        Update: {
          author_name?: string | null
          author_role?: string
          consent_publication?: boolean
          content?: string
          created_at?: string
          created_by?: string | null
          follow_up?: string | null
          follow_up_done_at?: string | null
          gmail_message_id?: string | null
          id?: string
          participant_id?: string | null
          received_at?: string
          source?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_feedbacks_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_feedbacks_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_formulas: {
        Row: {
          created_at: string
          formula_id: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          formula_id: string
          training_id: string
        }
        Update: {
          created_at?: string
          formula_id?: string
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_formulas_formula_id_fkey"
            columns: ["formula_id"]
            isOneToOne: false
            referencedRelation: "formation_formulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_formulas_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_live_meetings: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number
          email_content: string | null
          id: string
          meeting_type: string
          meeting_url: string | null
          replay_url: string | null
          run_notes: string | null
          scheduled_at: string
          status: string
          title: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number
          email_content?: string | null
          id?: string
          meeting_type?: string
          meeting_url?: string | null
          replay_url?: string | null
          run_notes?: string | null
          scheduled_at: string
          status?: string
          title: string
          training_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number
          email_content?: string | null
          id?: string
          meeting_type?: string
          meeting_url?: string | null
          replay_url?: string | null
          run_notes?: string | null
          scheduled_at?: string
          status?: string
          title?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_live_meetings_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_media: {
        Row: {
          created_at: string | null
          created_by: string | null
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          mime_type: string | null
          position: number
          training_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          created_by?: string | null
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          mime_type?: string | null
          position?: number
          training_id: string
        }
        Update: {
          created_at?: string | null
          created_by?: string | null
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          mime_type?: string | null
          position?: number
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_media_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_participants: {
        Row: {
          added_at: string
          coaching_deadline: string | null
          coaching_sessions_completed: number
          coaching_sessions_total: number
          company: string | null
          company_address: string | null
          company_city: string | null
          company_zip: string | null
          convention_document_id: string | null
          convention_file_url: string | null
          convention_subrogation: boolean | null
          crm_card_id: string | null
          devis_signature_id: string | null
          email: string
          financeur_name: string | null
          financeur_same_as_sponsor: boolean | null
          financeur_url: string | null
          first_name: string | null
          formula: string | null
          formula_id: string | null
          id: string
          invoice_file_url: string | null
          last_name: string | null
          needs_survey_sent_at: string | null
          needs_survey_status: string
          needs_survey_token: string | null
          notes: string | null
          payment_mode: string
          payment_subrogation: boolean
          prerequisite_decision: string | null
          prerequisite_decision_by: string | null
          prerequisite_decision_date: string | null
          prerequisite_decision_questionnaire_id: string | null
          prerequisite_decision_reason: string | null
          repositioned_at: string | null
          repositioned_to_training_id: string | null
          signed_convention_url: string | null
          sold_price_ht: number | null
          source_financement_bpf: string | null
          sponsor_email: string | null
          sponsor_first_name: string | null
          sponsor_last_name: string | null
          sponsor_phone: string | null
          training_id: string
          type_stagiaire_bpf: string | null
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          coaching_deadline?: string | null
          coaching_sessions_completed?: number
          coaching_sessions_total?: number
          company?: string | null
          company_address?: string | null
          company_city?: string | null
          company_zip?: string | null
          convention_document_id?: string | null
          convention_file_url?: string | null
          convention_subrogation?: boolean | null
          crm_card_id?: string | null
          devis_signature_id?: string | null
          email: string
          financeur_name?: string | null
          financeur_same_as_sponsor?: boolean | null
          financeur_url?: string | null
          first_name?: string | null
          formula?: string | null
          formula_id?: string | null
          id?: string
          invoice_file_url?: string | null
          last_name?: string | null
          needs_survey_sent_at?: string | null
          needs_survey_status?: string
          needs_survey_token?: string | null
          notes?: string | null
          payment_mode?: string
          payment_subrogation?: boolean
          prerequisite_decision?: string | null
          prerequisite_decision_by?: string | null
          prerequisite_decision_date?: string | null
          prerequisite_decision_questionnaire_id?: string | null
          prerequisite_decision_reason?: string | null
          repositioned_at?: string | null
          repositioned_to_training_id?: string | null
          signed_convention_url?: string | null
          sold_price_ht?: number | null
          source_financement_bpf?: string | null
          sponsor_email?: string | null
          sponsor_first_name?: string | null
          sponsor_last_name?: string | null
          sponsor_phone?: string | null
          training_id: string
          type_stagiaire_bpf?: string | null
        }
        Update: {
          added_at?: string
          coaching_deadline?: string | null
          coaching_sessions_completed?: number
          coaching_sessions_total?: number
          company?: string | null
          company_address?: string | null
          company_city?: string | null
          company_zip?: string | null
          convention_document_id?: string | null
          convention_file_url?: string | null
          convention_subrogation?: boolean | null
          crm_card_id?: string | null
          devis_signature_id?: string | null
          email?: string
          financeur_name?: string | null
          financeur_same_as_sponsor?: boolean | null
          financeur_url?: string | null
          first_name?: string | null
          formula?: string | null
          formula_id?: string | null
          id?: string
          invoice_file_url?: string | null
          last_name?: string | null
          needs_survey_sent_at?: string | null
          needs_survey_status?: string
          needs_survey_token?: string | null
          notes?: string | null
          payment_mode?: string
          payment_subrogation?: boolean
          prerequisite_decision?: string | null
          prerequisite_decision_by?: string | null
          prerequisite_decision_date?: string | null
          prerequisite_decision_questionnaire_id?: string | null
          prerequisite_decision_reason?: string | null
          repositioned_at?: string | null
          repositioned_to_training_id?: string | null
          signed_convention_url?: string | null
          sold_price_ht?: number | null
          source_financement_bpf?: string | null
          sponsor_email?: string | null
          sponsor_first_name?: string | null
          sponsor_last_name?: string | null
          sponsor_phone?: string | null
          training_id?: string
          type_stagiaire_bpf?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "training_participants_crm_card_id_fkey"
            columns: ["crm_card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_participants_devis_signature_id_fkey"
            columns: ["devis_signature_id"]
            isOneToOne: false
            referencedRelation: "devis_signatures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_participants_formula_id_fkey"
            columns: ["formula_id"]
            isOneToOne: false
            referencedRelation: "formation_formulas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_participants_prerequisite_decision_questionnaire__fkey"
            columns: ["prerequisite_decision_questionnaire_id"]
            isOneToOne: false
            referencedRelation: "questionnaire_besoins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_participants_repositioned_to_training_id_fkey"
            columns: ["repositioned_to_training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_participants_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_schedules: {
        Row: {
          created_at: string
          day_date: string
          end_time: string
          id: string
          start_time: string
          training_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_date: string
          end_time: string
          id?: string
          start_time: string
          training_id: string
        }
        Update: {
          created_at?: string
          day_date?: string
          end_time?: string
          id?: string
          start_time?: string
          training_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_schedules_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_support_imports: {
        Row: {
          assigned_section_id: string | null
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          mime_type: string | null
          support_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_section_id?: string | null
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          mime_type?: string | null
          support_id: string
        }
        Update: {
          assigned_section_id?: string | null
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          mime_type?: string | null
          support_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_support_imports_assigned_section_id_fkey"
            columns: ["assigned_section_id"]
            isOneToOne: false
            referencedRelation: "training_support_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_support_imports_support_id_fkey"
            columns: ["support_id"]
            isOneToOne: false
            referencedRelation: "training_supports"
            referencedColumns: ["id"]
          },
        ]
      }
      training_support_media: {
        Row: {
          created_at: string
          file_name: string
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          mime_type: string | null
          position: number
          section_id: string
          support_id: string
          transcript: string | null
          transcript_summary: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          mime_type?: string | null
          position?: number
          section_id: string
          support_id: string
          transcript?: string | null
          transcript_summary?: string | null
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          mime_type?: string | null
          position?: number
          section_id?: string
          support_id?: string
          transcript?: string | null
          transcript_summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "training_support_media_section_id_fkey"
            columns: ["section_id"]
            isOneToOne: false
            referencedRelation: "training_support_sections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_support_media_support_id_fkey"
            columns: ["support_id"]
            isOneToOne: false
            referencedRelation: "training_supports"
            referencedColumns: ["id"]
          },
        ]
      }
      training_support_sections: {
        Row: {
          content: string
          created_at: string
          id: string
          is_resources: boolean
          position: number
          support_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          is_resources?: boolean
          position?: number
          support_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_resources?: boolean
          position?: number
          support_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_support_sections_support_id_fkey"
            columns: ["support_id"]
            isOneToOne: false
            referencedRelation: "training_supports"
            referencedColumns: ["id"]
          },
        ]
      }
      training_support_template_sections: {
        Row: {
          content: string
          created_at: string
          id: string
          position: number
          template_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          position?: number
          template_id: string
          title?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          position?: number
          template_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_support_template_sections_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "training_support_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      training_support_templates: {
        Row: {
          created_at: string
          created_by: string | null
          description: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      training_supports: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          is_published: boolean
          template_id: string | null
          title: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          template_id?: string | null
          title?: string
          training_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          is_published?: boolean
          template_id?: string | null
          title?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_supports_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "training_support_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_supports_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: true
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_survey_answers: {
        Row: {
          created_at: string
          id: string
          question_id: string
          response_id: string
          value: string | null
          values: Json | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          question_id: string
          response_id: string
          value?: string | null
          values?: Json | null
        }
        Update: {
          created_at?: string
          id?: string
          question_id?: string
          response_id?: string
          value?: string | null
          values?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "training_survey_answers_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "training_survey_questions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_survey_answers_response_id_fkey"
            columns: ["response_id"]
            isOneToOne: false
            referencedRelation: "training_survey_responses"
            referencedColumns: ["id"]
          },
        ]
      }
      training_survey_questions: {
        Row: {
          created_at: string
          description: string | null
          id: string
          label: string
          options: Json | null
          position: number
          required: boolean
          settings: Json | null
          survey_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          options?: Json | null
          position?: number
          required?: boolean
          settings?: Json | null
          survey_id: string
          type: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          label?: string
          options?: Json | null
          position?: number
          required?: boolean
          settings?: Json | null
          survey_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_survey_questions_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "training_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      training_survey_recipients: {
        Row: {
          created_at: string
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          last_reminded_at: string | null
          participant_id: string | null
          sent_at: string | null
          survey_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          last_reminded_at?: string | null
          participant_id?: string | null
          sent_at?: string | null
          survey_id: string
          token?: string
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          last_reminded_at?: string | null
          participant_id?: string | null
          sent_at?: string | null
          survey_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_survey_recipients_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_survey_recipients_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "training_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      training_survey_responses: {
        Row: {
          id: string
          recipient_id: string
          respondent_email: string | null
          respondent_name: string | null
          submitted_at: string
          survey_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          recipient_id: string
          respondent_email?: string | null
          respondent_name?: string | null
          submitted_at?: string
          survey_id: string
          updated_at?: string
        }
        Update: {
          id?: string
          recipient_id?: string
          respondent_email?: string | null
          respondent_name?: string | null
          submitted_at?: string
          survey_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_survey_responses_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "training_survey_recipients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "training_surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      training_surveys: {
        Row: {
          closes_at: string | null
          created_at: string
          created_by: string | null
          email_body: string | null
          email_subject: string | null
          id: string
          intro_message: string | null
          is_active: boolean
          sent_at: string | null
          thank_you_message: string
          title: string
          training_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          email_body?: string | null
          email_subject?: string | null
          id?: string
          intro_message?: string | null
          is_active?: boolean
          sent_at?: string | null
          thank_you_message?: string
          title?: string
          training_id: string
          updated_at?: string
        }
        Update: {
          closes_at?: string | null
          created_at?: string
          created_by?: string | null
          email_body?: string | null
          email_subject?: string | null
          id?: string
          intro_message?: string | null
          is_active?: boolean
          sent_at?: string | null
          thank_you_message?: string
          title?: string
          training_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_surveys_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      training_transcripts: {
        Row: {
          created_at: string
          created_by: string
          id: string
          training_id: string
          transcript_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string
          id?: string
          training_id: string
          transcript_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          training_id?: string
          transcript_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_transcripts_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_transcripts_transcript_id_fkey"
            columns: ["transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      training_venues: {
        Row: {
          access_instructions: string | null
          address: string
          city: string
          created_at: string
          email: string
          formal_address: boolean
          id: string
          name: string
          postal_code: string
          room_name: string | null
        }
        ComputedFields: never
        Insert: {
          access_instructions?: string | null
          address: string
          city: string
          created_at?: string
          email: string
          formal_address?: boolean
          id?: string
          name: string
          postal_code: string
          room_name?: string | null
        }
        Update: {
          access_instructions?: string | null
          address?: string
          city?: string
          created_at?: string
          email?: string
          formal_address?: boolean
          id?: string
          name?: string
          postal_code?: string
          room_name?: string | null
        }
        Relationships: []
      }
      trainings: {
        Row: {
          access_instructions: string | null
          admin_contact_email: string | null
          admin_contact_first_name: string | null
          admin_contact_last_name: string | null
          admin_contact_phone: string | null
          admin_contact_same_as_sponsor: boolean
          ancillary_fees_ht: number | null
          assigned_to: string | null
          attendance_sheets_urls: string[] | null
          cancellation_reason: string | null
          cancelled_at: string | null
          catalog_id: string | null
          client_address: string | null
          client_name: string
          commanditaire_of_name: string | null
          community_lms_course_id: string | null
          convention_file_url: string | null
          convention_subrogation: boolean | null
          created_at: string
          created_by: string
          crm_card_id: string | null
          devis_signature_id: string | null
          elearning_access_email_content: string | null
          end_date: string | null
          equipment_ready: boolean
          evaluation_link: string
          excluded_from_bpf_and_audit: boolean
          financeur_name: string | null
          financeur_same_as_sponsor: boolean
          financeur_url: string | null
          format_formation: string | null
          funder_appreciation: string | null
          funder_appreciation_date: string | null
          hotel_booked: boolean | null
          id: string
          invoice_file_url: string | null
          is_cancelled: boolean | null
          is_free: boolean
          location: string
          logistics_email_sent_at: string | null
          logistics_email_sent_to: string | null
          max_participants: number | null
          no_invoice_required: boolean
          no_prerequisites: boolean
          notes: string | null
          objectives: string[] | null
          org_id: string | null
          participants_formal_address: boolean
          payment_subrogation: boolean
          pedagogical_referent_designated_at: string | null
          pedagogical_referent_email: string | null
          pedagogical_referent_name: string | null
          prerequisites: string[] | null
          private_group_url: string | null
          program_file_url: string | null
          restaurant_booked: boolean | null
          room_rental_booked: boolean | null
          session_format: string | null
          session_type: string | null
          signed_convention_urls: string[] | null
          sold_price_ht: number | null
          source_financement_bpf: string | null
          specific_instructions: string | null
          sponsor_email: string | null
          sponsor_first_name: string | null
          sponsor_formal_address: boolean
          sponsor_last_name: string | null
          sponsor_phone: string | null
          start_date: string | null
          supertilt_link: string | null
          supports_file_name: string | null
          supports_lms_course_id: string | null
          supports_type: string
          supports_url: string | null
          train_booked: boolean | null
          trainer_id: string | null
          trainer_name: string
          training_name: string
          type_stagiaire_bpf: string | null
          updated_at: string
          venue_booking_sent_at: string | null
          venue_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_instructions?: string | null
          admin_contact_email?: string | null
          admin_contact_first_name?: string | null
          admin_contact_last_name?: string | null
          admin_contact_phone?: string | null
          admin_contact_same_as_sponsor?: boolean
          ancillary_fees_ht?: number | null
          assigned_to?: string | null
          attendance_sheets_urls?: string[] | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          catalog_id?: string | null
          client_address?: string | null
          client_name?: string
          commanditaire_of_name?: string | null
          community_lms_course_id?: string | null
          convention_file_url?: string | null
          convention_subrogation?: boolean | null
          created_at?: string
          created_by: string
          crm_card_id?: string | null
          devis_signature_id?: string | null
          elearning_access_email_content?: string | null
          end_date?: string | null
          equipment_ready?: boolean
          evaluation_link: string
          excluded_from_bpf_and_audit?: boolean
          financeur_name?: string | null
          financeur_same_as_sponsor?: boolean
          financeur_url?: string | null
          format_formation?: string | null
          funder_appreciation?: string | null
          funder_appreciation_date?: string | null
          hotel_booked?: boolean | null
          id?: string
          invoice_file_url?: string | null
          is_cancelled?: boolean | null
          is_free?: boolean
          location: string
          logistics_email_sent_at?: string | null
          logistics_email_sent_to?: string | null
          max_participants?: number | null
          no_invoice_required?: boolean
          no_prerequisites?: boolean
          notes?: string | null
          objectives?: string[] | null
          org_id?: string | null
          participants_formal_address?: boolean
          payment_subrogation?: boolean
          pedagogical_referent_designated_at?: string | null
          pedagogical_referent_email?: string | null
          pedagogical_referent_name?: string | null
          prerequisites?: string[] | null
          private_group_url?: string | null
          program_file_url?: string | null
          restaurant_booked?: boolean | null
          room_rental_booked?: boolean | null
          session_format?: string | null
          session_type?: string | null
          signed_convention_urls?: string[] | null
          sold_price_ht?: number | null
          source_financement_bpf?: string | null
          specific_instructions?: string | null
          sponsor_email?: string | null
          sponsor_first_name?: string | null
          sponsor_formal_address?: boolean
          sponsor_last_name?: string | null
          sponsor_phone?: string | null
          start_date?: string | null
          supertilt_link?: string | null
          supports_file_name?: string | null
          supports_lms_course_id?: string | null
          supports_type?: string
          supports_url?: string | null
          train_booked?: boolean | null
          trainer_id?: string | null
          trainer_name?: string
          training_name: string
          type_stagiaire_bpf?: string | null
          updated_at?: string
          venue_booking_sent_at?: string | null
          venue_id?: string | null
        }
        Update: {
          access_instructions?: string | null
          admin_contact_email?: string | null
          admin_contact_first_name?: string | null
          admin_contact_last_name?: string | null
          admin_contact_phone?: string | null
          admin_contact_same_as_sponsor?: boolean
          ancillary_fees_ht?: number | null
          assigned_to?: string | null
          attendance_sheets_urls?: string[] | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          catalog_id?: string | null
          client_address?: string | null
          client_name?: string
          commanditaire_of_name?: string | null
          community_lms_course_id?: string | null
          convention_file_url?: string | null
          convention_subrogation?: boolean | null
          created_at?: string
          created_by?: string
          crm_card_id?: string | null
          devis_signature_id?: string | null
          elearning_access_email_content?: string | null
          end_date?: string | null
          equipment_ready?: boolean
          evaluation_link?: string
          excluded_from_bpf_and_audit?: boolean
          financeur_name?: string | null
          financeur_same_as_sponsor?: boolean
          financeur_url?: string | null
          format_formation?: string | null
          funder_appreciation?: string | null
          funder_appreciation_date?: string | null
          hotel_booked?: boolean | null
          id?: string
          invoice_file_url?: string | null
          is_cancelled?: boolean | null
          is_free?: boolean
          location?: string
          logistics_email_sent_at?: string | null
          logistics_email_sent_to?: string | null
          max_participants?: number | null
          no_invoice_required?: boolean
          no_prerequisites?: boolean
          notes?: string | null
          objectives?: string[] | null
          org_id?: string | null
          participants_formal_address?: boolean
          payment_subrogation?: boolean
          pedagogical_referent_designated_at?: string | null
          pedagogical_referent_email?: string | null
          pedagogical_referent_name?: string | null
          prerequisites?: string[] | null
          private_group_url?: string | null
          program_file_url?: string | null
          restaurant_booked?: boolean | null
          room_rental_booked?: boolean | null
          session_format?: string | null
          session_type?: string | null
          signed_convention_urls?: string[] | null
          sold_price_ht?: number | null
          source_financement_bpf?: string | null
          specific_instructions?: string | null
          sponsor_email?: string | null
          sponsor_first_name?: string | null
          sponsor_formal_address?: boolean
          sponsor_last_name?: string | null
          sponsor_phone?: string | null
          start_date?: string | null
          supertilt_link?: string | null
          supports_file_name?: string | null
          supports_lms_course_id?: string | null
          supports_type?: string
          supports_url?: string | null
          train_booked?: boolean | null
          trainer_id?: string | null
          trainer_name?: string
          training_name?: string
          type_stagiaire_bpf?: string | null
          updated_at?: string
          venue_booking_sent_at?: string | null
          venue_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trainings_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "formation_configs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainings_community_lms_course_id_fkey"
            columns: ["community_lms_course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainings_crm_card_id_fkey"
            columns: ["crm_card_id"]
            isOneToOne: false
            referencedRelation: "crm_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainings_devis_signature_id_fkey"
            columns: ["devis_signature_id"]
            isOneToOne: false
            referencedRelation: "devis_signatures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainings_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainings_supports_lms_course_id_fkey"
            columns: ["supports_lms_course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainings_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "trainers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainings_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "training_venues"
            referencedColumns: ["id"]
          },
        ]
      }
      transcript_ai_prompts: {
        Row: {
          id: string
          kind: string
          model: string
          system_prompt: string
          updated_at: string
          user_prompt_template: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          kind: string
          model?: string
          system_prompt?: string
          updated_at?: string
          user_prompt_template?: string
        }
        Update: {
          id?: string
          kind?: string
          model?: string
          system_prompt?: string
          updated_at?: string
          user_prompt_template?: string
        }
        Relationships: []
      }
      transcript_generations: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          id: string
          kind: string
          model: string | null
          tags: string[]
          title_suggestion: string | null
          transcript_id: string
          updated_at: string
          variants: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          model?: string | null
          tags?: string[]
          title_suggestion?: string | null
          transcript_id: string
          updated_at?: string
          variants?: NonNullable<Json>
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          model?: string | null
          tags?: string[]
          title_suggestion?: string | null
          transcript_id?: string
          updated_at?: string
          variants?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "transcript_generations_transcript_id_fkey"
            columns: ["transcript_id"]
            isOneToOne: false
            referencedRelation: "transcripts"
            referencedColumns: ["id"]
          },
        ]
      }
      transcript_inventory_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          cursor: NonNullable<Json>
          errors: NonNullable<Json>
          id: string
          items: NonNullable<Json>
          source: string
          status: string
          summary: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by: string
          cursor?: NonNullable<Json>
          errors?: NonNullable<Json>
          id?: string
          items?: NonNullable<Json>
          source: string
          status?: string
          summary?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          cursor?: NonNullable<Json>
          errors?: NonNullable<Json>
          id?: string
          items?: NonNullable<Json>
          source?: string
          status?: string
          summary?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      transcript_repair_logs: {
        Row: {
          after_data: Json | null
          before_data: Json | null
          created_at: string
          created_by: string
          error_message: string | null
          external_id: string
          id: string
          run_id: string
          status: string
          transcript_id: string | null
        }
        ComputedFields: never
        Insert: {
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          created_by: string
          error_message?: string | null
          external_id: string
          id?: string
          run_id: string
          status: string
          transcript_id?: string | null
        }
        Update: {
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          created_by?: string
          error_message?: string | null
          external_id?: string
          id?: string
          run_id?: string
          status?: string
          transcript_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transcript_repair_logs_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "transcript_inventory_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      transcripts: {
        Row: {
          ai_title: string | null
          assemblyai_id: string | null
          created_at: string
          duration_seconds: number | null
          editorial_analysis: Json | null
          editorial_analysis_attempts: number
          editorial_analysis_error: string | null
          editorial_analyzed_at: string | null
          editorial_qualification: string | null
          error_message: string | null
          external_id: string
          id: string
          metadata: Json | null
          raw_text: string | null
          source: string
          status: string
          summary: string | null
          tags: string[] | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_title?: string | null
          assemblyai_id?: string | null
          created_at?: string
          duration_seconds?: number | null
          editorial_analysis?: Json | null
          editorial_analysis_attempts?: number
          editorial_analysis_error?: string | null
          editorial_analyzed_at?: string | null
          editorial_qualification?: string | null
          error_message?: string | null
          external_id: string
          id?: string
          metadata?: Json | null
          raw_text?: string | null
          source: string
          status?: string
          summary?: string | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          ai_title?: string | null
          assemblyai_id?: string | null
          created_at?: string
          duration_seconds?: number | null
          editorial_analysis?: Json | null
          editorial_analysis_attempts?: number
          editorial_analysis_error?: string | null
          editorial_analyzed_at?: string | null
          editorial_qualification?: string | null
          error_message?: string | null
          external_id?: string
          id?: string
          metadata?: Json | null
          raw_text?: string | null
          source?: string
          status?: string
          summary?: string | null
          tags?: string[] | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      travel_expenses: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          expense_date: string
          expense_type: string
          id: string
          notes: string | null
          rebillable: boolean
          rebilled: boolean
          receipt_name: string | null
          receipt_path: string | null
          trip_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          expense_date: string
          expense_type: string
          id?: string
          notes?: string | null
          rebillable?: boolean
          rebilled?: boolean
          receipt_name?: string | null
          receipt_path?: string | null
          trip_id: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          expense_date?: string
          expense_type?: string
          id?: string
          notes?: string | null
          rebillable?: boolean
          rebilled?: boolean
          receipt_name?: string | null
          receipt_path?: string | null
          trip_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "travel_expenses_trip_id_fkey"
            columns: ["trip_id"]
            isOneToOne: false
            referencedRelation: "travel_trips"
            referencedColumns: ["id"]
          },
        ]
      }
      travel_trips: {
        Row: {
          arrive_day_before: boolean
          calendar_user_id: string | null
          created_at: string
          created_by: string | null
          dossier_snapshot: NonNullable<Json>
          end_date: string
          entity_id: string
          entity_type: string
          expenses_closed: boolean
          gcal_outbound_event_id: string | null
          gcal_return_event_id: string | null
          gcal_sync_error: string | null
          gcal_synced_at: string | null
          gcal_taxi_event_id: string | null
          home_lead_minutes: number | null
          id: string
          kilometers: number | null
          location: string | null
          mode: string | null
          no_travel: boolean
          notes: string | null
          outbound_arrival: string | null
          outbound_departure: string | null
          overnight: boolean
          return_arrival: string | null
          return_departure: string | null
          review_reason: string | null
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrive_day_before?: boolean
          calendar_user_id?: string | null
          created_at?: string
          created_by?: string | null
          dossier_snapshot?: NonNullable<Json>
          end_date: string
          entity_id: string
          entity_type: string
          expenses_closed?: boolean
          gcal_outbound_event_id?: string | null
          gcal_return_event_id?: string | null
          gcal_sync_error?: string | null
          gcal_synced_at?: string | null
          gcal_taxi_event_id?: string | null
          home_lead_minutes?: number | null
          id?: string
          kilometers?: number | null
          location?: string | null
          mode?: string | null
          no_travel?: boolean
          notes?: string | null
          outbound_arrival?: string | null
          outbound_departure?: string | null
          overnight?: boolean
          return_arrival?: string | null
          return_departure?: string | null
          review_reason?: string | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          arrive_day_before?: boolean
          calendar_user_id?: string | null
          created_at?: string
          created_by?: string | null
          dossier_snapshot?: NonNullable<Json>
          end_date?: string
          entity_id?: string
          entity_type?: string
          expenses_closed?: boolean
          gcal_outbound_event_id?: string | null
          gcal_return_event_id?: string | null
          gcal_sync_error?: string | null
          gcal_synced_at?: string | null
          gcal_taxi_event_id?: string | null
          home_lead_minutes?: number | null
          id?: string
          kilometers?: number | null
          location?: string | null
          mode?: string | null
          no_travel?: boolean
          notes?: string | null
          outbound_arrival?: string | null
          outbound_departure?: string | null
          overnight?: boolean
          return_arrival?: string | null
          return_departure?: string | null
          review_reason?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      usage_records: {
        Row: {
          created_at: string
          emails_sent: number
          id: string
          org_id: string
          participants_count: number
          period_start: string
          storage_used_mb: number
          trainings_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emails_sent?: number
          id?: string
          org_id: string
          participants_count?: number
          period_start: string
          storage_used_mb?: number
          trainings_count?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          emails_sent?: number
          id?: string
          org_id?: string
          participants_count?: number
          period_start?: string
          storage_used_mb?: number
          trainings_count?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "usage_records_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_module_access: {
        Row: {
          granted_at: string
          granted_by: string | null
          id: string
          module: Database["public"]["Enums"]["app_module"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          module: Database["public"]["Enums"]["app_module"]
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          module?: Database["public"]["Enums"]["app_module"]
          user_id?: string
        }
        Relationships: []
      }
      user_positioning: {
        Row: {
          cooling_thresholds: Json | null
          id: string
          key_skills: string[] | null
          onboarding_completed_at: string | null
          pitch_one_liner: string | null
          target_client: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cooling_thresholds?: Json | null
          id?: string
          key_skills?: string[] | null
          onboarding_completed_at?: string | null
          pitch_one_liner?: string | null
          target_client?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cooling_thresholds?: Json | null
          id?: string
          key_skills?: string[] | null
          onboarding_completed_at?: string | null
          pitch_one_liner?: string | null
          target_client?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_preferences: {
        Row: {
          created_at: string
          id: string
          preference_key: string
          preference_value: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          preference_key: string
          preference_value?: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          preference_key?: string
          preference_value?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_security_metadata: {
        Row: {
          created_at: string
          id: string
          must_change_password: boolean
          password_set: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          must_change_password?: boolean
          password_set?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          must_change_password?: boolean
          password_set?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      vhd_narrative_access: {
        Row: {
          accessed_at: string
          id: string
          report_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          id?: string
          report_id: string
          user_id?: string | null
        }
        Update: {
          accessed_at?: string
          id?: string
          report_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vhd_narrative_access_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "vhd_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      vhd_procedures: {
        Row: {
          contact_email: string | null
          contact_name: string | null
          content: string
          created_at: string
          created_by: string | null
          effective_from: string | null
          framework_version: string
          id: string
          status: string
          updated_at: string
          version: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string | null
          contact_name?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          effective_from?: string | null
          framework_version?: string
          id?: string
          status?: string
          updated_at?: string
          version: string
        }
        Update: {
          contact_email?: string | null
          contact_name?: string | null
          content?: string
          created_at?: string
          created_by?: string | null
          effective_from?: string | null
          framework_version?: string
          id?: string
          status?: string
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      vhd_report_attachments: {
        Row: {
          content_type: string | null
          created_at: string
          file_name: string
          file_path: string
          file_size: number | null
          id: string
          report_id: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          content_type?: string | null
          created_at?: string
          file_name: string
          file_path: string
          file_size?: number | null
          id?: string
          report_id: string
          uploaded_by?: string | null
        }
        Update: {
          content_type?: string | null
          created_at?: string
          file_name?: string
          file_path?: string
          file_size?: number | null
          id?: string
          report_id?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vhd_report_attachments_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "vhd_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      vhd_report_narratives: {
        Row: {
          created_at: string
          created_by: string | null
          narrative: string
          report_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          narrative?: string
          report_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          narrative?: string
          report_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vhd_report_narratives_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: true
            referencedRelation: "vhd_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      vhd_reports: {
        Row: {
          actions_taken: string | null
          category: string
          channel: string
          closed_at: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          framework_version: string
          handled_by: string | null
          id: string
          procedure_id: string | null
          reported_at: string
          status: string
          training_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actions_taken?: string | null
          category?: string
          channel?: string
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          framework_version?: string
          handled_by?: string | null
          id?: string
          procedure_id?: string | null
          reported_at?: string
          status?: string
          training_id?: string | null
          updated_at?: string
        }
        Update: {
          actions_taken?: string | null
          category?: string
          channel?: string
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          framework_version?: string
          handled_by?: string | null
          id?: string
          procedure_id?: string | null
          reported_at?: string
          status?: string
          training_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vhd_reports_procedure_id_fkey"
            columns: ["procedure_id"]
            isOneToOne: false
            referencedRelation: "vhd_procedures"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vhd_reports_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_clusters: {
        Row: {
          created_at: string
          id: string
          slack_posted_at: string | null
          summary: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          slack_posted_at?: string | null
          summary?: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          slack_posted_at?: string | null
          summary?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      watch_digests: {
        Row: {
          created_at: string
          id: string
          item_ids: string[]
          slack_posted_at: string | null
          summary: string
          week_end: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_ids?: string[]
          slack_posted_at?: string | null
          summary?: string
          week_end: string
          week_start: string
        }
        Update: {
          created_at?: string
          id?: string
          item_ids?: string[]
          slack_posted_at?: string | null
          summary?: string
          week_end?: string
          week_start?: string
        }
        Relationships: []
      }
      watch_items: {
        Row: {
          assigned_user_ids: string[]
          body: string
          cluster_id: string | null
          comment: string
          content_type: string
          created_at: string
          created_by: string | null
          duplicate_of: string | null
          embedding: string | null
          file_name: string | null
          file_size: number | null
          file_url: string | null
          id: string
          is_duplicate: boolean
          is_shared: boolean
          mime_type: string | null
          relevance_score: number
          source_id: string | null
          source_url: string | null
          tags: string[]
          title: string
          transcript: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_user_ids?: string[]
          body?: string
          cluster_id?: string | null
          comment?: string
          content_type?: string
          created_at?: string
          created_by?: string | null
          duplicate_of?: string | null
          embedding?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_duplicate?: boolean
          is_shared?: boolean
          mime_type?: string | null
          relevance_score?: number
          source_id?: string | null
          source_url?: string | null
          tags?: string[]
          title?: string
          transcript?: string | null
          updated_at?: string
        }
        Update: {
          assigned_user_ids?: string[]
          body?: string
          cluster_id?: string | null
          comment?: string
          content_type?: string
          created_at?: string
          created_by?: string | null
          duplicate_of?: string | null
          embedding?: string | null
          file_name?: string | null
          file_size?: number | null
          file_url?: string | null
          id?: string
          is_duplicate?: boolean
          is_shared?: boolean
          mime_type?: string | null
          relevance_score?: number
          source_id?: string | null
          source_url?: string | null
          tags?: string[]
          title?: string
          transcript?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_watch_items_cluster"
            columns: ["cluster_id"]
            isOneToOne: false
            referencedRelation: "watch_clusters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_items_duplicate_of_fkey"
            columns: ["duplicate_of"]
            isOneToOne: false
            referencedRelation: "watch_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "watch_items_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "watch_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      watch_sources: {
        Row: {
          created_at: string
          expert: string
          how_to_follow: string
          id: string
          items_count: number
          language: string
          last_useful_at: string | null
          name: string
          notes: string
          proposed_by: string
          status: string
          theme: string
          type: string
          updated_at: string
          url: string
          usefulness: number | null
          why: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expert: string
          how_to_follow?: string
          id?: string
          items_count?: number
          language: string
          last_useful_at?: string | null
          name: string
          notes?: string
          proposed_by?: string
          status?: string
          theme?: string
          type: string
          updated_at?: string
          url: string
          usefulness?: number | null
          why?: string
        }
        Update: {
          created_at?: string
          expert?: string
          how_to_follow?: string
          id?: string
          items_count?: number
          language?: string
          last_useful_at?: string | null
          name?: string
          notes?: string
          proposed_by?: string
          status?: string
          theme?: string
          type?: string
          updated_at?: string
          url?: string
          usefulness?: number | null
          why?: string
        }
        Relationships: []
      }
      webhook_logs: {
        Row: {
          created_at: string
          error_message: string | null
          event_type: string | null
          headers: Json | null
          id: string
          payload: NonNullable<Json>
          processed_at: string | null
          response_status: number | null
          source: string
          status: string
          wc_order_id: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          headers?: Json | null
          id?: string
          payload: NonNullable<Json>
          processed_at?: string | null
          response_status?: number | null
          source?: string
          status?: string
          wc_order_id?: number | null
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          headers?: Json | null
          id?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          response_status?: number | null
          source?: string
          status?: string
          wc_order_id?: number | null
        }
        Relationships: []
      }
      woocommerce_coupons: {
        Row: {
          amount: number | null
          catalog_id: string | null
          coupon_code: string
          created_at: string | null
          discount_type: string | null
          email_restriction: string | null
          error_message: string | null
          expiry_date: string | null
          id: string
          participant_id: string
          status: string | null
          training_id: string
          usage_limit: number | null
          woocommerce_coupon_id: number | null
          woocommerce_product_id: number | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          catalog_id?: string | null
          coupon_code: string
          created_at?: string | null
          discount_type?: string | null
          email_restriction?: string | null
          error_message?: string | null
          expiry_date?: string | null
          id?: string
          participant_id: string
          status?: string | null
          training_id: string
          usage_limit?: number | null
          woocommerce_coupon_id?: number | null
          woocommerce_product_id?: number | null
        }
        Update: {
          amount?: number | null
          catalog_id?: string | null
          coupon_code?: string
          created_at?: string | null
          discount_type?: string | null
          email_restriction?: string | null
          error_message?: string | null
          expiry_date?: string | null
          id?: string
          participant_id?: string
          status?: string | null
          training_id?: string
          usage_limit?: number | null
          woocommerce_coupon_id?: number | null
          woocommerce_product_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "woocommerce_coupons_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "training_participants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "woocommerce_coupons_training_id_fkey"
            columns: ["training_id"]
            isOneToOne: false
            referencedRelation: "trainings"
            referencedColumns: ["id"]
          },
        ]
      }
      woocommerce_orders: {
        Row: {
          billing_address: Json | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          crm_card_id: string | null
          customer_email: string | null
          customer_first_name: string | null
          customer_last_name: string | null
          date_created: string
          devis_activity_log_id: string | null
          id: string
          line_items: Json | null
          order_number: string | null
          payment_method: string | null
          payment_method_title: string | null
          processed_at: string | null
          raw_order: NonNullable<Json>
          shipping_address: Json | null
          shipping_total: number | null
          slack_notified_at: string | null
          source: string
          total_ht: number | null
          total_tax: number | null
          total_ttc: number | null
          wc_order_id: number
          wc_status: string
        }
        ComputedFields: never
        Insert: {
          billing_address?: Json | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          crm_card_id?: string | null
          customer_email?: string | null
          customer_first_name?: string | null
          customer_last_name?: string | null
          date_created: string
          devis_activity_log_id?: string | null
          id?: string
          line_items?: Json | null
          order_number?: string | null
          payment_method?: string | null
          payment_method_title?: string | null
          processed_at?: string | null
          raw_order?: NonNullable<Json>
          shipping_address?: Json | null
          shipping_total?: number | null
          slack_notified_at?: string | null
          source?: string
          total_ht?: number | null
          total_tax?: number | null
          total_ttc?: number | null
          wc_order_id: number
          wc_status: string
        }
        Update: {
          billing_address?: Json | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          crm_card_id?: string | null
          customer_email?: string | null
          customer_first_name?: string | null
          customer_last_name?: string | null
          date_created?: string
          devis_activity_log_id?: string | null
          id?: string
          line_items?: Json | null
          order_number?: string | null
          payment_method?: string | null
          payment_method_title?: string | null
          processed_at?: string | null
          raw_order?: NonNullable<Json>
          shipping_address?: Json | null
          shipping_total?: number | null
          slack_notified_at?: string | null
          source?: string
          total_ht?: number | null
          total_tax?: number | null
          total_ttc?: number | null
          wc_order_id?: number
          wc_status?: string
        }
        Relationships: []
      }
      woocommerce_pending_formations: {
        Row: {
          created_at: string
          customer_email: string
          customer_first_name: string | null
          customer_last_name: string | null
          formation_name: string | null
          id: string
          notes: string | null
          processed_at: string | null
          raw_payload: Json | null
          reason: string
          status: string
          woocommerce_order_id: number
          woocommerce_product_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_email: string
          customer_first_name?: string | null
          customer_last_name?: string | null
          formation_name?: string | null
          id?: string
          notes?: string | null
          processed_at?: string | null
          raw_payload?: Json | null
          reason?: string
          status?: string
          woocommerce_order_id: number
          woocommerce_product_id: number
        }
        Update: {
          created_at?: string
          customer_email?: string
          customer_first_name?: string | null
          customer_last_name?: string | null
          formation_name?: string | null
          id?: string
          notes?: string | null
          processed_at?: string | null
          raw_payload?: Json | null
          reason?: string
          status?: string
          woocommerce_order_id?: number
          woocommerce_product_id?: number
        }
        Relationships: []
      }
      wp_articles: {
        Row: {
          author: string | null
          category: string | null
          content: string | null
          created_at: string
          embedding: string | null
          excerpt: string | null
          id: string
          imported_at: string
          internal_note: string | null
          modified_at: string | null
          popularity: string | null
          published_at: string | null
          status: string
          tags: string[]
          title: string
          updated_at: string
          url: string | null
          views: number | null
          wp_id: number | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          category?: string | null
          content?: string | null
          created_at?: string
          embedding?: string | null
          excerpt?: string | null
          id?: string
          imported_at?: string
          internal_note?: string | null
          modified_at?: string | null
          popularity?: string | null
          published_at?: string | null
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
          url?: string | null
          views?: number | null
          wp_id?: number | null
        }
        Update: {
          author?: string | null
          category?: string | null
          content?: string | null
          created_at?: string
          embedding?: string | null
          excerpt?: string | null
          id?: string
          imported_at?: string
          internal_note?: string | null
          modified_at?: string | null
          popularity?: string | null
          published_at?: string | null
          status?: string
          tags?: string[]
          title?: string
          updated_at?: string
          url?: string | null
          views?: number | null
          wp_id?: number | null
        }
        Relationships: []
      }
      wp_traffic_daily: {
        Row: {
          date: string
          id: string
          key: string
          label: string | null
          scope: string
          synced_at: string
          views: number
          visitors: number
        }
        ComputedFields: never
        Insert: {
          date: string
          id?: string
          key?: string
          label?: string | null
          scope: string
          synced_at?: string
          views?: number
          visitors?: number
        }
        Update: {
          date?: string
          id?: string
          key?: string
          label?: string | null
          scope?: string
          synced_at?: string
          views?: number
          visitors?: number
        }
        Relationships: []
      }
    }
    Views: {
      lms_deposit_comments_learner: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          content: string | null
          created_at: string | null
          deposit_id: string | null
          id: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      lms_deposit_comments_learner_src: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          content: string | null
          created_at: string | null
          deposit_id: string | null
          id: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_display_name?: never
          author_email?: never
          content?: string | null
          created_at?: string | null
          deposit_id?: string | null
          id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          author_display_name?: never
          author_email?: never
          content?: string | null
          created_at?: string | null
          deposit_id?: string | null
          id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_deposit_comments_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_deposit_comments_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_deposit_reactions_learner: {
        Row: {
          author_email: string | null
          created_at: string | null
          deposit_id: string | null
          id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      lms_deposit_reactions_learner_src: {
        Row: {
          author_email: string | null
          created_at: string | null
          deposit_id: string | null
          id: string | null
        }
        ComputedFields: never
        Insert: {
          author_email?: never
          created_at?: string | null
          deposit_id?: string | null
          id?: string | null
        }
        Update: {
          author_email?: never
          created_at?: string | null
          deposit_id?: string | null
          id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_deposit_reactions_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_deposit_reactions_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: false
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      lms_work_deposits_learner: {
        Row: {
          author_display_name: string | null
          comment: string | null
          course_id: string | null
          created_at: string | null
          file_mime: string | null
          file_name: string | null
          file_rotation: number | null
          file_size: number | null
          file_url: string | null
          id: string | null
          learner_email: string | null
          lesson_id: string | null
          module_id: string | null
          pedagogical_status: string | null
          publication_status: string | null
          trainer_notified_at: string | null
          trainer_notify_requested_at: string | null
          updated_at: string | null
          visibility: string | null
          visibility_changed_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      lms_work_deposits_learner_src: {
        Row: {
          author_display_name: string | null
          comment: string | null
          course_id: string | null
          created_at: string | null
          file_mime: string | null
          file_name: string | null
          file_rotation: number | null
          file_size: number | null
          file_url: string | null
          id: string | null
          learner_email: string | null
          lesson_id: string | null
          module_id: string | null
          pedagogical_status: string | null
          publication_status: string | null
          trainer_notified_at: string | null
          trainer_notify_requested_at: string | null
          updated_at: string | null
          visibility: string | null
          visibility_changed_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_display_name?: never
          comment?: string | null
          course_id?: string | null
          created_at?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string | null
          learner_email?: never
          lesson_id?: string | null
          module_id?: string | null
          pedagogical_status?: string | null
          publication_status?: string | null
          trainer_notified_at?: string | null
          trainer_notify_requested_at?: string | null
          updated_at?: string | null
          visibility?: string | null
          visibility_changed_at?: string | null
        }
        Update: {
          author_display_name?: never
          comment?: string | null
          course_id?: string | null
          created_at?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string | null
          learner_email?: never
          lesson_id?: string | null
          module_id?: string | null
          pedagogical_status?: string | null
          publication_status?: string | null
          trainer_notified_at?: string | null
          trainer_notify_requested_at?: string | null
          updated_at?: string | null
          visibility?: string | null
          visibility_changed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lms_work_deposits_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "lms_courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_work_deposits_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lms_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lms_work_deposits_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "lms_modules"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_poll_votes_learner: {
        Row: {
          author_email: string | null
          created_at: string | null
          id: string | null
          option_id: string | null
          poll_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      practice_poll_votes_learner_src: {
        Row: {
          author_email: string | null
          created_at: string | null
          id: string | null
          option_id: string | null
          poll_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_email?: never
          created_at?: string | null
          id?: string | null
          option_id?: string | null
          poll_id?: string | null
        }
        Update: {
          author_email?: never
          created_at?: string | null
          id?: string | null
          option_id?: string | null
          poll_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "practice_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "practice_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_post_comments_learner: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          author_is_staff: boolean | null
          author_photo_url: string | null
          content: string | null
          created_at: string | null
          id: string | null
          is_staff_reply: boolean | null
          post_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      practice_post_comments_learner_src: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          author_is_staff: boolean | null
          author_photo_url: string | null
          content: string | null
          created_at: string | null
          id: string | null
          is_staff_reply: boolean | null
          post_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_display_name?: never
          author_email?: never
          author_is_staff?: never
          author_photo_url?: never
          content?: string | null
          created_at?: string | null
          id?: string | null
          is_staff_reply?: boolean | null
          post_id?: string | null
          updated_at?: string | null
        }
        Update: {
          author_display_name?: never
          author_email?: never
          author_is_staff?: never
          author_photo_url?: never
          content?: string | null
          created_at?: string | null
          id?: string | null
          is_staff_reply?: boolean | null
          post_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_post_reactions_learner: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          created_at: string | null
          id: string | null
          post_id: string | null
          reaction_type: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      practice_post_reactions_learner_src: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          created_at: string | null
          id: string | null
          post_id: string | null
          reaction_type: string | null
        }
        ComputedFields: never
        Insert: {
          author_display_name?: never
          author_email?: never
          created_at?: string | null
          id?: string | null
          post_id?: string | null
          reaction_type?: string | null
        }
        Update: {
          author_display_name?: never
          author_email?: never
          created_at?: string | null
          id?: string | null
          post_id?: string | null
          reaction_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "practice_posts_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
      practice_posts_learner: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          author_is_staff: boolean | null
          author_photo_url: string | null
          content: string | null
          course_id: string | null
          created_at: string | null
          deposit_id: string | null
          file_mime: string | null
          file_name: string | null
          file_rotation: number | null
          file_size: number | null
          file_url: string | null
          id: string | null
          is_pinned: boolean | null
          is_staff_treated: boolean | null
          lesson_id: string | null
          updated_at: string | null
          visibility_scope: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      practice_posts_learner_src: {
        Row: {
          author_display_name: string | null
          author_email: string | null
          author_is_staff: boolean | null
          author_photo_url: string | null
          content: string | null
          course_id: string | null
          created_at: string | null
          deposit_id: string | null
          file_mime: string | null
          file_name: string | null
          file_rotation: number | null
          file_size: number | null
          file_url: string | null
          id: string | null
          is_pinned: boolean | null
          is_staff_treated: boolean | null
          lesson_id: string | null
          updated_at: string | null
          visibility_scope: string | null
        }
        ComputedFields: never
        Insert: {
          author_display_name?: never
          author_email?: never
          author_is_staff?: never
          author_photo_url?: never
          content?: string | null
          course_id?: string | null
          created_at?: string | null
          deposit_id?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string | null
          is_pinned?: boolean | null
          is_staff_treated?: boolean | null
          lesson_id?: string | null
          updated_at?: string | null
          visibility_scope?: string | null
        }
        Update: {
          author_display_name?: never
          author_email?: never
          author_is_staff?: never
          author_photo_url?: never
          content?: string | null
          course_id?: string | null
          created_at?: string | null
          deposit_id?: string | null
          file_mime?: string | null
          file_name?: string | null
          file_rotation?: number | null
          file_size?: number | null
          file_url?: string | null
          id?: string | null
          is_pinned?: boolean | null
          is_staff_treated?: boolean | null
          lesson_id?: string | null
          updated_at?: string | null
          visibility_scope?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "practice_posts_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: true
            referencedRelation: "lms_work_deposits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "practice_posts_deposit_id_fkey"
            columns: ["deposit_id"]
            isOneToOne: true
            referencedRelation: "lms_work_deposits_learner_src"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _backup_pk: {
        Args: { p_table: string }
        Returns: {
          col: string
          typ: string
        }[]
      }
      _write_social_post_media: {
        Args: { p_media_ids: string[]; p_post_id: string }
        Returns: undefined
      }
      adjust_cron_timezones: { Args: Record<PropertyKey, never>; Returns: Json }
      agent_sql_query:
        | { Args: { query_text: string }; Returns: Json }
        | {
            Args: {
              p_explanation?: string
              p_user_id?: string
              query_text: string
            }
            Returns: Json
          }
      apply_auto_prerequisite_decision: {
        Args: { p_catch_up?: boolean; p_questionnaire_id: string }
        Returns: boolean
      }
      apply_lesson_restructure: {
        Args: {
          p_blocks: Json
          p_fingerprint: string
          p_lesson_id: string
          p_source?: string
        }
        Returns: undefined
      }
      backup_auth_users_export: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      backup_changed_since: {
        Args: { p_since: string; p_table: string }
        Returns: number
      }
      backup_export_page: {
        Args: {
          p_after?: string[]
          p_limit?: number
          p_table: string
          p_with_rows?: boolean
        }
        Returns: Json
      }
      backup_schema_inventory: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      book_search_normalize: { Args: { p_text: string }; Returns: string }
      can_access_attestation_source: {
        Args: { _source_type: string }
        Returns: boolean
      }
      can_access_project_board: {
        Args: { _board: string; _user_id: string }
        Returns: boolean
      }
      change_learner_email: {
        Args: { p_new_email: string; p_old_email: string; p_user_id?: string }
        Returns: Json
      }
      check_formulaire_rate_limit: {
        Args: {
          p_ip_address: string
          p_max_requests: number
          p_window_seconds: number
        }
        Returns: boolean
      }
      check_link_quota: {
        Args: { p_email_hash: string; p_ip: string }
        Returns: boolean
      }
      claim_book_analysis: {
        Args: { p_run: string }
        Returns: {
          created_at: string
          error_message: string | null
          finished_at: string | null
          mode: string
          production_id: string
          requested_by: string | null
          run_id: string | null
          snapshot: Json | null
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "book_analysis_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cleanup_agent_embedding_cache: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      community_post_audience: {
        Args: { _author: string; _course_id: string; _scope: string }
        Returns: string[]
      }
      community_theme_mode_on: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      connexion_indicators: { Args: { p_days?: number }; Returns: Json }
      create_devis_order: {
        Args: { p_items: Json; p_order: Json }
        Returns: Json
      }
      create_execution_attestation: {
        Args: {
          p_mission_id?: string
          p_overrides?: Json
          p_training_id?: string
        }
        Returns: {
          amount_ht: number | null
          certification_text: string
          client_address: string | null
          client_name: string | null
          content_hash: string | null
          created_at: string
          created_by: string | null
          days_count: number | null
          device_info: Json | null
          email_sent_at: string | null
          end_date: string | null
          expires_at: string | null
          free_text: string | null
          id: string
          ip_address: string | null
          is_public_entity: boolean
          journey_events: NonNullable<Json>
          link_validity_days: number
          location: string | null
          mission_id: string | null
          participants_count: number | null
          provider_address: string | null
          provider_name: string | null
          provider_nda: string | null
          provider_siren: string | null
          public_contract_reference: string | null
          public_entity_name: string | null
          refusal_reason: string | null
          refused_at: string | null
          sent_at: string | null
          signature_image: string | null
          signed_at: string | null
          signed_pdf_hash: string | null
          signed_pdf_path: string | null
          signed_signer_function: string | null
          signed_signer_name: string | null
          signer_email: string | null
          signer_function: string | null
          signer_name: string | null
          source_type: string
          start_date: string | null
          status: string
          subject: string | null
          token_hash: string | null
          training_id: string | null
          updated_at: string
          updated_by: string | null
          user_agent: string | null
        }
        SetofOptions: {
          from: "*"
          to: "execution_attestations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      create_game_quote: {
        Args: { p_items: Json; p_quote: Json }
        Returns: Json
      }
      create_learner_reclamation: {
        Args: {
          p_description: string
          p_nature: string
          p_problem_type: string
          p_subject: string
          p_training_id?: string
        }
        Returns: Json
      }
      create_quote_testimonial: {
        Args: {
          p_author: string
          p_company: string
          p_participant_id: string
          p_quote: string
          p_source_id: string
          p_source_type: string
          p_training_id: string
        }
        Returns: undefined
      }
      current_user_access_level: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      decay_watch_relevance: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      decide_daily_watch_source: {
        Args: { _source_id: string; _status: string }
        Returns: undefined
      }
      decrypt_token: {
        Args: { encrypted_token: string; encryption_key: string }
        Returns: string
      }
      editorial_cron_failures_last_week: {
        Args: Record<PropertyKey, never>
        Returns: {
          failed_runs: number
          jobname: string
          last_error: string
        }[]
      }
      encrypt_token: {
        Args: { encryption_key: string; plain_token: string }
        Returns: string
      }
      expire_tender_opportunities: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finish_book_analysis: {
        Args: {
          p_id: string
          p_notes: string
          p_run: string
          p_tags: string[]
          p_title: string
        }
        Returns: undefined
      }
      generate_execution_attestation_link: {
        Args: { p_id: string }
        Returns: Json
      }
      get_academy_course_outline: {
        Args: { p_course_id: string }
        Returns: Json
      }
      get_active_vhd_procedure: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_agent_allowed_tables: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_agent_schema_prompt: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_api_usage_by_task: {
        Args: { p_days?: number; p_limit?: number }
        Returns: {
          cache_read_tokens: number
          cache_write_tokens: number
          calls: number
          cost_usd: number
          duration_ms: number
          errors: number
          input_tokens: number
          origin: string
          output_tokens: number
          started_at: string
          task_id: string
        }[]
      }
      get_api_usage_daily: {
        Args: { p_days?: number }
        Returns: {
          audio_seconds: number
          avg_duration_ms: number
          cache_read_tokens: number
          cache_write_tokens: number
          calls: number
          cost_usd: number
          day: string
          errors: number
          input_tokens: number
          model: string
          operation: string
          origin: string
          output_tokens: number
          provider: string
          trigger_source: string
        }[]
      }
      get_api_usage_top_calls: {
        Args: { p_days?: number; p_limit?: number }
        Returns: {
          audio_seconds: number
          cache_read_tokens: number
          cost_usd: number
          created_at: string
          duration_ms: number
          error_message: string
          id: string
          input_tokens: number
          model: string
          operation: string
          origin: string
          output_tokens: number
          provider: string
          status: string
          trigger_source: string
        }[]
      }
      get_app_setting_public: { Args: { p_key: string }; Returns: string }
      get_attendance_by_token: { Args: { p_token: string }; Returns: Json }
      get_community_spaces: {
        Args: Record<PropertyKey, never>
        Returns: {
          course_ids: string[]
          is_private: boolean
          label: string
          publish_course_id: string
          sort_order: number
          space_key: string
        }[]
      }
      get_convention_signature_by_token: {
        Args: { p_token: string }
        Returns: Json
      }
      get_course_live_meetings: { Args: { p_course_id: string }; Returns: Json }
      get_course_training_sessions_admin: {
        Args: { p_course_id: string }
        Returns: Json
      }
      get_cron_status: { Args: Record<PropertyKey, never>; Returns: Json }
      get_daily_actions_per_user: {
        Args: { p_weeks?: number }
        Returns: {
          completed_actions: number
          display_name: string
          total_actions: number
          user_id: string
          week_start: string
        }[]
      }
      get_db_size: { Args: Record<PropertyKey, never>; Returns: Json }
      get_devis_signature_by_token: { Args: { p_token: string }; Returns: Json }
      get_evaluation_by_token: {
        Args: { p_token: string }
        Returns: {
          amelioration_suggeree: string | null
          appreciation_generale: number | null
          appreciations_prises_en_compte: string | null
          certificate_url: string | null
          company: string | null
          conditions_info_satisfaisantes: boolean | null
          consent_publication: boolean | null
          created_at: string
          date_envoi: string | null
          date_premiere_ouverture: string | null
          date_soumission: string | null
          delai_application: string | null
          email: string | null
          equilibre_theorie_pratique: string | null
          etat: string
          first_name: string | null
          formation_adaptee_public: boolean | null
          freins_application: string | null
          id: string
          last_name: string | null
          learndash_course_id: number | null
          message_recommandation: string | null
          objectif_prioritaire: string | null
          objectifs_evaluation: Json | null
          participant_id: string | null
          qualification_intervenant_adequate: boolean | null
          recommandation: string | null
          remarques_libres: string | null
          rythme: string | null
          site_comment_published_at: string | null
          site_comment_published_by: string | null
          token: string
          training_id: string | null
          updated_at: string
          woocommerce_product_id: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "training_evaluations"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_learner_email: { Args: Record<PropertyKey, never>; Returns: string }
      get_learner_portal_data: { Args: { p_email: string }; Returns: Json }
      get_learner_portal_training_details: {
        Args: { p_email: string }
        Returns: Json
      }
      get_lms_catalog_page_url: {
        Args: { _catalog_id: string }
        Returns: string
      }
      get_lms_upcoming_sessions: {
        Args: { _catalog_ids: string[]; _max_items?: number }
        Returns: {
          city: string
          day_dates: string[]
          end_date: string
          is_full: boolean
          session_id: string
          start_date: string
        }[]
      }
      get_location_signature_by_token: {
        Args: { p_token: string }
        Returns: Json
      }
      get_mission_actions_public: {
        Args: { p_mission_id: string }
        Returns: Json
      }
      get_mission_activities_public: {
        Args: { p_mission_id: string }
        Returns: Json
      }
      get_mission_contact_by_token: { Args: { p_token: string }; Returns: Json }
      get_mission_documents_public: {
        Args: { p_mission_id: string }
        Returns: Json
      }
      get_mission_media_public: {
        Args: { p_mission_id: string }
        Returns: Json
      }
      get_mission_page_comments_public: {
        Args: { p_mission_id: string }
        Returns: Json
      }
      get_mission_pages_public_deliverables: {
        Args: { p_mission_id: string }
        Returns: Json
      }
      get_mission_public_summary: {
        Args: { p_mission_id: string }
        Returns: Json
      }
      get_mission_survey_by_token: { Args: { p_token: string }; Returns: Json }
      get_nav_usage_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          clicks: number
          segment: string
        }[]
      }
      get_participant_cold_evaluation_by_token: {
        Args: { p_token: string }
        Returns: Json
      }
      get_participant_public_info: {
        Args: { p_participant_id: string }
        Returns: Json
      }
      get_previous_trainer_evaluations: {
        Args: { p_exclude_id: string; p_trainer_email: string }
        Returns: Json
      }
      get_project_assignees: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          email: string
          first_name: string
          last_name: string
          user_id: string
        }[]
      }
      get_public_contact: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          name: string
        }[]
      }
      get_questionnaire_by_token: {
        Args: { p_token: string }
        Returns: {
          besoins_accessibilite: string | null
          commentaires_libres: string | null
          competences_actuelles: string | null
          competences_visees: string | null
          consentement_rgpd: boolean
          contraintes_orga: string | null
          created_at: string
          date_consentement_rgpd: string | null
          date_derniere_sauvegarde: string | null
          date_envoi: string | null
          date_premiere_ouverture: string | null
          date_soumission: string | null
          date_validation_formateur: string | null
          email: string | null
          etat: string
          experience_details: string | null
          experience_sujet: string | null
          fonction: string | null
          id: string
          learndash_course_id: number | null
          lecture_programme: string | null
          lien_mission: string | null
          modalites_preferences: Json | null
          necessite_amenagement: boolean | null
          necessite_validation_formateur: boolean | null
          niveau_actuel: number | null
          niveau_motivation: number | null
          nom: string | null
          participant_id: string | null
          prenom: string | null
          prerequis_details: string | null
          prerequis_validation: string | null
          societe: string | null
          token: string
          training_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "questionnaire_besoins"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_random_client_pearl: {
        Args: { p_exclude?: string }
        Returns: {
          archived: boolean
          author_company: string | null
          author_name: string | null
          created_at: string
          created_by: string | null
          gmail_thread_id: string | null
          id: string
          image_path: string | null
          is_anonymous: boolean
          is_positive: boolean
          legacy_notion_id: string | null
          message: string
          message_fr: string | null
          mission_id: string | null
          pearl_date: string
          pearl_time: string | null
          source: string
          title: string | null
          training_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "client_pearls"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_reclamation_by_token: { Args: { p_token: string }; Returns: Json }
      get_sponsor_evaluation_by_token: {
        Args: { p_token: string }
        Returns: Json
      }
      get_staff_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          first_name: string
          last_name: string
          user_id: string
        }[]
      }
      get_staff_public_profiles: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          first_name: string
          last_name: string
          photo_url: string
        }[]
      }
      get_stakeholder_appreciation_by_token: {
        Args: { p_token: string }
        Returns: Json
      }
      get_trainer_evaluation_by_token: {
        Args: { p_token: string }
        Returns: Json
      }
      get_trainer_public: { Args: { p_trainer_id: string }; Returns: Json }
      get_training_participants_list: {
        Args: { p_training_id: string }
        Returns: Json
      }
      get_training_public_info: {
        Args: { p_training_id: string }
        Returns: Json
      }
      get_training_schedule_for_date: {
        Args: { p_day_date: string; p_training_id: string }
        Returns: Json
      }
      get_training_schedules_public: {
        Args: { p_training_id: string }
        Returns: Json
      }
      get_training_summary_info: {
        Args: { p_training_id: string }
        Returns: Json
      }
      get_training_survey_by_token: { Args: { p_token: string }; Returns: Json }
      get_transcript_assignments: {
        Args: Record<PropertyKey, never>
        Returns: {
          entity_id: string
          kind: string
          label: string
          transcript_id: string
        }[]
      }
      get_user_org_id: { Args: { _user_id: string }; Returns: string }
      get_vhd_narrative_access: {
        Args: { p_report_id: string }
        Returns: {
          accessed_at: string
          reader: string
          user_id: string
        }[]
      }
      gsc_aggregate: {
        Args: {
          p_contains?: string
          p_dimension: string
          p_from: string
          p_limit?: number
          p_search_type?: string
          p_to: string
        }
        Returns: {
          clicks: number
          ctr: number
          impressions: number
          key_1: string
          key_2: string
          position: number
        }[]
      }
      gsc_daily_totals: {
        Args: { p_from: string; p_search_type?: string; p_to: string }
        Returns: {
          clicks: number
          ctr: number
          date: string
          impressions: number
          position: number
        }[]
      }
      has_crm_access: { Args: { _user_id: string }; Returns: boolean }
      has_module_access: {
        Args: { _module: string; _user_id: string }
        Returns: boolean
      }
      increment_agent_tokens: {
        Args: {
          p_conversation_id: string
          p_input_tokens: number
          p_messages: Json
          p_output_tokens: number
        }
        Returns: undefined
      }
      insert_questionnaire_event: {
        Args: {
          p_metadata?: Json
          p_questionnaire_id: string
          p_type_evenement: string
        }
        Returns: undefined
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_feature_enabled: { Args: { _flag: string }; Returns: boolean }
      is_known_learner: { Args: { p_email: string }; Returns: boolean }
      is_service_role: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_signup_allowed: { Args: { p_email: string }; Returns: boolean }
      is_staff_user: { Args: Record<PropertyKey, never>; Returns: boolean }
      learner_accounts_for_emails: {
        Args: { p_emails: string[] }
        Returns: string[]
      }
      learner_author_alias: { Args: { _email: string }; Returns: string }
      learner_can_read_community: {
        Args: { _course_id: string }
        Returns: boolean
      }
      learner_can_read_practice_poll: {
        Args: { _poll_id: string }
        Returns: boolean
      }
      learner_can_read_practice_post: {
        Args: { _post_id: string }
        Returns: boolean
      }
      learner_can_read_shared_deposit: {
        Args: { _deposit_id: string }
        Returns: boolean
      }
      learner_can_read_theme_post: {
        Args: { _course_id: string; _scope: string }
        Returns: boolean
      }
      learner_community_course_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      learner_evaluation_course_id: {
        Args: { p_email: string; p_lms_course_id: string }
        Returns: number
      }
      learner_is_staff_email: { Args: { _email: string }; Returns: boolean }
      learner_password_set: { Args: { p_email: string }; Returns: boolean }
      learner_public_name: {
        Args: { _email: string; _fallback: string }
        Returns: string
      }
      learner_public_photo: { Args: { _email: string }; Returns: string }
      learner_short_name: {
        Args: { _first: string; _last: string }
        Returns: string
      }
      learner_visible_email: { Args: { _email: string }; Returns: string }
      link_tender_duplicates: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      link_transcript_to_network_contact: {
        Args: {
          p_contact_id: string
          p_transcript_id: string
          p_transcript_url: string
        }
        Returns: Json
      }
      link_transcript_to_training: {
        Args: {
          p_allow_multiple?: boolean
          p_training_id: string
          p_transcript_id: string
        }
        Returns: Json
      }
      list_dormant_learner_accounts: {
        Args: { p_years?: number }
        Returns: {
          created_at: string
          email: string
          last_sign_in_at: string
        }[]
      }
      lms_can_read_course: { Args: { _course_id: string }; Returns: boolean }
      lms_deposit_comments_learner_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_display_name: string | null
          author_email: string | null
          content: string | null
          created_at: string | null
          deposit_id: string | null
          id: string | null
          status: string | null
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "lms_deposit_comments_learner_src"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      lms_deposit_reactions_learner_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_email: string | null
          created_at: string | null
          deposit_id: string | null
          id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "lms_deposit_reactions_learner_src"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      lms_enrollment_removal_decision: {
        Args: {
          _course_id: string
          _email: string
          _exclude_participant_id?: string
          _repositioned_to?: string
        }
        Returns: Json
      }
      lms_learner_is_enrolled: {
        Args: { _course_id: string }
        Returns: boolean
      }
      lms_lesson_fingerprint: { Args: { p_lesson_id: string }; Returns: string }
      lms_lesson_fingerprints: {
        Args: { p_lesson_ids: string[] }
        Returns: {
          fingerprint: string
          lesson_id: string
        }[]
      }
      lms_readable_course_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      lms_work_deposits_learner_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_display_name: string | null
          comment: string | null
          course_id: string | null
          created_at: string | null
          file_mime: string | null
          file_name: string | null
          file_rotation: number | null
          file_size: number | null
          file_url: string | null
          id: string | null
          learner_email: string | null
          lesson_id: string | null
          module_id: string | null
          pedagogical_status: string | null
          publication_status: string | null
          trainer_notified_at: string | null
          trainer_notify_requested_at: string | null
          updated_at: string | null
          visibility: string | null
          visibility_changed_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "lms_work_deposits_learner_src"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      mark_attendance_opened: {
        Args: { p_timestamp: string; p_token: string }
        Returns: undefined
      }
      mark_convention_opened: {
        Args: { p_timestamp: string; p_token: string }
        Returns: undefined
      }
      mark_devis_opened: {
        Args: { p_timestamp: string; p_token: string }
        Returns: undefined
      }
      mark_location_signature_opened: {
        Args: { p_opened_at: string; p_token: string }
        Returns: undefined
      }
      mark_participant_cold_evaluation_opened: {
        Args: { p_token: string }
        Returns: undefined
      }
      mark_password_changed: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      mark_password_proven: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      match_documents: {
        Args: {
          filter_source_types?: string[]
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          chunk_index: number
          content: string
          id: string
          metadata: Json
          similarity: number
          source_date: string
          source_id: string
          source_title: string
          source_type: string
        }[]
      }
      match_documents_hybrid:
        | {
            Args: {
              filter_source_types?: string[]
              match_count?: number
              query_embedding: string
              query_text: string
            }
            Returns: {
              chunk_index: number
              content: string
              id: string
              metadata: Json
              similarity: number
              source_date: string
              source_id: string
              source_title: string
              source_type: string
            }[]
          }
        | {
            Args: {
              filter_mission_id?: string
              filter_source_types?: string[]
              match_count?: number
              query_embedding: string
              query_text: string
            }
            Returns: {
              chunk_index: number
              content: string
              id: string
              metadata: Json
              similarity: number
              source_date: string
              source_id: string
              source_title: string
              source_type: string
            }[]
          }
      match_editorial_recommendations: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          id: string
          similarity: number
          status: string
          titre_provisoire: string
        }[]
      }
      match_editorial_themes: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          id: string
          label: string
          signal_count: number
          similarity: number
          univers: string
        }[]
      }
      match_ideas: {
        Args: {
          exclude_id?: string
          match_count?: number
          query_embedding: string
        }
        Returns: {
          id: string
          similarity: number
          status: string
          title: string
        }[]
      }
      match_watch_items: {
        Args: {
          match_count?: number
          match_threshold?: number
          query_embedding: string
        }
        Returns: {
          id: string
          similarity: number
          title: string
        }[]
      }
      match_wp_articles: {
        Args: { match_count?: number; query_embedding: string }
        Returns: {
          id: string
          internal_note: string
          modified_at: string
          popularity: string
          published_at: string
          similarity: number
          title: string
          url: string
          views: number
        }[]
      }
      mcp_save_lms_module: {
        Args: { p_course_id: string; p_module_id: string; p_patch: Json }
        Returns: Json
      }
      monitor_cron_failures: { Args: Record<PropertyKey, never>; Returns: Json }
      monitor_missing_evaluation_reminders: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      move_stale_tickets_to_boite_a_idees: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      next_distribution_contract_reference: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      next_location_contract_ref: { Args: { p_year: number }; Returns: string }
      normalize_person_name: { Args: { v: string }; Returns: string }
      normalize_url: { Args: { u: string }; Returns: string }
      normalize_watch_source_url: { Args: { value: string }; Returns: string }
      pictodico_norm_key: { Args: { t: string }; Returns: string }
      pictodico_register_request: {
        Args: {
          p_error_description?: string
          p_received_at?: string
          p_request_type: string
          p_source: string
          p_source_url?: string
          p_word: string
        }
        Returns: {
          created: boolean
          id: string
          request_count: number
          request_type: string
          word: string
        }[]
      }
      pictodico_text_is_safe: { Args: { p_text: string }; Returns: boolean }
      pictodico_url_decode: { Args: { t: string }; Returns: string }
      pictodico_word_is_valid: { Args: { p_word: string }; Returns: boolean }
      practice_poll_votes_learner_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_email: string | null
          created_at: string | null
          id: string | null
          option_id: string | null
          poll_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "practice_poll_votes_learner_src"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      practice_popular_hashtags: {
        Args: { p_limit?: number }
        Returns: {
          post_count: number
          tag: string
        }[]
      }
      practice_post_comments_learner_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_display_name: string | null
          author_email: string | null
          author_is_staff: boolean | null
          author_photo_url: string | null
          content: string | null
          created_at: string | null
          id: string | null
          is_staff_reply: boolean | null
          post_id: string | null
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "practice_post_comments_learner_src"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      practice_post_reactions_learner_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_display_name: string | null
          author_email: string | null
          created_at: string | null
          id: string | null
          post_id: string | null
          reaction_type: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "practice_post_reactions_learner_src"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      practice_posts_learner_rows: {
        Args: Record<PropertyKey, never>
        Returns: {
          author_display_name: string | null
          author_email: string | null
          author_is_staff: boolean | null
          author_photo_url: string | null
          content: string | null
          course_id: string | null
          created_at: string | null
          deposit_id: string | null
          file_mime: string | null
          file_name: string | null
          file_rotation: number | null
          file_size: number | null
          file_url: string | null
          id: string | null
          is_pinned: boolean | null
          is_staff_treated: boolean | null
          lesson_id: string | null
          updated_at: string | null
          visibility_scope: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "practice_posts_learner_src"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      prerequisites_declared_met: {
        Args: {
          p_answers: Json
          p_no_prerequisites: boolean
          p_prerequisites: string[]
        }
        Returns: boolean
      }
      publish_training_regulation: {
        Args: { p_content: string; p_expected_url: string; p_url: string }
        Returns: Json
      }
      purge_api_usage_events: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      purge_identity_resolution_log: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      purge_seo_history: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      read_vhd_narrative: { Args: { p_report_id: string }; Returns: string }
      reap_stuck_ticket_coding: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      recompute_opportunity_estimated_value: {
        Args: { p_card_id: string }
        Returns: number
      }
      record_editorial_analysis_failure: {
        Args: { p_error: string; p_transcript_id: string }
        Returns: undefined
      }
      refresh_tender_card_actions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      register_formulaire_orphan: {
        Args: {
          p_course_id: number
          p_email: string
          p_first_name: string
          p_form_type: string
          p_last_name: string
        }
        Returns: Json
      }
      reorder_lms_lessons: { Args: { p_items: Json }; Returns: undefined }
      reorder_lms_modules: { Args: { p_items: Json }; Returns: undefined }
      request_book_analysis: { Args: { p_id: string }; Returns: undefined }
      request_password_change: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      resolve_formulaire_token: {
        Args: { p_course_id: number; p_email: string; p_form_type: string }
        Returns: Json
      }
      resolve_login_identity: {
        Args: { p_email: string; p_email_hash: string; p_ip: string }
        Returns: string
      }
      restore_lesson_version: {
        Args: { p_snapshot_id: string }
        Returns: undefined
      }
      resume_book_analysis: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      revoke_other_sessions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      save_game_quote_default: {
        Args: { p_amount: number; p_key: string; p_only_missing?: boolean }
        Returns: undefined
      }
      save_social_content_group: {
        Args: {
          p_details?: Json
          p_format: string
          p_group_id: string
          p_posts: Json
          p_sync: boolean
          p_theme_id?: string
        }
        Returns: string
      }
      save_training_regulation_draft: {
        Args: { p_content: string; p_expected: string }
        Returns: undefined
      }
      search_book_productions: {
        Args: { p_album?: string; p_limit?: number; p_query: string }
        Returns: {
          album: Json
          id: string
          notes: string
          tags: string[]
          thumbnail: string
          title: string
        }[]
      }
      seo_cannibalisation: {
        Args: {
          p_from: string
          p_limit?: number
          p_min_impressions?: number
          p_to: string
        }
        Returns: {
          best_position: number
          clicks: number
          impressions: number
          page_count: number
          pages: string[]
          query: string
        }[]
      }
      seo_content_performance: {
        Args: {
          p_category?: string
          p_from: string
          p_limit?: number
          p_to: string
        }
        Returns: {
          article_id: string
          category: string
          clicks: number
          coverage_state: string
          ctr: number
          has_excerpt: boolean
          impressions: number
          index_verdict: string
          last_crawl_time: string
          lifetime_views: number
          modified_at: string
          period_views: number
          position: number
          published_at: string
          title: string
          url: string
          wp_id: number
        }[]
      }
      seo_queries_for_page: {
        Args: { p_from: string; p_limit?: number; p_page: string; p_to: string }
        Returns: {
          clicks: number
          ctr: number
          impressions: number
          position: number
          query: string
        }[]
      }
      set_prerequisite_decision: {
        Args: {
          p_decided_by?: string
          p_decision: string
          p_participant_id: string
          p_reason: string
          p_validate_survey?: boolean
        }
        Returns: Json
      }
      set_social_group_date: {
        Args: { p_group_id: string; p_scheduled_at: string }
        Returns: number
      }
      set_social_post_media: {
        Args: { p_media_ids: string[]; p_post_id: string }
        Returns: string[]
      }
      set_social_post_published: {
        Args: { p_post_id: string; p_published: boolean }
        Returns: string
      }
      submit_participant_cold_evaluation: {
        Args: { p_data: Json; p_token: string }
        Returns: undefined
      }
      submit_training_survey: {
        Args: { p_answers: Json; p_token: string }
        Returns: Json
      }
      sync_daily_quality_actions: {
        Args: { _user_id?: string }
        Returns: undefined
      }
      sync_training_schedules_from_lives: {
        Args: { p_training_id: string }
        Returns: undefined
      }
      transcript_meeting_date: {
        Args: { p_created_at: string; p_metadata: Json }
        Returns: string
      }
      update_api_key_last_used: { Args: { key_id: string }; Returns: undefined }
      update_evaluation_by_token: {
        Args: { p_data: Json; p_token: string }
        Returns: undefined
      }
      update_participant_after_questionnaire: {
        Args: { p_company?: string; p_token: string }
        Returns: undefined
      }
      update_questionnaire_by_token: {
        Args: { p_data: Json; p_token: string }
        Returns: undefined
      }
      update_reclamation_by_token: {
        Args: { p_data: Json; p_token: string }
        Returns: undefined
      }
      update_social_post_content: {
        Args: { p_media_id: string; p_post_id: string; p_text: string }
        Returns: undefined
      }
      update_sponsor_evaluation_by_token: {
        Args: { p_data: Json; p_token: string }
        Returns: undefined
      }
      update_stakeholder_appreciation_by_token: {
        Args: { p_data: Json; p_token: string }
        Returns: undefined
      }
      update_trainer_evaluation_by_token: {
        Args: { p_data: Json; p_token: string }
        Returns: undefined
      }
      upsert_profile: {
        Args: { p_display_name?: string; p_email: string; p_user_id: string }
        Returns: undefined
      }
      upsert_tender_opportunity: {
        Args: {
          p_initial_status?: string
          p_payload: Json
          p_source: string
          p_source_ref: string
        }
        Returns: string
      }
      url_path: { Args: { u: string }; Returns: string }
      validate_social_content: {
        Args: { p_group_id: string; p_validated: boolean }
        Returns: string
      }
    }
    Enums: {
      app_module:
        | "micro_devis"
        | "formations"
        | "evaluations"
        | "certificates"
        | "ameliorations"
        | "historique"
        | "supertilt_fr"
        | "besoins"
        | "parametres"
        | "events"
        | "emails"
        | "statistiques"
        | "crm"
        | "missions"
        | "okr"
        | "medias"
        | "book"
        | "monitoring"
        | "arena"
        | "reclamations"
        | "appreciations"
        | "lms"
        | "reseau"
        | "screenshots"
        | "veille"
        | "web_analytics"
        | "projets_transverses"
        | "support"
        | "catalogue"
        | "finances"
        | "archives"
        | "transcripts"
        | "temoignages"
        | "dropshipping"
        | "pictodico"
        | "time_tracker"
        | "wc_inbox"
        | "risques"
        | "audit"
        | "ideas"
        | "signalements"
      notification_type:
        | "review_requested"
        | "comment_added"
        | "review_status_changed"
      review_status: "pending" | "in_review" | "approved" | "changes_requested"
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
    Enums: {
      app_module: [
        "micro_devis",
        "formations",
        "evaluations",
        "certificates",
        "ameliorations",
        "historique",
        "supertilt_fr",
        "besoins",
        "parametres",
        "events",
        "emails",
        "statistiques",
        "crm",
        "missions",
        "okr",
        "medias",
        "book",
        "monitoring",
        "arena",
        "reclamations",
        "appreciations",
        "lms",
        "reseau",
        "screenshots",
        "veille",
        "web_analytics",
        "projets_transverses",
        "support",
        "catalogue",
        "finances",
        "archives",
        "transcripts",
        "temoignages",
        "dropshipping",
        "pictodico",
        "time_tracker",
        "wc_inbox",
        "risques",
        "audit",
        "ideas",
        "signalements",
      ],
      notification_type: [
        "review_requested",
        "comment_added",
        "review_status_changed",
      ],
      review_status: ["pending", "in_review", "approved", "changes_requested"],
    },
  },
} as const
