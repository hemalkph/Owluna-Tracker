import { APP_NAME } from "@owluna/shared";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-2">
      <h1 className="font-display text-4xl font-semibold text-text">{APP_NAME}</h1>
      <p className="text-muted">Loved in every phase.</p>
    </main>
  );
}
