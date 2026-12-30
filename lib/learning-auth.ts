import { createClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import type { LearningIdentity } from "@/lib/learning-data";

type LearningAuthResult =
  | { user: LearningIdentity; status?: never; message?: never }
  | { user: null; status: 401 | 503; message: string };

export async function authenticateLearningRequest(
  request: NextRequest
): Promise<LearningAuthResult> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      user: null,
      status: 503,
      message: "L’authentification Supabase n’est pas configurée."
    };
  }

  const accessToken = request.headers
    .get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) {
    return { user: null, status: 401, message: "Connexion requise." };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });
    const { data, error } = await supabase.auth.getUser(accessToken);
    const serviceUnavailable = (error?.status ?? 0) >= 500;

    if (error || !data.user?.email) {
      return {
        user: null,
        status: serviceUnavailable ? 503 : 401,
        message: serviceUnavailable
          ? "Le service d’authentification est momentanément indisponible."
          : "Session invalide. Reconnecte-toi."
      };
    }

    const name = data.user.user_metadata?.name;
    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        ...(typeof name === "string" && name.trim() ? { name: name.trim() } : {})
      }
    };
  } catch {
    return {
      user: null,
      status: 503,
      message: "Le service d’authentification est momentanément indisponible."
    };
  }
}
