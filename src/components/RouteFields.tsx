import { LEVELS, type Level } from "@/lib/types";

// "Send to" picker: the next approval level and that person's email address.
export function RouteFields({ levels }: { levels: Level[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-[14rem_1fr]">
      <div>
        <label className="label" htmlFor="level">Send to</label>
        <select className="input" id="level" name="level" defaultValue="">
          <option value="" disabled>Choose level…</option>
          {LEVELS.filter((l) => levels.includes(l.value)).map((l) => (
            <option key={l.value} value={l.value}>{l.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="email">Their email address</label>
        <input className="input" id="email" name="email" type="email" placeholder="name@example.com" />
      </div>
    </div>
  );
}
