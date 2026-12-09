import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { normalizeEmail } from "@/lib/stringUtils";
import { setLearnerLinksStaff, withoutIdentityParams } from "@/lib/learnerLinks";

/**
 * Identité de l'apprenant pour les écrans LMS : uniquement la session.
 * Un paramètre `?email=` n'est honoré que pour l'équipe (prévisualisation) ;
 * pour un apprenant il est ignoré puis retiré de l'adresse, afin que les
 * anciens liens continuent de fonctionner sans rien exposer.
 */
export function resolveLearnerEmail(params: {
  sessionEmail: string | null;
  urlEmail: string;
  isStaff: boolean;
}): string {
  const { sessionEmail, urlEmail, isStaff } = params;
  if (isStaff) return urlEmail || sessionEmail || "";
  return sessionEmail || "";
}

export function useLearnerIdentity(urlEmail: string) {
  const location = useLocation();
  const navigate = useNavigate();
  const [state, setState] = useState<{ email: string; sessionEmail: string; resolved: boolean; isStaff: boolean }>({
    email: "",
    sessionEmail: "",
    resolved: false,
    isStaff: false,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const sessionEmail = normalizeEmail(session?.user?.email);
      let isStaff = false;
      if (session?.user) {
        const { data } = await supabase
          .from("profiles")
          .select("user_id")
          .eq("user_id", session.user.id)
          .maybeSingle();
        isStaff = !!data;
      }
      if (cancelled) return;
      setLearnerLinksStaff(isStaff);
      setState({
        email: resolveLearnerEmail({ sessionEmail, urlEmail: normalizeEmail(urlEmail) ?? "", isStaff }),
        sessionEmail: sessionEmail ?? "",
        resolved: true,
        isStaff,
      });
    })();
    return () => { cancelled = true; };
  }, [urlEmail]);

  useEffect(() => {
    if (!state.resolved || state.isStaff) return;
    const cleaned = withoutIdentityParams(location.search);
    if (cleaned !== null) navigate(`${location.pathname}${cleaned}${location.hash}`, { replace: true });
  }, [state.resolved, state.isStaff, location.pathname, location.search, location.hash, navigate]);

  return state;
}
