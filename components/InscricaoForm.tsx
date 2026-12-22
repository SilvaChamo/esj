"use client";

import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { submitInscricao } from "@/lib/inscricoes";
import { cmsError } from "@/lib/cms";
import Link from "next/link";
import {
  DELEGACOES,
  DOCUMENT_FIELDS,
  ESTADOS_CIVIS,
  PROVINCIAS,
  SEXOS,
} from "@/lib/inscricao";
import {
  ANO_INSCRICOES,
  NIVEIS,
  REGIME_LABEL,
  REGIMES,
  cursoPorSlug,
  cursosDoNivel,
} from "@/lib/admissao";
import { useFiltroAdmissao } from "@/components/AdmissaoSidebar";
import Select from "@/components/Select";

type FileMap = Record<string, File | null>;

const emptyFiles = DOCUMENT_FIELDS.reduce((acc, doc) => {
  acc[doc.id] = null;
  return acc;
}, {} as FileMap);

const STEPS = [
  { title: "Curso pretendido", tab: "Curso", docs: [] as string[] },
  { title: "Identificação", tab: "Identificação", docs: ["bi", "foto"] },
  { title: "Contacto e residência", tab: "Contacto", docs: [] as string[] },
  {
    title: "Habilitações literárias",
    tab: "Habilitações",
    docs: ["certificado", "nascimento", "equivalencia"],
  },
  { title: "Declaração", tab: "Declaração", docs: ["pagamento"] },
];

// shortcut: valor e conta inventados para a apresentação, trocar pelos reais da ESJ antes de publicar
const TAXA = "500,00 MT";
const CONTA_BANCARIA = ["Banco: Millennium BIM", "Conta: 123456789", "NIB: 0001 0000 12345678901 54", "Titular: Escola Superior de Jornalismo"];
const FORMAS = ["M-Pesa", "Transferência bancária"];

