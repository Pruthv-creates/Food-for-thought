// Placeholder until Aayush's app shell (P1.2) replaces it with a redirect to /home.
export default function Page() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[430px] flex-col justify-center gap-4 p-6">
      <h1 className="text-4xl font-extrabold tracking-tight">Swiggy Campus</h1>
      <p className="text-lg">Scaffold ready. Pick your step in PROMPTS.md and start on your branch.</p>
      <ul className="list-disc pl-5 text-base">
        <li>Aayush: design system and student screens</li>
        <li>Shreyas: ordering and campus logistics</li>
        <li>Pruthvi: AI and Swiggy MCP</li>
        <li>Arpita: Hostel Pass engine, data and economics</li>
      </ul>
      <p className="text-sm opacity-70">
        Health check: <code>/api/health</code>
      </p>
    </main>
  );
}
