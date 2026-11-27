"use client";

import { useState, type FormEvent } from "react";
import { Mail } from "lucide-react";
import { subscribeNewsletterAction } from "@/app/(public)/newsletter/actions";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";

/**
 * Persuade Mode weekly dispatch block:
 * single input, single CTA, calm non-pressuring copy, zero tracking.
 */
export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const res = await subscribeNewsletterAction({
        email,
        website: honeypot,
      });
      setFeedback(res);
      if (res.ok) {
        setEmail("");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="newsletter-heading"
      className="rounded-[var(--radius-container)] border border-border-hairline bg-surface-subtle p-6 md:p-8"
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-6">
          <div className="inline-flex items-center gap-2 text-[length:var(--text-caption)] font-semibold text-accent-primary">
            <Mail size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>النشرة الأسبوعية</span>
          </div>
          <h2
            id="newsletter-heading"
            className="font-article text-[length:var(--text-h2)] font-bold leading-[var(--leading-h2)] text-ink-primary"
          >
            رسالة واحدة أسبوعياً صباح الجمعة.. بلا ضجيج يومي
          </h2>
          <p className="text-[length:var(--text-meta)] leading-[var(--leading-meta)] text-ink-secondary">
            خلاصة هادئة لأهم التحقيقات والحوارات الأسبوعية في «روابط»، دون إعلانات أو مشاركة لبريدك.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-3 lg:col-span-6"
          noValidate
        >
          {/* Hidden anti-spam honeypot */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="newsletter-website">الموقع الإلكتروني</label>
            <input
              id="newsletter-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <FormField
              htmlFor="newsletter-email"
              label="البريد الإلكتروني"
              error={feedback && !feedback.ok ? feedback.message : undefined}
              className="flex-1"
            >
              <Input
                id="newsletter-email"
                name="email"
                type="email"
                latinAlign
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (feedback && !feedback.ok) setFeedback(null);
                }}
                placeholder="name@example.com"
                hasError={Boolean(feedback && !feedback.ok)}
              />
            </FormField>

            <Button
              type="submit"
              variant="primary"
              size="public"
              loading={submitting}
              className="shrink-0"
            >
              اشترك في النشرة
            </Button>
          </div>

          {feedback && feedback.ok ? (
            <p
              role="status"
              className="text-[length:var(--text-meta)] font-medium text-accent-calm"
            >
              {feedback.message}
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}
