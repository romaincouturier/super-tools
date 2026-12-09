import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export default function AcademyIllustration({ src, fallbackSrc, className }: { src: string; fallbackSrc?: string; className?: string }) {
  const [current, setCurrent] = useState(src);
  const [failed, setFailed] = useState(false);
  useEffect(() => { setCurrent(src); setFailed(false); }, [src]);
  if (failed) return null;
  const onError = () => {
    if (fallbackSrc && current !== fallbackSrc) setCurrent(fallbackSrc);
    else setFailed(true);
  };
  return <img src={current} width={200} height={200} alt="" loading="lazy" className={cn("academy-illustration", className)} onError={onError} />;
}
