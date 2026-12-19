"use client";

import { useState } from "react";
import type { WorkloadInput } from "@/lib/schemas";

type LeadCaptureFormProps = {
  ctaType: "meterline-consultation" | "price-drop";
  workloadInput: WorkloadInput;
};

export function LeadCaptureForm({
  ctaType,
  workloadInput,
}: LeadCaptureFormProps) {
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState("");
  const [consent, setConsent] = useState(false);
  const [reportConsent, setReportConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<"idle" | "success" | "warning" | "error">("idle");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setOutcome("idle");
    setMessage(null);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          company: company || undefined,
          role: role || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
          consent,
          reportConsent,
          ctaType,
          workloadInput,
        }),
      });
      const payload: unknown = await response.json();
      const serverMessage =
        typeof payload === "object" &&
        payload !== null &&
        "message" in payload &&
        typeof payload.message === "string"
          ? payload.message
          : typeof payload === "object" &&
              payload !== null &&
              "error" in payload &&
              typeof payload.error === "string"
            ? payload.error
            : "The request could not be submitted.";
      if (!response.ok) {
        setOutcome("error");
        setMessage(serverMessage);
        return;
      }
      const emailDelivered =
        typeof payload === "object" && payload !== null && "emailDelivered" in payload
          ? payload.emailDelivered === true
          : false;
      setOutcome(response.status === 202 || !emailDelivered ? "warning" : "success");
      setMessage(serverMessage);
    } catch {
      setOutcome("error");
      setMessage("The request could not be submitted. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-5 grid gap-4 rounded-md border border-white/15 bg-black/20 p-4 sm:p-5"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block" htmlFor="lead-email">
          <span className="rs-label !text-[#f4f2ea]/75">Work email</span>
          <input
            id="lead-email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="form-control"
            placeholder="you@company.com"
          />
        </label>
        <label className="block" htmlFor="lead-company">
          <span className="rs-label !text-[#f4f2ea]/75">
            Company <span className="font-normal opacity-75">(optional)</span>
          </span>
          <input
            id="lead-company"
            type="text"
            maxLength={120}
            autoComplete="organization"
            value={company}
            onChange={(event) => setCompany(event.target.value)}
            className="form-control"
          />
        </label>
        <label className="block" htmlFor="lead-role">
          <span className="rs-label !text-[#f4f2ea]/75">
            Role <span className="font-normal opacity-75">(optional)</span>
          </span>
          <input
            id="lead-role"
            type="text"
            maxLength={120}
            value={role}
            onChange={(event) => setRole(event.target.value)}
            className="form-control"
          />
        </label>
        <label className="block" htmlFor="lead-spend">
          <span className="rs-label !text-[#f4f2ea]/75">
            Monthly AI spend <span className="font-normal opacity-75">(optional)</span>
          </span>
          <select
            id="lead-spend"
            value={monthlySpendBand}
            onChange={(event) => setMonthlySpendBand(event.target.value)}
            className="form-control"
          >
            <option value="">Prefer not to say</option>
            <option value="under-1k">Under $1,000</option>
            <option value="1k-10k">$1,000–$10,000</option>
            <option value="10k-100k">$10,000–$100,000</option>
            <option value="100k-plus">$100,000+</option>
          </select>
        </label>
      </div>
      <label
        className="flex items-start gap-3 text-sm leading-6 text-[#f4f2ea]/90"
        htmlFor="lead-consent"
      >
        <input
          id="lead-consent"
          type="checkbox"
          required
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1 h-4 w-4 accent-[#ef5a3c]"
        />
        <span>
          I agree to TokenWise storing these details for this request and contacting me about it.
        </span>
      </label>
      <label
        className="flex items-start gap-3 text-sm leading-6 text-[#f4f2ea]/90"
        htmlFor="lead-report-consent"
      >
        <input
          id="lead-report-consent"
          type="checkbox"
          required
          checked={reportConsent}
          onChange={(event) => setReportConsent(event.target.checked)}
          className="mt-1 h-4 w-4 accent-[#ef5a3c]"
        />
        <span>
          I consent to creating a read-only 30-day public report link and including that link in the
          email.
        </span>
      </label>
      <div>
        <button
          type="submit"
          disabled={busy || !consent || !reportConsent}
          className="primary-button"
        >
          {busy
            ? "Submitting…"
            : ctaType === "meterline-consultation"
              ? "Request consultation follow-up"
              : "Create price-drop notification"}
        </button>
      </div>
      {message && (
        <p
          className={`text-sm leading-6 ${
            outcome === "success"
              ? "text-[#3ec0bb]"
              : outcome === "warning"
                ? "text-[#fbbf24]"
                : "text-[#fca5a5]"
          }`}
          role={outcome === "error" ? "alert" : "status"}
          aria-live="polite"
        >
          {message}
        </p>
      )}
    </form>
  );
}
