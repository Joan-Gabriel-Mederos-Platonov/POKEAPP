// Poke KBT · src/app/loading.tsx
// Pantalla de carga instantánea: al pulsar un enlace la barra y el esqueleto salen al momento mientras el servidor prepara la página.
export default function Loading() {
  return (
    <main className="container" aria-busy="true" aria-label="Cargando">
      <div className="skel skel-title" />
      <div className="skel skel-line" />
      <div className="skel skel-block" />
    </main>
  );
}
