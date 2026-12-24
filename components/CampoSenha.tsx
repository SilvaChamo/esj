"use client";

import { useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

/** Campo de senha com o olho para mostrar e esconder (regra do site). */
export default function CampoSenha({ className = "", ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [ver, setVer] = useState(false);
  return (
    <span className="relative block">
      <input autoComplete="new-password" {...props} type={ver ? "text" : "password"} className={`${className} !pr-10`} />
      <button
        type="button"
        onClick={() => setVer((v) => !v)}
        aria-label={ver ? "Esconder palavra-passe" : "Mostrar palavra-passe"}
        className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 text-navy-900/55 hover:text-navy-900"
      >
        {ver ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </span>
  );
}
