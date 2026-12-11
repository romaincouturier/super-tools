import { useState, type ReactNode } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { academyCharte } from "@/lib/academyCharte";
import { cn } from "@/lib/utils";

/** Champ de saisie des écrans de connexion, au gabarit de l'inscription Academy. */
export function AuthField({
  id,
  label,
  type = "text",
  value,
  onChange,
  placeholder,
  autoComplete,
  autoFocus,
  readOnly,
  required,
  describedBy,
}: {
  id: string;
  label: string;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  readOnly?: boolean;
  required?: boolean;
  describedBy?: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const isPassword = type === "password";

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={type === "email" ? "email" : isPassword ? "password" : id}
          type={isPassword && revealed ? "text" : type}
          className={cn("academy-signup-field", isPassword && "pr-11", readOnly && "academy-auth-readonly")}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          readOnly={readOnly}
          required={required}
          aria-describedby={describedBy}
        />
        {isPassword && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setRevealed((v) => !v)}
            aria-label={revealed ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            className="absolute right-1 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            {revealed ? <EyeOff /> : <Eye />}
          </Button>
        )}
      </div>
    </div>
  );
}

/** Flèche de la charte, à droite du libellé d'un bouton d'action. */
export function AuthArrow() {
  return <img src={academyCharte.fleche} alt="" width={26} height={18} className="academy-charte-arrow" />;
}

/**
 * Bouton principal : pilule jaune pleine largeur, toujours actif. Il n'est
 * inerte que pendant l'envoi (busy) ; ce qui manque s'affiche sous le bouton.
 */
export function AuthButton({
  children,
  busy,
  type = "submit",
  onClick,
}: {
  children: ReactNode;
  busy?: boolean;
  type?: "submit" | "button";
  onClick?: () => void;
}) {
  return (
    <Button type={type} onClick={onClick} disabled={busy} className="academy-primary academy-signup-submit">
      {busy ? <Spinner /> : <>{children} <AuthArrow /></>}
    </Button>
  );
}
