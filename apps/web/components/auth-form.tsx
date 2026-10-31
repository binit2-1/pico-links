"use client"

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";
import Button from "@/components/ui/button";
import { authService } from "@/services/auth.service";

const STATUS_COLORS = { idle: "#C8B6FF", error: "#FF6961", success: "#8BF2B3" };
const STATUS_RESET_MS = 2000;

type Mode = "login" | "register";
type Status = "idle" | "loading" | "error" | "success";

const COPY = {
  login: { title: "Welcome back", submit: "Login", altText: "No account?", altLabel: "Register", altHref: "/register" },
  register: { title: "Create account", submit: "Register", altText: "Have an account?", altLabel: "Login", altHref: "/login" },
};

const AuthForm = ({ mode }: { mode: Mode }) => {
  const router = useRouter();
  const copy = COPY[mode];
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "error") return;
    const timer = setTimeout(() => setStatus("idle"), STATUS_RESET_MS);
    return () => clearTimeout(timer);
  }, [status]);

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

  const statusColor = STATUS_COLORS[status === "loading" ? "idle" : status];
  const inputClass =
    "min-w-10 flex-1 bg-transparent text-xl text-neutral-900 outline-none placeholder:text-neutral-500 sm:text-2xl";
  const rowClass = "flex items-end gap-3 border-b-2 border-dashed border-(--status) pb-2 transition-colors duration-300";

  return (
    <form
      className="flex w-full max-w-xl flex-col gap-6"
      style={{ "--status": statusColor } as React.CSSProperties}
      onSubmit={handleSubmit}
    >
      <h1 className="font-display text-3xl tracking-wide text-neutral-900">{copy.title}</h1>

      {mode === "register" && (
        <div className={rowClass}>
          <input
            type="text"
            required
            autoComplete="username"
            placeholder="Username"
            aria-label="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className={inputClass}
          />
        </div>
      )}
      <div className={rowClass}>
        <input
          type="email"
          required
          autoComplete="email"
          placeholder="Email"
          aria-label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
      </div>
      <div className={rowClass}>
        <input
          type="password"
          required
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder="Password"
          aria-label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
        <Button type="submit" tone={statusColor} disabled={status === "loading"}>
          <span className={status === "loading" ? "invisible" : undefined}>{copy.submit}</span>
          {status === "loading" && <LoaderCircle className="absolute size-5 animate-spin" />}
        </Button>
      </div>

      <p role="status" className="min-h-5 text-sm text-red-700">
        {status === "error" && error}
      </p>
      <p className="text-sm text-neutral-600">
        {copy.altText}{" "}
        <Link href={copy.altHref} className="text-neutral-900 underline">
          {copy.altLabel}
        </Link>
      </p>
    </form>
  );
};

export default AuthForm;
