import Link from "next/link";
import { ArrowRightIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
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
    <div className="flex flex-col gap-6">
      <h1 className="text-3xl font-semibold tracking-tight">Your websites</h1>
      <Card>
        <CardHeader>
          <CardTitle><h2>Add a website</h2></CardTitle>
        </CardHeader>
        <CardContent>
          <form action={addSite}>
            <FieldGroup>
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-end">
                <Field data-invalid={Boolean(error)} className="sm:max-w-sm">
                  <FieldLabel htmlFor="website-url">Website address</FieldLabel>
                  <Input id="website-url" name="url" placeholder="https://example.com" required
                    aria-invalid={Boolean(error)} aria-describedby={error ? "website-error" : undefined} />
                </Field>
                <Button type="submit">Add website</Button>
              </div>
              {error && (
                <Alert variant="destructive" role="alert" id="website-error">
                  <AlertDescription>Enter a web address such as https://example.com.</AlertDescription>
                </Alert>
              )}
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
      {rows.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((site) => (
            <Card key={site.id} className="min-w-0">
              <CardHeader>
                <CardTitle><h2 className="wrap-anywhere">{site.name}</h2></CardTitle>
                <CardDescription>{site.pageviews} pageviews, {site.visitors} visitors in 7 days</CardDescription>
              </CardHeader>
              <CardFooter className="mt-auto">
                <Link href={`/sites/${site.id}`} className={buttonVariants({ variant: "outline" })}
                  aria-label={`View dashboard for ${site.name}`}>
                  View dashboard <ArrowRightIcon data-icon="inline-end" />
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent>
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No websites yet</EmptyTitle>
                <EmptyDescription>Add a website to start tracking traffic.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
