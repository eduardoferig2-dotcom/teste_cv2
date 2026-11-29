"use client";

import { memo, useRef, type RefObject } from "react";
import type { EditorKind } from "@/lib/adminDraft";
import { FORMS, type FieldDef } from "@/lib/formModel";
import { Select } from "../controls";
import ImageField from "../ImageField";
import type { Editor } from "../useEditor";
import { SingleField, Switch } from "./fields";
import I18nField from "./I18nField";

// Desenha o formulário de um tipo a partir do modelo (lib/formModel): seções, campos, PT|EN, chaves.
// `header`: só os campos do cabeçalho (ex.: "Visível no site"); sem ele, as seções.
export default function FormFields({ kind, editor, header = false }: { kind: EditorKind; editor: Editor; header?: boolean }) {
  const sections = FORMS[kind];
  // Os campos só desenham de novo quando o valor ou o erro deles muda; as funções (set, validar...) são sempre
  // chamadas pela versão mais recente do editor, por este ref.
  const live = useRef(editor);
  live.current = editor;
  if (header) {
    const fields = sections.flatMap((s) => s.fields).filter((f) => f.header);
    return <>{fields.map((f) => <Field key={f.name} def={f} editor={editor} live={live} />)}</>;
  }
  return (
    <>
      {sections.map((s) => (
        <section key={s.title} className="flex flex-col gap-4 border-t border-[var(--border)] pt-4 first:border-t-0 first:pt-0">
          <div>
            <h3 className="font-semibold">{s.title}</h3>
            {s.description && <p className="text-xs text-[var(--muted)]">{s.description}</p>}
          </div>
          {s.fields.filter((f) => !f.header).map((f) => <Field key={f.name} def={f} editor={editor} live={live} />)}
        </section>
      ))}
    </>
  );
}

// Tudo o que o desenho de um campo lê do editor. Igual antes e depois de uma tecla em outro campo = não redesenha.
function snapshot(def: FieldDef, e: Editor) {
  const image = def.type === "image";
  return [
    e.draft[def.name], e.draft[`${def.name}En`], e.errors[def.name], e.errors[`${def.name}En`],
    image ? e.imageUrl(def.name) : null, image ? e.uploading || e.status === "saving" : null,
  ];
}
const Field = memo(FieldView, (a, b) => {
  const next = snapshot(b.def, b.editor);
  return a.def === b.def && snapshot(a.def, a.editor).every((v, i) => Object.is(v, next[i]));
});

function FieldView({ def, editor, live }: { def: FieldDef; editor: Editor; live: RefObject<Editor> }) {
  const { draft, errors, setLocale } = editor;
  const set: Editor["set"] = (n, v) => live.current.set(n, v);
  const validateField = (n: string) => live.current.validateField(n);
  const str = (k: string) => String(draft[k] ?? "");
  const en = `${def.name}En`;

  switch (def.type) {
    case "switch":
      return <Switch label={def.label} checked={draft[def.name] === true} onChange={(b) => set(def.name, b)} />;
    case "select":
      return (
        <Select
          label={def.label}
          name={def.name}
          value={str(def.name) || (def.numeric ? "3" : "")}
          onChange={(v) => set(def.name, v)}
          options={def.options ?? []}
          error={errors[def.name]}
          hint={def.hint}
        />
      );
    case "image":
      return (
        <ImageField
          label={def.label}
          hint={def.hint}
          url={editor.imageUrl(def.name)}
          busy={editor.uploading || editor.status === "saving"}
          onPick={(f) => live.current.pickImage(def.name, f)}
          onRemove={() => live.current.removeImage(def.name)}
          error={errors[def.name]}
        />
      );
  }

  if (def.i18n) {
    const list = def.type === "tags" || def.type === "lines";
    const value = (k: string) => (list ? ((draft[k] as string[]) ?? []) : str(k));
    return (
      <I18nField
        def={def}
        pt={value(def.name)}
        en={value(en)}
        errors={{ pt: errors[def.name], en: errors[en] }}
        onChange={(locale, v) => set(locale === "en" ? en : def.name, v)}
        onFocus={setLocale} // a prévia acompanha o idioma do campo em foco
        onBlur={(locale) => validateField(locale === "en" ? en : def.name)}
        onPending={() => live.current.touch()}
      />
    );
  }
  return <SingleField def={def} value={str(def.name)} error={errors[def.name]} onChange={(v) => set(def.name, v)} onBlur={() => validateField(def.name)} />;
}
