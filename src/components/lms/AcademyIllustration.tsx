import { useState } from "react";
import { cn } from "@/lib/utils";

export default function AcademyIllustration({ src, className }: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return <img src={src} width={200} height={200} alt="" loading="lazy" className={cn("academy-illustration", className)} onError={() => setFailed(true)} />;
}
