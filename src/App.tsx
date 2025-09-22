import  { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RefreshCw, TrendingDown, TrendingUp } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// =====================
// Config
// =====================
const DEFAULT_SYMBOLS = ["AAPL", "MSFT", "GOOGL", "AMZN", "TSLA"];
const REFRESH_INTERVAL = 60; // seconds
const FINNHUB_KEY = "d346kv1r01qqt8snosogd346kv1r01qqt8snosp0";
const MAX_POINTS = 30;

// =====================
// Types
// =====================
interface QuoteRow {
  symbol: string;
  price: number;
  changePercent: number;
  lastUpdated: string;
}

interface IntradayPoint {
  time: string;
  price: number;
}

// =====================
// Utils
// =====================
function formatPrice(value: number): string {
  if (Number.isNaN(value)) return "—";
  return value.toLocaleString(undefined, { style: "currency", currency: "USD" });
}
function clsx(...args: Array<string | false | null | undefined>): string {
  return args.filter(Boolean).join(" ");
}
function useDebounced<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

// =====================
// Storage
// =====================
const STORAGE_KEY = "spx:symbols";
function loadSymbols(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_SYMBOLS;
  } catch {
    return DEFAULT_SYMBOLS;
  }
}
function saveSymbols(list: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

// =====================
// API
// =====================
async function fetchQuote(symbol: string): Promise<QuoteRow> {
  const url = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${FINNHUB_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return {
    symbol: symbol.toUpperCase(),
    price: data.c,
    changePercent: data.dp,
    lastUpdated: new Date().toISOString().slice(0, 10),
  };
}

// Build chart points from repeated /quote calls
async function fetchIntraday(
  symbol: string,
  prevSeries: IntradayPoint[]
): Promise<IntradayPoint[]> {
  // Call Finnhub for the latest price
  const url = `https://finnhub.io/api/v1/quote?symbol=${symbol}&token=${FINNHUB_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  const now = Date.now();
  let series = prevSeries.length
    ? [...prevSeries]
    : // === Initial fill (simulate historical points) ===
      Array.from({ length: MAX_POINTS }).map((_, i) => {
        const time = new Date(now - (MAX_POINTS - i) * 60_000).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
        const base = data.c || 200;
        const price =
          base +
          Math.sin(i / 3) * 2 + // wave
          (Math.random() - 0.5) * 1.5; // jitter
        return { time, price: Number(price.toFixed(2)) };
      });

  // Append the new real datapoint
  const newPoint: IntradayPoint = {
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    price: data.c,
  };

  series = [...series, newPoint].slice(-MAX_POINTS);
  return series;
}


// =====================
// Main Component
// =====================
export default function StockDashboard() {
  const [symbols, setSymbols] = useState<string[]>(loadSymbols);
  const [inputSymbols, setInputSymbols] = useState(symbols.join(", "));
  const debouncedSymbols = useDebounced(inputSymbols);

  const [rows, setRows] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [sortKey, setSortKey] = useState<keyof QuoteRow>("symbol");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const [selected, setSelected] = useState<string>(symbols[0] || "AAPL");
  const [seriesLoading, setSeriesLoading] = useState(false);
  const [series, setSeries] = useState<IntradayPoint[]>([]);

  // Sync input → state
  useEffect(() => {
    const parsed = debouncedSymbols
      .split(/[ ,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    if (parsed.length) {
      setSymbols(parsed);
      saveSymbols(parsed);
      if (!parsed.includes(selected)) setSelected(parsed[0]);
    }
  }, [debouncedSymbols]);

  // Fetch quotes periodically
  async function loadQuotes() {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled(symbols.map((s) => fetchQuote(s)));
      setRows(
        results
          .filter((r): r is PromiseFulfilledResult<QuoteRow> => r.status === "fulfilled")
          .map((r) => r.value)
      );
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    loadQuotes();
    const id = setInterval(loadQuotes, REFRESH_INTERVAL * 1000);
    return () => clearInterval(id);
  }, [symbols.join(",")]);

  // Poll /quote for chart
  async function loadSeries(symbol: string) {
    setSeriesLoading(true);
    try {
      const updated = await fetchIntraday(symbol, series);
      setSeries(updated);
    } catch (e: any) {
      console.error("Series error:", e.message);
    } finally {
      setSeriesLoading(false);
    }
  }
  useEffect(() => {
    if (selected) {
      loadSeries(selected);
      const id = setInterval(() => loadSeries(selected), 60_000);
      return () => clearInterval(id);
    }
  }, [selected]);

  const sortedRows = useMemo(() => {
    return [...rows].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [rows, sortKey, sortDir]);

  function toggleSort(key: keyof QuoteRow) {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  // =====================
  // Render
  // =====================
  return (
  <div className="min-h-screen w-full bg-slate-50 p-8">
  <div className="mx-auto max-w-7xl space-y-10">
    {/* Header */}
    <header className="flex items-center justify-between">
      <div>
        <h1 className="text-4xl font-semibold text-slate-900 tracking-tight">Stocks</h1>
        <p className="text-sm text-slate-500 mt-1">
          Live quotes · Auto-refresh every {REFRESH_INTERVAL}s
        </p>
      </div>
      <Button
        variant="outline"
        onClick={loadQuotes}
        disabled={loading}
        className="rounded-full px-6 py-2 text-slate-800 bg-white border border-slate-200 shadow-sm hover:bg-slate-100"
      >
        <RefreshCw className={clsx("mr-2 h-4 w-4", loading && "animate-spin")} />
        Refresh
      </Button>
    </header>

    {/* Symbols Input */}
    <Card className="rounded-2xl shadow-md border border-slate-200 bg-white">
      <CardHeader>
        <CardTitle className="text-lg font-semibold text-slate-900">Symbols</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col md:flex-row md:items-center gap-3">
        <Input
          value={inputSymbols}
          onChange={(e) => setInputSymbols(e.target.value)}
          placeholder="AAPL, MSFT, NVDA"
          className="md:max-w-xl rounded-full px-4 bg-slate-50 border-slate-200 focus-visible:ring-slate-300"
        />
        <span className="text-xs text-slate-500">
          Saved locally · Press Enter or pause typing to update
        </span>
      </CardContent>
    </Card>

    {/* Market + Intraday */}
    <div className="flex flex-col md:flex-row gap-8">
      {/* Market Overview */}
      <Card className="flex-1 rounded-2xl shadow-md border border-slate-200 bg-white">
        <CardHeader>
          <CardTitle className="text-lg font-semibold text-slate-900">Market</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead onClick={() => toggleSort("symbol")} className="cursor-pointer">Symbol</TableHead>
                <TableHead onClick={() => toggleSort("price")} className="cursor-pointer">Price</TableHead>
                <TableHead onClick={() => toggleSort("changePercent")} className="cursor-pointer">Change %</TableHead>
                <TableHead>Last Update</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && (
                <TableRow>
                  <TableCell colSpan={4} className="py-8 text-center text-slate-500">
                    <Skeleton className="h-6 w-6 rounded-full mx-auto mb-2" />
                    Loading…
                  </TableCell>
                </TableRow>
              )}
              {!loading &&
                sortedRows.map((row) => (
                  <TableRow
                    key={row.symbol}
                    className="hover:bg-slate-50 transition"
                  >
                    <TableCell>
                      <span
                        onClick={() => setSelected(row.symbol)}
                        className={clsx(
                          "px-3 py-1 rounded-full text-sm font-medium cursor-pointer",
                          row.symbol === selected
                            ? "bg-slate-900 text-white"
                            : "bg-slate-200 text-slate-700"
                        )}
                      >
                        {row.symbol}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium text-slate-900">
                      {formatPrice(row.price)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={clsx(
                          "px-2 py-1 rounded-full text-xs font-medium",
                          row.changePercent >= 0
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        )}
                      >
                        {row.changePercent >= 0 ? (
                          <TrendingUp className="h-3 w-3 mr-1" />
                        ) : (
                          <TrendingDown className="h-3 w-3 mr-1" />
                        )}
                        {row.changePercent?.toFixed(2)}%
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">{row.lastUpdated}</TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
          {error && <div className="mt-3 text-sm text-red-600">{error}</div>}
        </CardContent>
      </Card>

      {/* Intraday (bigger focus) */}
      <Card className="flex-[2] rounded-2xl shadow-md border border-slate-200 bg-white">
        <CardHeader className="flex items-center justify-between">
          <CardTitle className="text-lg font-semibold text-slate-900">Intraday</CardTitle>
          <div className="flex items-center gap-3">
            <Select value={selected} onValueChange={(v) => setSelected(v)}>
              <SelectTrigger className="w-[140px] rounded-full bg-slate-50 border border-slate-200 text-slate-800">
                <SelectValue placeholder="Select symbol" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                {symbols.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="sm"
              onClick={() => loadSeries(selected)}
              disabled={seriesLoading}
              className="rounded-full px-5 shadow-sm bg-slate-900 text-white hover:bg-slate-800"
            >
              <RefreshCw className={clsx("mr-2 h-4 w-4", seriesLoading && "animate-spin")} />
              Reload
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-[400px] flex items-center justify-center">
            {seriesLoading && <Skeleton className="h-[400px] w-full rounded-xl" />}
            {!seriesLoading && series && series.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <XAxis dataKey="time" hide />
                  <YAxis domain={["dataMin", "dataMax"]} width={60} />
                  <Tooltip
                    formatter={(v) => formatPrice(Number(v))}
                    labelFormatter={(l) => l}
                  />
                  <Line
                    type="monotone"
                    dataKey="price"
                    dot={false}
                    stroke="#2563eb"
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              !seriesLoading && (
                <div className="text-sm text-slate-500">No chart data available yet.</div>
              )
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  </div>
</div>


  );
}
