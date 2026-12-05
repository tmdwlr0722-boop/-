import { fmtKST } from "@/lib/time";

type Msg = { id: string; authorId: string; body: string; createdAt: Date; author: { name: string; roles: string } };

export function TicketThread({ messages, myId }: { messages: Msg[]; myId: string }) {
  return (
    <div className="mt-3 space-y-2">
      {messages.map((m) => {
        const staff = m.author.roles.includes("admin") && m.authorId !== myId;
        return (
          <div key={m.id} className={`rounded-xl p-3 text-sm ${staff ? "bg-brand-50" : "bg-slate-50"}`}>
            <div className="mb-1 text-xs text-slate-500">{staff ? "킥업 운영팀" : m.author.name} · {fmtKST(m.createdAt)}</div>
            <p className="whitespace-pre-line">{m.body}</p>
          </div>
        );
      })}
    </div>
  );
}
