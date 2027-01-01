"use client";

import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/lib/auth-context";
import { useLocale } from "@/lib/i18n";

/**
 * 本地服务不可达时的面板。
 *
 * 存在的理由：本地安装版没有账号体系，自动登录失败只可能是本地栈没起来。
 * 之前这种情况会落到登录表单，用户去点「发送登录链接」——本地没有邮件服务，
 * 那条路永远走不通，看起来就像「邮箱验证进不去」。这里把那句话说明白，
 * 并给出唯一有用的三样东西：哪个端口死了、日志在哪、怎么重试。
 */

const ENDPOINTS = [
  { port: 3100, label: "网页界面" as const },
  { port: 54321, label: "本地网关" as const },
  { port: 54322, label: "数据接口" as const },
];

type ProbeState = "checking" | "up" | "down";

const LOG_HINT = "%APPDATA%\\Look\\data\\logs";

export function LocalServiceDown() {
  const { t } = useLocale();
  const { retryLocalLogin } = useAuth();
  const [probes, setProbes] = useState<Record<number, ProbeState>>({});
  const [copied, setCopied] = useState(false);

  const probeAll = useCallback(() => {
    for (const { port } of ENDPOINTS) {
      setProbes((prev) => ({ ...prev, [port]: "checking" }));
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 2500);
      // no-cors：只要能连上就算活着，不关心状态码（跨域本来也读不到）
      fetch(`http://127.0.0.1:${port}/`, {
        mode: "no-cors",
        cache: "no-store",
        signal: ctl.signal,
      })
        .then(() => setProbes((prev) => ({ ...prev, [port]: "up" })))
        .catch(() => setProbes((prev) => ({ ...prev, [port]: "down" })))
        .finally(() => clearTimeout(timer));
    }
  }, []);

  useEffect(() => {
    probeAll();
  }, [probeAll]);

  const copyLogPath = async () => {
    try {
      await navigator.clipboard.writeText(LOG_HINT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-2xl">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
          <span className="text-xs font-medium uppercase tracking-widest text-foreground/45">
            {t("本地服务离线")}
          </span>
        </div>

        <h1 className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
          {t("本地服务没有启动")}
        </h1>

        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-foreground/65">
          {t(
            "Look 的数据服务（网关和数据库）没有起来，所以现在读不到任何内容。这不是登录问题——本地版没有账号体系，不需要登录，也没有邮箱验证。",
          )}
        </p>

        <div className="mt-8 divide-y divide-border/70 border-y border-border/70">
          {ENDPOINTS.map(({ port, label }) => {
            const state = probes[port] ?? "checking";
            return (
              <div
                key={port}
                className="flex items-center justify-between gap-4 py-3.5"
              >
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm text-foreground/50">
                    {port}
                  </span>
                  <span className="text-sm font-medium text-foreground/85">
                    {t(label)}
                  </span>
                </div>
                <span
                  className={`text-xs font-medium ${
                    state === "up"
                      ? "text-emerald-600"
                      : state === "down"
                        ? "text-red-600"
                        : "text-foreground/40"
                  }`}
                >
                  {state === "up"
                    ? t("正常")
                    : state === "down"
                      ? t("连不上")
                      : t("检测中")}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              probeAll();
              retryLocalLogin();
            }}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-foreground px-6 text-sm font-medium text-background transition-opacity hover:opacity-85"
          >
            {t("重新连接")}
          </button>
          <button
            type="button"
            onClick={copyLogPath}
            className="inline-flex h-11 items-center justify-center rounded-lg bg-card px-6 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground"
          >
            {copied ? t("已复制") : t("复制日志路径")}
          </button>
        </div>

        <p className="mt-2 font-mono text-xs text-foreground/40">{LOG_HINT}</p>

        <div className="mt-10">
          <p className="text-xs font-medium uppercase tracking-widest text-foreground/40">
            {t("常见原因")}
          </p>
          <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-foreground/65">
            <li>
              <span className="mr-2 font-mono text-xs text-foreground/35">1</span>
              {t("端口被占用：3100 / 54321 / 54322 任意一个被别的程序占着，整套服务都起不来。")}
            </li>
            <li>
              <span className="mr-2 font-mono text-xs text-foreground/35">2</span>
              {t("旧数据残留：之前装过 Look，删掉整个 %APPDATA%\\Look 目录再重新打开。")}
            </li>
            <li>
              <span className="mr-2 font-mono text-xs text-foreground/35">3</span>
              {t("被杀软拦截：数据库进程被安全软件挡住时，日志里会有 initdb 或 postgres 的报错。")}
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
