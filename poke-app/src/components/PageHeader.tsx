// Poke KBT · src/components/PageHeader.tsx
// Cabecera común de todas las secciones: grupo (etiqueta), título y una línea de descripción.
// Así todas las páginas empiezan igual, con los mismos tamaños y espacios.
import Link from "next/link";

export default function PageHeader({ group, title, children, back }: { group: string; title: React.ReactNode; children?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <header className="page-head">
      <div className="page-head-top">
        <div className="label">{group}</div>
        {back && <Link href={back.href} className="page-back">← {back.label}</Link>}
      </div>
      <h1>{title}</h1>
      {children && <p className="page-lead">{children}</p>}
    </header>
  );
}
