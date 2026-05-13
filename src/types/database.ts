// Types Supabase — seront régénérés via `npx supabase gen types typescript`
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          metier: string | null;
          raison_sociale: string | null;
          siret: string | null;
          ville: string | null;
          telephone: string | null;
          email_pro: string | null;
          logo_url: string | null;
          signature_email: string | null;
          mentions_legales: Json;
          marge_default: number;
          tva_default: number;
          abonnement_status: string;
          stripe_customer_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
      };
      clients: {
        Row: {
          id: string;
          artisan_id: string;
          nom: string;
          email: string | null;
          telephone: string | null;
          adresse: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["clients"]["Row"],
          "id" | "created_at"
        > &
          Partial<Pick<Database["public"]["Tables"]["clients"]["Row"], "id">>;
        Update: Partial<Database["public"]["Tables"]["clients"]["Row"]>;
      };
      devis: {
        Row: {
          id: string;
          artisan_id: string;
          client_id: string | null;
          numero: string;
          statut: string;
          contenu: Json;
          total_ht: number | null;
          total_ttc: number | null;
          share_token: string | null;
          share_expires_at: string | null;
          envoye_le: string | null;
          accepte_le: string | null;
          refuse_le: string | null;
          signature_client: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["devis"]["Row"],
          "id" | "created_at" | "updated_at"
        > &
          Partial<Pick<Database["public"]["Tables"]["devis"]["Row"], "id">>;
        Update: Partial<Database["public"]["Tables"]["devis"]["Row"]>;
      };
      agent_runs: {
        Row: {
          id: string;
          artisan_id: string | null;
          devis_id: string | null;
          mode: string;
          model: string | null;
          input_tokens: number | null;
          output_tokens: number | null;
          duration_ms: number | null;
          status: string | null;
          error_message: string | null;
          created_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["agent_runs"]["Row"],
          "id" | "created_at"
        > &
          Partial<
            Pick<Database["public"]["Tables"]["agent_runs"]["Row"], "id">
          >;
        Update: Partial<Database["public"]["Tables"]["agent_runs"]["Row"]>;
      };
    };
  };
}
