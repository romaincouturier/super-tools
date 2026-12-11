import { useNavigate } from "react-router-dom";
import { AuthCard, AuthLead, AuthShell, AuthTitle } from "@/components/auth/AuthShell";
import { AuthButton } from "@/components/auth/AuthField";
import { useSession } from "@/hooks/useSession";
import { useContactEmail } from "@/hooks/useContactEmail";

/**
 * Compte authentifié qui n'est rattaché ni à l'équipe ni à une formation
 * (critère 13). État terminal et explicite : ni renvoi vers le back-office,
 * ni boucle vers la connexion.
 */
export default function CompteSansAcces() {
  const contactEmail = useContactEmail();
  const { email, signOut } = useSession();
  const navigate = useNavigate();

  return (
    <AuthShell link={{ to: "/connexion", label: "Aller à la connexion" }}>
      <AuthCard>
        <AuthTitle>
          Votre compte n'a pas encore d'accès
        </AuthTitle>
        <AuthLead>
          Votre compte {email ? <strong>{email}</strong> : null} existe bien, mais aucune formation
          ni aucun espace ne lui est rattaché. Écrivez-nous, nous réglons cela rapidement.
        </AuthLead>
        <div className="academy-auth-form">
          <a
            href={`mailto:${contactEmail}?subject=${encodeURIComponent("Mon compte n'a pas d'accès")}&body=${encodeURIComponent(`Bonjour,\n\nMon compte ${email ?? ""} n'a accès à aucune formation.\n\nMerci de votre aide.`)}`}
            className="academy-auth-link"
          >
            Écrire au support
          </a>
          <AuthButton
            type="button"
            onClick={async () => {
              await signOut();
              navigate("/connexion", { replace: true });
            }}
          >
            Me déconnecter
          </AuthButton>
        </div>
      </AuthCard>
    </AuthShell>
  );
}
