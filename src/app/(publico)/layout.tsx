export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <main className="inicio">
      <div className="inicio-card">
        <p className="eyebrow">Global AD</p>
        <h1>
          Aprova<span>.</span>
        </h1>
        {children}
      </div>
    </main>
  );
}
