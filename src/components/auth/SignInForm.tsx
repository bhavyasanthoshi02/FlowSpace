"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "@/lib/auth-client";
import { signInSchema } from "@/lib/validation/auth";
import styles from "./AuthForm.module.css";

interface FieldErrors {
  email?: string;
  password?: string;
}

export function SignInForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFieldErrors({});

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" || key === "password") {
          errors[key] = issue.message;
        }
      }
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });

      if (result.error) {
        setFormError(
          result.error.message ?? "Unable to sign in. Please check your credentials.",
        );
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setFormError("Something went wrong while signing in. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className={styles.card} aria-labelledby="sign-in-heading">
      <div className={styles.header}>
        <h1 id="sign-in-heading" className={styles.title}>
          Welcome back
        </h1>
        <p className={styles.subtitle}>
          Sign in to continue to your personal workspace.
        </p>
      </div>

      {formError ? (
        <div role="alert" className={styles.formError}>
          {formError}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <div className={styles.field}>
          <label htmlFor="sign-in-email" className={styles.label}>
            Email
          </label>
          <input
            id="sign-in-email"
            type="email"
            autoComplete="email"
            className={styles.input}
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.email)}
          />
          {fieldErrors.email ? (
            <span className={styles.fieldError}>{fieldErrors.email}</span>
          ) : null}
        </div>

        <div className={styles.field}>
          <label htmlFor="sign-in-password" className={styles.label}>
            Password
          </label>
          <input
            id="sign-in-password"
            type="password"
            autoComplete="current-password"
            className={styles.input}
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isSubmitting}
            aria-invalid={Boolean(fieldErrors.password)}
          />
          {fieldErrors.password ? (
            <span className={styles.fieldError}>{fieldErrors.password}</span>
          ) : null}
        </div>

        <button
          type="submit"
          className={styles.submitButton}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Signing in..." : "Sign in"}
        </button>
      </form>

      <div className={styles.footer}>
        New to Flowspace?{" "}
        <Link href="/sign-up" className={styles.link}>
          Create an account
        </Link>
      </div>
    </section>
  );
}
