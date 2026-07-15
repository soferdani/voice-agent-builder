import Chat from "@/components/Chat";
import StatePanel from "@/components/StatePanel";

export default function Home() {
  return (
    <main className="flex h-screen bg-zinc-950 text-zinc-100">
      <div className="flex w-[44%] min-w-[380px] flex-col border-r border-zinc-800">
        <Chat />
      </div>
      <div className="flex-1 overflow-y-auto">
        <StatePanel />
      </div>
    </main>
  );
}
