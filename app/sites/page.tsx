import Link from "next/link";
import { requireUser } from "../../lib/auth.ts";
import { pool } from "../../lib/db.ts";
import { addSite } from "./actions.ts";

export default async function Sites({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  const { error } = await searchParams;
  const { rows } = await pool.query(
    `select s.id, s.name, count(e.id) as pageviews, count(distinct e.visitor_id) as visitors
     from site s
     left join event e on e.site_id = s.id and e.type = 'pageview' and e.ts > now() - interval '7 days'
     where s.user_id = $1 group by s.id order by s.created_at`,
    [user.id],
  );
  return (
    <>
      <h1>Your websites</h1>
      <form className="row" action={addSite}>
        <label>Website address<input name="url" placeholder="https://example.com" required /></label>
        <button className="primary">Add website</button>
      </form>
      {error && <p className="error" role="alert">Enter a web address such as https://example.com.</p>}
      <div className="grid">
        {rows.map((s) => (
          <Link key={s.id} href={`/sites/${s.id}`} className="card">
            <h2>{s.name}</h2>
            <span className="muted">{s.pageviews} pageviews, {s.visitors} visitors in 7 days</span>
          </Link>
        ))}
      </div>
    </>
  );
}
