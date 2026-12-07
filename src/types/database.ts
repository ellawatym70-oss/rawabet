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
      activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          from_status: string | null
          id: string
          metadata: Json
          to_status: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          from_status?: string | null
          id?: string
          metadata?: Json
          to_status?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          from_status?: string | null
          id?: string
          metadata?: Json
          to_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "activity_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      angles: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      article_angles: {
        Row: {
          angle_id: string
          article_id: string
        }
        Insert: {
          angle_id: string
          article_id: string
        }
        Update: {
          angle_id?: string
          article_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_angles_angle_id_fkey"
            columns: ["angle_id"]
            isOneToOne: false
            referencedRelation: "angles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_angles_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_authors: {
        Row: {
          article_id: string
          author_role: Database["public"]["Enums"]["author_role"]
          sort_order: number
          user_id: string
        }
        Insert: {
          article_id: string
          author_role?: Database["public"]["Enums"]["author_role"]
          sort_order?: number
          user_id: string
        }
        Update: {
          article_id?: string
          author_role?: Database["public"]["Enums"]["author_role"]
          sort_order?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_authors_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_authors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_authors_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      article_axes: {
        Row: {
          article_id: string
          axis_id: string
        }
        Insert: {
          article_id: string
          axis_id: string
        }
        Update: {
          article_id?: string
          axis_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_axes_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_axes_axis_id_fkey"
            columns: ["axis_id"]
            isOneToOne: false
            referencedRelation: "axes"
            referencedColumns: ["id"]
          },
        ]
      }
      article_revisions: {
        Row: {
          article_id: string
          change_summary: string
          created_at: string
          editor_id: string | null
          id: string
          is_public_correction: boolean
          snapshot_json: Json
          version: number
        }
        Insert: {
          article_id: string
          change_summary?: string
          created_at?: string
          editor_id?: string | null
          id?: string
          is_public_correction?: boolean
          snapshot_json: Json
          version: number
        }
        Update: {
          article_id?: string
          change_summary?: string
          created_at?: string
          editor_id?: string | null
          id?: string
          is_public_correction?: boolean
          snapshot_json?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "article_revisions_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_revisions_editor_id_fkey"
            columns: ["editor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_revisions_editor_id_fkey"
            columns: ["editor_id"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      article_slug_redirects: {
        Row: {
          article_id: string
          created_at: string
          old_slug: string
        }
        Insert: {
          article_id: string
          created_at?: string
          old_slug: string
        }
        Update: {
          article_id?: string
          created_at?: string
          old_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_slug_redirects_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_tags: {
        Row: {
          article_id: string
          tag_id: string
        }
        Insert: {
          article_id: string
          tag_id: string
        }
        Update: {
          article_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_tags_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          content_json: Json
          content_text: string
          cover_media_id: string | null
          created_at: string
          created_by: string
          excerpt: string
          facts_reviewed: boolean
          facts_reviewed_at: string | null
          facts_reviewed_by: string | null
          id: string
          is_demo: boolean
          kicker: string
          published_at: string | null
          reading_time_min: number
          scheduled_at: string | null
          search_text: string
          seo_meta: Json
          slug: string
          status: Database["public"]["Enums"]["article_status"]
          subtitle: string
          title: string
          type: Database["public"]["Enums"]["article_type"]
          type_data: Json
          trashed_at: string | null
          trashed_from_status: Database["public"]["Enums"]["article_status"] | null
          updated_at: string
          version: number
        }
        Insert: {
          content_json?: Json
          content_text?: string
          cover_media_id?: string | null
          created_at?: string
          created_by: string
          excerpt?: string
          facts_reviewed?: boolean
          facts_reviewed_at?: string | null
          facts_reviewed_by?: string | null
          id?: string
          is_demo?: boolean
          kicker?: string
          published_at?: string | null
          reading_time_min?: number
          scheduled_at?: string | null
          search_text?: string
          seo_meta?: Json
          slug: string
          status?: Database["public"]["Enums"]["article_status"]
          subtitle?: string
          title: string
          type?: Database["public"]["Enums"]["article_type"]
          type_data?: Json
          trashed_at?: string | null
          trashed_from_status?: Database["public"]["Enums"]["article_status"] | null
          updated_at?: string
          version?: number
        }
        Update: {
          content_json?: Json
          content_text?: string
          cover_media_id?: string | null
          created_at?: string
          created_by?: string
          excerpt?: string
          facts_reviewed?: boolean
          facts_reviewed_at?: string | null
          facts_reviewed_by?: string | null
          id?: string
          is_demo?: boolean
          kicker?: string
          published_at?: string | null
          reading_time_min?: number
          scheduled_at?: string | null
          search_text?: string
          seo_meta?: Json
          slug?: string
          status?: Database["public"]["Enums"]["article_status"]
          subtitle?: string
          title?: string
          type?: Database["public"]["Enums"]["article_type"]
          type_data?: Json
          trashed_at?: string | null
          trashed_from_status?: Database["public"]["Enums"]["article_status"] | null
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "articles_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_facts_reviewed_by_fkey"
            columns: ["facts_reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_facts_reviewed_by_fkey"
            columns: ["facts_reviewed_by"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      axes: {
        Row: {
          created_at: string
          description: string
          id: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      collection_items: {
        Row: {
          article_id: string
          collection_id: string
          sort_order: number
        }
        Insert: {
          article_id: string
          collection_id: string
          sort_order?: number
        }
        Update: {
          article_id?: string
          collection_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "collection_items_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          cover_media_id: string | null
          created_at: string
          created_by: string
          id: string
          intro: string
          is_demo: boolean
          published_at: string | null
          slug: string
          status: Database["public"]["Enums"]["collection_status"]
          title: string
          updated_at: string
        }
        Insert: {
          cover_media_id?: string | null
          created_at?: string
          created_by: string
          id?: string
          intro?: string
          is_demo?: boolean
          published_at?: string | null
          slug: string
          status?: Database["public"]["Enums"]["collection_status"]
          title: string
          updated_at?: string
        }
        Update: {
          cover_media_id?: string | null
          created_at?: string
          created_by?: string
          id?: string
          intro?: string
          is_demo?: boolean
          published_at?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["collection_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collections_cover_media_id_fkey"
            columns: ["cover_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collections_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      frontpage_slots: {
        Row: {
          article_id: string | null
          collection_id: string | null
          slot_key: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          article_id?: string | null
          collection_id?: string | null
          slot_key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          article_id?: string | null
          collection_id?: string | null
          slot_key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "frontpage_slots_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "frontpage_slots_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "frontpage_slots_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "frontpage_slots_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      media: {
        Row: {
          alt_text: string
          caption: string
          created_at: string
          credit: string
          focal_x: number
          focal_y: number
          height: number | null
          id: string
          is_demo: boolean
          license: string
          mime_type: string
          size_bytes: number
          storage_path: string
          updated_at: string
          uploaded_by: string | null
          width: number | null
        }
        Insert: {
          alt_text: string
          caption?: string
          created_at?: string
          credit?: string
          focal_x?: number
          focal_y?: number
          height?: number | null
          id?: string
          is_demo?: boolean
          license?: string
          mime_type: string
          size_bytes: number
          storage_path: string
          updated_at?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Update: {
          alt_text?: string
          caption?: string
          created_at?: string
          credit?: string
          focal_x?: number
          focal_y?: number
          height?: number | null
          id?: string
          is_demo?: boolean
          license?: string
          mime_type?: string
          size_bytes?: number
          storage_path?: string
          updated_at?: string
          uploaded_by?: string | null
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "media_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_media_id: string | null
          bio: string
          can_review_facts: boolean
          created_at: string
          email: string | null
          full_name: string
          id: string
          is_active: boolean
          member_removed_at: string | null
          role: Database["public"]["Enums"]["user_role"]
          slug: string
          updated_at: string
        }
        Insert: {
          avatar_media_id?: string | null
          bio?: string
          can_review_facts?: boolean
          created_at?: string
          email?: string | null
          full_name?: string
          id: string
          is_active?: boolean
          member_removed_at?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          slug: string
          updated_at?: string
        }
        Update: {
          avatar_media_id?: string | null
          bio?: string
          can_review_facts?: boolean
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          member_removed_at?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_avatar_media_id_fkey"
            columns: ["avatar_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
        ]
      }
      review_notes: {
        Row: {
          article_id: string
          author_id: string
          block_id: string | null
          body: string
          created_at: string
          id: string
          resolved_at: string | null
          resolved_by: string | null
          status: Database["public"]["Enums"]["review_note_status"]
          updated_at: string
        }
        Insert: {
          article_id: string
          author_id: string
          block_id?: string | null
          body: string
          created_at?: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["review_note_status"]
          updated_at?: string
        }
        Update: {
          article_id?: string
          author_id?: string
          block_id?: string | null
          body?: string
          created_at?: string
          id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: Database["public"]["Enums"]["review_note_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_notes_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_notes_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_notes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "review_notes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "site_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "site_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "public_authors"
            referencedColumns: ["id"]
          },
        ]
      }
      sources: {
        Row: {
          article_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["source_kind"]
          note: string
          published_date: string | null
          publisher: string
          sort_order: number
          title: string
          url: string | null
        }
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["source_kind"]
          note?: string
          published_date?: string | null
          publisher?: string
          sort_order?: number
          title: string
          url?: string | null
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["source_kind"]
          note?: string
          published_date?: string | null
          publisher?: string
          sort_order?: number
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sources_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      subscribers: {
        Row: {
          confirmed_at: string | null
          created_at: string
          email: string
          id: string
          status: Database["public"]["Enums"]["subscriber_status"]
          unsubscribed_at: string | null
          updated_at: string
        }
        Insert: {
          confirmed_at?: string | null
          created_at?: string
          email: string
          id?: string
          status?: Database["public"]["Enums"]["subscriber_status"]
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Update: {
          confirmed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          status?: Database["public"]["Enums"]["subscriber_status"]
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          created_at: string
          id: string
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          slug?: string
        }
        Relationships: []
      }
    }
    Views: {
      public_authors: {
        Row: {
          avatar_media_id: string | null
          bio: string | null
          full_name: string | null
          id: string | null
          slug: string | null
        }
        Insert: {
          avatar_media_id?: string | null
          bio?: string | null
          full_name?: string | null
          id?: string | null
          slug?: string | null
        }
        Update: {
          avatar_media_id?: string | null
          bio?: string | null
          full_name?: string | null
          id?: string | null
          slug?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_avatar_media_id_fkey"
            columns: ["avatar_media_id"]
            isOneToOne: false
            referencedRelation: "media"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      remove_editorial_member: {
        Args: { actor_id: string; member_id: string }
        Returns: boolean
      }
      open_article_editing_copy: { Args: { target_id: string }; Returns: string | null };
      get_original_article_for_copy: { Args: { copy_id: string }; Returns: string | null };
      reset_review_pin: { Args: { actor_id: string; digest: string }; Returns: boolean };
      publish_due_approved_articles: {
        Args: never;
        Returns: { article_id: string; article_slug: string; section_slugs: string[] }[];
      };
      link_existing_firebase_admin: {
        Args: { admin_id: string; confirmed_email: string; firebase_issuer: string };
        Returns: boolean;
      };
      complete_firebase_invitation_registration: {
        Args: { invitation_digest: string; registration_lease: string; member_name: string };
        Returns: boolean;
      };
      record_firebase_membership: { Args: { firebase_id: string; confirmed_email: string }; Returns: string | null };
      list_firebase_memberships: {
        Args: { admin_id: string };
        Returns: { firebase_uid: string; email: string; display_name: string; verified_at: string }[];
      };
      decide_firebase_membership: {
        Args: { admin_id: string; firebase_id: string; assigned_role: Database["public"]["Enums"]["user_role"] | null; firebase_issuer: string };
        Returns: boolean;
      };
      open_firebase_editorial_session: { Args: { actor_id: string; digest: string }; Returns: boolean }
      check_firebase_editorial_session: {
        Args: { digest: string; active_interaction: boolean }
        Returns: string | null
      }
      close_firebase_editorial_session: { Args: { digest: string }; Returns: undefined }
      issue_firebase_invitation: {
        Args: { admin_id: string; invited_email: string; invitation_digest: string; member_name?: string }
        Returns: boolean
      }
      reserve_firebase_invitation: {
        Args: { invitation_digest: string }
        Returns: { firebase_uid: string; email: string; lease: string; suggested_name: string | null }[]
      }
      complete_firebase_invitation: {
        Args: { invitation_digest: string; registration_lease: string }
        Returns: boolean
      }
      release_firebase_invitation: {
        Args: { invitation_digest: string; registration_lease: string }
        Returns: undefined
      }
      create_editorial_invitation: {
        Args: { admin_id: string; invited_email: string; invitation_digest: string }
        Returns: boolean
      }
      find_editorial_invitation: { Args: { invitation_digest: string }; Returns: string | null }
      submit_editorial_request: { Args: { account_id: string; invitation_digest: string }; Returns: string }
      list_editorial_requests: {
        Args: { admin_id: string }
        Returns: { profile_id: string; email: string; full_name: string; requested_at: string }[]
      }
      decide_editorial_request: {
        Args: { admin_id: string; target_id: string; assigned_role: Database["public"]["Enums"]["user_role"] | null }
        Returns: boolean
      }
      return_article_from_review: {
        Args: { actor_id: string; target_article_id: string; expected_version: number; review_comment: string }
        Returns: boolean
      }
      read_review_pin_digest: { Args: { actor_id: string }; Returns: string | null }
      approve_article_publication: {
        Args: {
          actor_id: string; verified_digest: string; article_id: string; expected_version: number;
          target_status: "published" | "scheduled"; publish_at: string | null
        }
        Returns: {
          id: string; status: Database["public"]["Enums"]["article_status"]; version: number;
          published_at: string | null; scheduled_at: string | null
        }[]
      }
      initialize_review_pin: {
        Args: { actor_id: string; digest: string }
        Returns: boolean
      }
      article_trash_has_media: {
        Args: { media_ids: string[] }
        Returns: boolean
      }
      list_article_trash: {
        Args: { page_offset: number }
        Returns: { id: string; title: string; trashed_at: string; expires_at: string }[]
      }
      move_articles_to_trash: {
        Args: { article_ids: string[] }
        Returns: { article_slug: string }[]
      }
      restore_trashed_article: {
        Args: { article_id: string }
        Returns: boolean
      }
      consume_request_budget: {
        Args: { request_scope: string; client_digest: string }
        Returns: number
      }
      can_current_user_review_facts: { Args: never; Returns: boolean }
      current_user_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      is_active_editorial_user: { Args: never; Returns: boolean }
      normalize_arabic: { Args: { input: string }; Returns: string }
      search_published_articles:
        | {
            Args: {
              filter_axis_slug?: string
              filter_type?: Database["public"]["Enums"]["article_type"]
              page_limit?: number
              page_offset?: number
              search_query: string
            }
            Returns: {
              cover_media_id: string
              excerpt: string
              id: string
              published_at: string
              reading_time_min: number
              similarity_score: number
              slug: string
              subtitle: string
              title: string
              total_count: number
              type: Database["public"]["Enums"]["article_type"]
            }[]
          }
        | {
            Args: {
              filter_angle_slug: string
              filter_axis_slug: string
              filter_type: Database["public"]["Enums"]["article_type"]
              page_limit: number
              page_offset: number
              search_query: string
            }
            Returns: {
              cover_media_id: string
              excerpt: string
              id: string
              kicker: string
              published_at: string
              reading_time_min: number
              similarity_score: number
              slug: string
              subtitle: string
              title: string
              total_count: number
              type: Database["public"]["Enums"]["article_type"]
            }[]
          }
    }
    Enums: {
      article_status:
        | "pitch"
        | "draft"
        | "in_review"
        | "changes_requested"
        | "ready"
        | "scheduled"
        | "published"
        | "archived"
      article_type:
        | "news"
        | "article"
        | "investigation"
        | "interview"
        | "story"
        | "data_report"
      author_role: "primary" | "co_author" | "fact_checker"
      collection_status: "draft" | "published" | "archived"
      review_note_status: "open" | "resolved" | "dismissed"
      source_kind: "study" | "document" | "interview" | "link" | "data"
      subscriber_status: "pending" | "active" | "unsubscribed"
      user_role:
        | "admin"
        | "editor_in_chief"
        | "editor"
        | "writer"
        | "media_manager"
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
      article_status: [
        "pitch",
        "draft",
        "in_review",
        "changes_requested",
        "ready",
        "scheduled",
        "published",
        "archived",
      ],
      article_type: [
        "news",
        "article",
        "investigation",
        "interview",
        "story",
        "data_report",
      ],
      author_role: ["primary", "co_author", "fact_checker"],
      collection_status: ["draft", "published", "archived"],
      review_note_status: ["open", "resolved", "dismissed"],
      source_kind: ["study", "document", "interview", "link", "data"],
      subscriber_status: ["pending", "active", "unsubscribed"],
      user_role: [
        "admin",
        "editor_in_chief",
        "editor",
        "writer",
        "media_manager",
      ],
    },
  },
} as const