export default function InscricaoForm() {
  const { filtro, lock } = useFiltroAdmissao();
  const [step, setStep] = useState(0);
  const [forma, setForma] = useState("");
  const [telMpesa, setTelMpesa] = useState("");
  const [refMpesa, setRefMpesa] = useState("");
  const [aPagar, setAPagar] = useState(false);
  const [files, setFiles] = useState<FileMap>(emptyFiles);
  const [course1, setCourse1] = useState("");
  const [nivelLocal, setNivelLocal] = useState(filtro.nivel);
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const last = step === STEPS.length - 1;
  const nivelActivo = lock.nivel ? filtro.nivel : nivelLocal;
  const courses = useMemo(
    () => cursosDoNivel(nivelActivo).map((c) => c.titulo),
    [nivelActivo]
  );
  const lockedCourse = lock.curso
    ? cursoPorSlug(filtro.curso || "", filtro.nivel)?.titulo || filtro.curso || ""
    : "";

  useEffect(() => {
    setNivelLocal(filtro.nivel);
  }, [filtro.nivel]);

  useEffect(() => {
    if (lockedCourse) {
      setCourse1(lockedCourse);
      return;
    }
    setCourse1((current) => (courses.includes(current) ? current : ""));
  }, [lockedCourse, courses]);

  const onFile = (id: string, file: File | null) => {
    if (file && file.size > 5 * 1024 * 1024) {
      setError(`O ficheiro “${file.name}” ultrapassa 5 MB.`);
      return;
    }
    setError("");
    setFiles((prev) => ({ ...prev, [id]: file }));
  };

  const goNext = () => {
    setError("");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const goBack = () => {
    setError("");
    setStep((s) => Math.max(s - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const pagarMpesa = async () => {
    setError("");
    setAPagar(true);
    try {
      const res = await fetch("/api/pagamento-mpesa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ telefone: telMpesa }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setRefMpesa(json.referencia);
    } catch (err) {
      setError(cmsError(err));
    } finally {
      setAPagar(false);
    }
  };

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!last) {
      goNext();
      return;
    }
    if (forma === "M-Pesa" && !refMpesa) {
      setError("Confirme o pagamento M-Pesa antes de registar");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const protocolo = await submitInscricao(new FormData(e.currentTarget), files);
      setSubmitted(protocolo);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(cmsError(err));
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <div className="border border-navy-100 bg-white p-5 sm:p-8 md:p-12 min-w-0">
        <p className="text-leaf font-semibold text-[11px] lg:text-xs">Pré-inscrição recebida</p>
        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-navy-900 mt-2">
          Guarde o número de protocolo
        </h2>
        <p className="mt-6 font-serif text-2xl text-sky">{submitted}</p>
        <p className="mt-4 text-[11px] lg:text-xs text-navy-900/70 leading-relaxed max-w-xl">
          A Secretaria Académica vai conferir os documentos. Use este número em
          qualquer contacto sobre a candidatura ao ano lectivo {ANO_INSCRICOES}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/edital"
            className="esj-btn-hover bg-navy-800 text-white font-semibold text-[11px] lg:text-xs tracking-wide px-5 py-3 transition-colors"
          >
            VOLTAR AO EDITAL
          </Link>
          <Link
            href="/"
            className="esj-btn-hover border border-navy-800 text-navy-800 hover:text-white font-semibold text-[11px] lg:text-xs tracking-wide px-5 py-3 transition-colors"
          >
            IR AO INÍCIO
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 max-w-full overflow-x-hidden">
      <nav aria-label="Etapas da pré-inscrição" className="mb-8">
        <p className="text-[11px] lg:text-xs font-semibold text-navy-900/55 sm:hidden mb-4">
          Etapa {step + 1} de {STEPS.length} — {STEPS[step].title}
        </p>
        <ol className="relative flex justify-between">
          <div className="absolute top-4 left-0 right-0 h-0.5 bg-navy-100" aria-hidden />
          <div
            className="absolute top-4 left-0 h-0.5 bg-leaf transition-all"
            style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }}
            aria-hidden
          />
          {STEPS.map((item, i) => (
            <li key={item.tab} className="relative z-10 flex flex-col items-center gap-2 min-w-0 px-1">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep(i);
                }}
                aria-current={i === step ? "step" : undefined}
                aria-label={item.tab}
                className={`w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-[11px] lg:text-xs font-bold border-2 transition-colors ${
                  i === step
                    ? "bg-leaf border-leaf text-white"
                    : i < step
                      ? "bg-white border-leaf text-leaf"
                      : "bg-white border-navy-100 text-navy-900/40"
                }`}
              >
                {i + 1}
              </button>
              <span
                className={`hidden sm:block text-[11px] font-bold text-center leading-tight ${
                  i === step ? "text-leaf" : "text-navy-900/55"
                }`}
              >
                {item.tab}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <form noValidate /* TEMPORÁRIO: sem campos obrigatórios, só para apresentar — retirar */ onSubmit={onSubmit} className="boletim border border-navy-100 bg-white min-w-0">
        <div className="px-4 sm:px-6 md:px-10 py-8 md:py-6 md:py-8 min-w-0">
        <h2 className="font-serif text-lg md:text-xl lg:text-2xl font-bold text-navy-900 mb-6">{STEPS[step].title}</h2>

        <div data-step="0" className={step === 0 ? "space-y-6" : "hidden"}>
          <div className="grid md:grid-cols-2 gap-5 min-w-0">
            {lock.nivel ? (
              <Field label="Nível">
                <input name="nivel" value={filtro.nivel} readOnly className="esj-field bg-cream" />
              </Field>
            ) : (
              <Field label="Nível" required>
                <Select
                  name="nivel"
                  required={step === 0}
                  value={nivelLocal}
                  onChange={(e) => setNivelLocal(e.target.value as (typeof NIVEIS)[number])}
                  className="esj-field"
                >
                  {NIVEIS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {lock.curso ? (
              <Field label="Primeira opção">
                <input name="curso1" value={course1} readOnly className="esj-field bg-cream" />
              </Field>
            ) : (
              <Field label="Primeira opção" required>
                <Select
                  name="curso1"
                  required={step === 0}
                  value={course1}
                  onChange={(e) => setCourse1(e.target.value)}
                  className="esj-field"
                >
                  <option value="">Seleccione o curso</option>
                  {courses.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {!lock.curso && (
              <Field label="Segunda opção" required>
                <Select name="curso2" required={step === 0} className="esj-field">
                  <option value="">Seleccione o curso</option>
                  {courses.filter((c) => c !== course1).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {lock.regime ? (
              <Field label="Regime">
                <input name="turno" value={filtro.regime} readOnly className="esj-field bg-cream" />
                <span className="mt-1 block text-[11px] lg:text-xs text-navy-900/50">
                  {REGIME_LABEL[filtro.regime]}
                </span>
              </Field>
            ) : (
              <Field label="Regime" required>
                <Select name="turno" required={step === 0} defaultValue={filtro.regime} className="esj-field">
                  <option value="">Seleccione</option>
                  {REGIMES.map((s) => (
                    <option key={s} value={s}>
                      {REGIME_LABEL[s]}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Ano lectivo">
              <input className="esj-field bg-cream" value={ANO_INSCRICOES} readOnly />
            </Field>
            <Field label="Delegação">
              <Select name="delegacao" defaultValue={DELEGACOES[0]} className="esj-field">
                {DELEGACOES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>

        <div data-step="1" className={step === 1 ? "space-y-6" : "hidden"}>
          <div className="grid md:grid-cols-2 gap-5 min-w-0">
            <Field label="Nome completo" required className="md:col-span-2">
              <input name="nome" required={step === 1} autoComplete="name" className="esj-field" />
            </Field>
            <Field label="Nome do pai" required>
              <input name="pai" required={step === 1} className="esj-field" />
            </Field>
            <Field label="Nome da mãe" required>
              <input name="mae" required={step === 1} className="esj-field" />
            </Field>
            <Field label="Sexo" required>
              <Select name="sexo" required={step === 1} className="esj-field">
                <option value="">Seleccione</option>
                {SEXOS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Estado civil" required>
              <Select name="estadoCivil" required={step === 1} className="esj-field">
                <option value="">Seleccione</option>
                {ESTADOS_CIVIS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Data de nascimento" required>
              <input name="nascimento" type="date" required={step === 1} className="esj-field" />
            </Field>
            <Field label="Nacionalidade" required>
              <input
                name="nacionalidade"
                required={step === 1}
                defaultValue="Moçambicana"
                className="esj-field"
              />
            </Field>
            <Field label="Naturalidade (província)" required>
              <Select name="naturalidade" required={step === 1} className="esj-field">
                <option value="">Seleccione</option>
                {PROVINCIAS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="N.º do BI ou Passaporte" required>
              <input name="bi" required={step === 1} className="esj-field" />
            </Field>
            <Field label="Validade do documento" required>
              <input name="biValidade" type="date" required={step === 1} className="esj-field" />
            </Field>
            <Field label="NUIT">
              <input name="nuit" className="esj-field" />
            </Field>
          </div>
          <Attachments ids={STEPS[1].docs} files={files} onFile={onFile} active={step === 1} />
        </div>

        <div data-step="2" className={step === 2 ? "space-y-6" : "hidden"}>
          <div className="grid md:grid-cols-2 gap-5 min-w-0">
            <Field label="Telemóvel" required>
              <input name="telefone" type="tel" required={step === 2} autoComplete="tel" className="esj-field" />
            </Field>
            <Field label="Telemóvel alternativo" required>
              <input name="telefone2" type="tel" required={step === 2} className="esj-field" />
            </Field>
            <Field label="Correio electrónico" required className="md:col-span-2">
              <input name="email" type="email" required={step === 2} autoComplete="email" className="esj-field" />
            </Field>
            <Field label="Província de residência" required>
              <Select name="provincia" required={step === 2} className="esj-field">
                <option value="">Seleccione</option>
                {PROVINCIAS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Distrito / município" required>
              <input name="distrito" required={step === 2} className="esj-field" />
            </Field>
            <Field label="Bairro, avenida ou rua" required className="md:col-span-2">
              <input name="morada" required={step === 2} className="esj-field" />
            </Field>
          </div>
        </div>

        <div data-step="3" className={step === 3 ? "space-y-6" : "hidden"}>
          <div className="grid md:grid-cols-2 gap-5 min-w-0">
            <Field label="Escola de proveniência" required className="md:col-span-2">
              <input name="escola" required={step === 3} className="esj-field" />
            </Field>
            <Field label="Ano de conclusão da 12.ª classe" required>
              <input
                name="anoConclusao"
                type="number"
                min="1990"
                max="2026"
                required={step === 3}
                className="esj-field"
              />
            </Field>
            <Field label="Média final" required>
              <input
                name="media"
                type="number"
                min="10"
                max="20"
                step="0.1"
                required={step === 3}
                className="esj-field"
              />
            </Field>
            <p className="md:col-span-2 text-[11px] lg:text-xs text-navy-900/65 leading-relaxed">
              Os exames de admissão da ESJ são em Português e História, para todas as licenciaturas
            </p>
          </div>
          <Attachments ids={STEPS[3].docs} files={files} onFile={onFile} active={step === 3} />
        </div>

        <div data-step="4" className={step === 4 ? "space-y-6" : "hidden"}>
          <label className="flex items-start gap-3 text-[11px] lg:text-xs text-navy-900/80 leading-relaxed">
            <input type="checkbox" required={step === 4} className="mt-1 accent-leaf shrink-0" />
            <span>
              Declaro que os dados e documentos apresentados são verdadeiros e assumo as
              consequências legais de qualquer falsidade, nos termos do edital de admissão da ESJ
            </span>
          </label>
          <fieldset className="space-y-2">
            <legend className="text-[11px] lg:text-xs font-semibold text-navy-900">Forma de pagamento da taxa *</legend>
            {FORMAS.map((f) => (
              <label key={f} className="flex items-center gap-3 text-[11px] lg:text-xs text-navy-900/80">
                <input type="radio" name="formaPagamento" value={f} checked={forma === f} onChange={() => setForma(f)} required={step === 4} className="accent-leaf shrink-0" />
                {f}
              </label>
            ))}
            {forma === "Transferência bancária" && (
              <ul className="mt-3 w-fit max-w-full border border-navy-100 bg-navy-50/40 px-3 py-2 text-[11px] lg:text-xs text-navy-900/80 space-y-0.5">
                {[...CONTA_BANCARIA, `Valor: ${TAXA}`].map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
            {forma === "M-Pesa" && (
              <div className="mt-3 space-y-2">
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    name="mpesaTelefone"
                    type="tel"
                    inputMode="numeric"
                    aria-label="Número de telemóvel M-Pesa"
                    placeholder="Número M-Pesa (84 ou 85)"
                    className="esj-field sm:max-w-xs"
                    value={telMpesa}
                    disabled={aPagar}
                    readOnly={Boolean(refMpesa)}
                    onChange={(e) => setTelMpesa(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter") return;
                      e.preventDefault();
                      if (!refMpesa) pagarMpesa();
                    }}
                  />
                  <button
                    type="button"
                    onClick={pagarMpesa}
                    disabled={aPagar || Boolean(refMpesa)}
                    className="esj-btn-hover h-11 shrink-0 whitespace-nowrap bg-sky disabled:opacity-60 text-white font-semibold text-[11px] lg:text-xs tracking-wide px-6 transition-colors"
                  >
                    {refMpesa ? "PAGO" : aPagar ? "A AGUARDAR…" : `PAGAR ${TAXA}`}
                  </button>
                </div>
                <input type="hidden" name="mpesaReferencia" value={refMpesa} />
                <p className={`text-[11px] lg:text-xs ${refMpesa ? "text-leaf font-semibold" : "text-navy-900/60"}`} role="status">
                  {refMpesa
                    ? `Pagamento confirmado · Referência ${refMpesa}`
                    : aPagar
                    ? "Confirme no seu telemóvel, escrevendo o PIN M-Pesa"
                    : "Vai receber no telemóvel o pedido de confirmação"}
                </p>
              </div>
            )}
          </fieldset>
          <Attachments ids={forma === "M-Pesa" ? [] : STEPS[4].docs} files={files} onFile={onFile} active={step === 4} />
        </div>

        {error && (
          <p className="mt-6 text-[11px] lg:text-xs text-crimson" role="alert">
            {error}
          </p>
        )}

        <div className="mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={goBack}
              className="esj-btn-hover w-full sm:w-auto border border-navy-800 text-navy-800 hover:text-white font-semibold text-[11px] lg:text-xs tracking-wide px-6 py-3.5 transition-colors"
            >
              ANTERIOR
            </button>
          )}
          {last ? (
            <button
              type="submit"
              disabled={busy}
              className="esj-btn-hover w-full sm:w-auto bg-sky disabled:opacity-60 text-white font-semibold text-[11px] lg:text-xs tracking-wide px-8 py-3.5 transition-colors"
            >
              {busy ? "A REGISTAR…" : "REGISTAR"}
            </button>
          ) : (
            <button
              type="submit"
              className="esj-btn-hover w-full sm:w-auto bg-sky text-white font-semibold text-[11px] lg:text-xs tracking-wide px-8 py-3.5 transition-colors"
            >
              SEGUINTE
            </button>
          )}
          <Link
            href="/edital"
            className="text-[11px] lg:text-xs text-navy-800 hover:text-crimson underline-offset-4 hover:underline"
          >
            Voltar ao edital
          </Link>
        </div>
      </div>
    </form>
    </div>
  );
}

function Attachments({
  ids,
  files,
  onFile,
  active,
}: {
  ids: string[];
  files: FileMap;
  onFile: (id: string, file: File | null) => void;
  active: boolean;
}) {
  const docs = DOCUMENT_FIELDS.filter((d) => ids.includes(d.id));
  if (!docs.length) return null;

  return (
    <div className="border-t border-navy-100 pt-6 min-w-0">
      <h3 className="font-serif text-lg font-bold text-navy-900 mb-1">Anexos desta página</h3>
      <p className="text-[11px] lg:text-xs text-navy-900/60 mb-4">PDF, JPG ou PNG até 5 MB</p>
      <div className="space-y-4">
        {docs.map((doc) => (
          <label key={doc.id} className="block">
            <span className="block text-[11px] lg:text-xs font-bold text-navy-900 mb-1">
              {doc.label}
              {doc.required ? " *" : " (facultativo)"}
            </span>
            <span className="block text-[11px] lg:text-xs text-navy-900/55 mb-2">{doc.hint}</span>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              required={active && doc.required}
              className="esj-field-file"
              onChange={(e) => onFile(doc.id, e.target.files?.[0] ?? null)}
            />
            {files[doc.id] && (
              <span className="mt-1 block text-[11px] lg:text-xs text-leaf">{files[doc.id]?.name}</span>
            )}
          </label>
        ))}
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  className = "",
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="block text-[11px] lg:text-xs font-bold text-navy-900 mb-1.5">
        {label}
        {required ? " *" : ""}
      </span>
      {children}
    </label>
  );
}
