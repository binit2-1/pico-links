"use client"

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import { Input } from "@cloudflare/kumo/components/input";
import Button from "@/components/ui/button";
import { SITE_NAME } from "@/lib/site";
import { authService } from "@/services/auth.service";

type Mode = "login" | "register";
type Status = "idle" | "loading" | "error" | "success";

const COPY = {
  login: {
    title: "Welcome back.",
    subtitle: `Log in to ${SITE_NAME}.`,
    submit: "Log in",
    altText: "Don't have an account?",
    altLabel: "Sign up",
    altHref: "/register",
  },
  register: {
    title: "Create your account.",
    subtitle: "It's free.",
    submit: "Create account",
    altText: "Already have an account?",
    altLabel: "Log in",
    altHref: "/login",
  },
};

// Kumo's Input renders its own label (Field wrapper) when given `label`.
const Field = ({ id, label, ...props }: { id: string; label: string } & React.ComponentProps<typeof Input>) => (
  <Input id={id} label={label} required size="lg" className="w-full" {...props} />
);

const AuthForm = ({ mode }: { mode: Mode }) => {
  const router = useRouter();
  const copy = COPY[mode];
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    setStatus("loading");
    setError("");

    try {
      if (mode === "register") {
        await authService.register({ username, email, password });
        router.push("/login");
      } else {
        await authService.login({ email, password });
        router.push("/");
      }
      setStatus("success");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setStatus("error");
    }
  };

  const busy = status === "loading" || status === "success";

  return (
    <form className="flex w-full flex-col" onSubmit={handleSubmit}>
      <h1 className="text-3xl font-medium tracking-[-0.03em] text-kumo-default">
        {copy.title} <span className="text-kumo-subtle">{copy.subtitle}</span>
      </h1>

      <div className="mt-10 flex flex-col gap-5">
        {mode === "register" && (
          <Field
            id="username"
            label="Username"
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        )}
        <Field
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Field
          id="password"
          label="Password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      <p role="status" className="mt-4 min-h-5 text-sm text-kumo-danger">
        {status === "error" && error}
      </p>

      <Button type="submit" disabled={busy} className="mt-2 h-11 w-full">
        <span className={busy ? "invisible" : undefined}>{copy.submit}</span>
        {busy && <LoaderCircle aria-label="Submitting" className="absolute size-4 animate-spin" />}
      </Button>

      <p className="mt-8 text-center text-sm text-kumo-subtle">
        {copy.altText}{" "}
        <Link
          href={copy.altHref}
          className="rounded-sm font-medium text-kumo-default underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {copy.altLabel}
        </Link>
      </p>
    </form>
  );
};

export default AuthForm;
