"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Search,
  X,
  MoreHorizontal,
  Inbox,
} from "lucide-react";
import { money } from "./helpers";

export const palette = [
  "var(--primary)",
  "var(--chart-secondary)",
  "var(--chart-tertiary)",
  "var(--chart-quaternary)",
  "var(--chart-quinary)",
  "var(--primary-dark)",
];
export function Button({
  children,
  onClick,
  primary = false,
  className = "",
  ...props
}: {
  children: ReactNode;
  onClick?: () => void;
  primary?: boolean;
  className?: string;
  [key: string]: any;
}) {
  return (
    <button
      className={`button ${primary ? "primary" : ""} ${className}`}
      onClick={onClick}
      {...props}
    >
      {children}
    </button>
  );
}
export function Badge({ children }: { children: ReactNode }) {
  const text = String(children);
  return (
    <span
      className={`badge ${
        ["Delivered", "In Stock", "Approved", "Active"].includes(text)
          ? "success"
          : ["Pending", "Reserved", "Under review", "Incoming"].includes(text)
            ? "warning"
            : ["Cancelled", "Declined"].includes(text)
              ? "danger"
              : "indigo"
      }`}
    >
      <span className="status-dot" />
      {children}
    </span>
  );
}
export function Card({
  title,
  subtitle,
  children,
  className = "",
  action,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  return (
    <section className={`card ${className}`}>
      <div className="card-heading">
        <div>
          {title && <h2>{title}</h2>}
          {subtitle && <p>{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function KPI({
  label,
  value,
  change,
  data,
  icon,
}: {
  label: string;
  value: string;
  change: number;
  data: number[];
  icon: ReactNode;
}) {
  return (
    <div className="card kpi">
      <div className="kpi-label">
        {label}
        <span>{icon}</span>
      </div>
      <strong>{value}</strong>
      <div className="kpi-bottom">
        <div>
          <span
            className={
              !Number.isFinite(change)
                ? "muted"
                : change >= 0
                  ? "positive"
                  : "negative"
            }
          >
            {Number.isFinite(change) &&
              (change >= 0 ? (
                <ArrowUpRight size={13} />
              ) : (
                <ArrowDown size={13} />
              ))}
            {Number.isFinite(change) ? `${Math.abs(change).toFixed(1)}%` : "—"}
          </span>
          <small>
            {Number.isFinite(change)
              ? "vs. previous period"
              : "No prior period data"}
          </small>
        </div>
        <div className="sparkline">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.map((value) => ({ value }))}>
              <Area
                dataKey="value"
                animationDuration={200}
                stroke="var(--primary)"
                fill="var(--indigo-soft)"
                strokeWidth={1.6}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
function ChartTooltip({ active, payload, label, total, currency }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      <strong>{label || payload[0]?.name}</strong>
      {payload.map((p: any) => (
        <div key={p.dataKey}>
          {p.name}:{" "}
          <b>
            {currency
              ? money(Number(p.value), true)
              : Number(p.value).toLocaleString()}
          </b>
          {total > 0 && (
            <small>
              {((Number(p.value) / total) * 100).toFixed(1)}% of total
            </small>
          )}
        </div>
      ))}
    </div>
  );
}
export function Chart({
  data,
  kind = "bar",
  dataKey = "value",
  currency = false,
  onSelect,
  horizontal = false,
  height = 220,
  color = "var(--primary)",
}: {
  data: any[];
  kind?: "area" | "bar" | "line" | "donut";
  dataKey?: string;
  currency?: boolean;
  onSelect?: (name: string) => void;
  horizontal?: boolean;
  height?: number;
  color?: string;
}) {
  const gradientId = useId();
  const [hidden, setHidden] = useState<string[]>([]);
  const [show, setShow] = useState(true);
  const visible = data.filter((d) => !hidden.includes(d.name));
  const total = visible.reduce((s, d) => s + (d[dataKey] || 0), 0);
  const tick = { fill: "var(--muted)", fontSize: 11 };
  const tooltip = (
    <Tooltip
      cursor={{ fill: "var(--indigo-soft)" }}
      content={<ChartTooltip total={total} currency={currency} />}
    />
  );
  if (!data.length || !data.some((d) => d[dataKey] > 0))
    return (
      <div className="chart-empty" style={{ height }}>
        <Inbox size={26} />
        <p>No data for this period</p>
        <small>Try a wider date range.</small>
      </div>
    );
  if (kind === "donut")
    return (
      <div className="donut-layout">
        <div className="donut-chart" style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={visible}
                animationDuration={200}
                dataKey={dataKey}
                nameKey="name"
                innerRadius="70%"
                outerRadius="94%"
                paddingAngle={3}
                stroke="none"
                onClick={(d) => onSelect?.(String(d.name))}
              >
                {visible.map((d, i) => (
                  <Cell
                    key={d.name}
                    fill={palette[data.indexOf(d) % palette.length]}
                    cursor="pointer"
                  />
                ))}
              </Pie>
              {tooltip}
            </PieChart>
          </ResponsiveContainer>
          <div className="donut-center">
            <strong>{total.toLocaleString()}</strong>
            <small>
              Total{" "}
              {data.some((d) => ["New", "Returning", "VIP"].includes(d.name))
                ? "customers"
                : "sales"}
            </small>
          </div>
        </div>
        <div className="donut-legend">
          {data.map((d, i) => (
            <button
              key={d.name}
              className={hidden.includes(d.name) ? "muted" : ""}
              onClick={() =>
                setHidden((h) =>
                  h.includes(d.name)
                    ? h.filter((v) => v !== d.name)
                    : [...h, d.name],
                )
              }
            >
              <i style={{ background: palette[i % palette.length] }} />
              <span>{d.name}</span>
              <b>
                {Math.round(
                  (d[dataKey] / data.reduce((s, v) => s + v[dataKey], 0)) * 100,
                )}
                %
              </b>
            </button>
          ))}
        </div>
      </div>
    );
  const axes = (
    <>
      <CartesianGrid
        strokeDasharray="3 4"
        vertical={false}
        stroke="var(--border)"
      />
      {horizontal ? (
        <>
          <XAxis type="number" hide />
          <YAxis
            dataKey="name"
            type="category"
            width={123}
            tick={tick}
            axisLine={false}
            tickLine={false}
          />
        </>
      ) : (
        <>
          <XAxis
            dataKey="name"
            tick={tick}
            axisLine={false}
            tickLine={false}
            dy={8}
          />
          <YAxis
            tick={tick}
            axisLine={false}
            tickLine={false}
            width={currency ? 54 : 34}
            tickFormatter={(v) => (currency ? `₱${v / 1e6}M` : v)}
          />
        </>
      )}
      {tooltip}
    </>
  );
  return (
    <>
      <div style={{ height }} className="chart">
        <ResponsiveContainer width="100%" height="100%">
          {kind === "area" ? (
            <AreaChart
              data={data}
              margin={{ top: 12, right: 12, left: 0, bottom: 12 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.2} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              {axes}
              {show && (
                <Area
                  name="Revenue"
                  animationDuration={200}
                  type="monotone"
                  dataKey={dataKey}
                  fill={`url(#${gradientId})`}
                  stroke={color}
                  strokeWidth={2.5}
                />
              )}
            </AreaChart>
          ) : kind === "line" ? (
            <LineChart
              data={data}
              margin={{ top: 10, right: 15, left: 0, bottom: 12 }}
            >
              {axes}
              {show && (
                <Line
                  type="monotone"
                  animationDuration={200}
                  dataKey={dataKey}
                  stroke={color}
                  strokeWidth={2.5}
                  dot={false}
                />
              )}
            </LineChart>
          ) : (
            <BarChart
              data={data}
              layout={horizontal ? "vertical" : "horizontal"}
              margin={{ top: 8, right: 12, left: 0, bottom: 10 }}
              barSize={horizontal ? 13 : 28}
            >
              {axes}
              <Bar
                dataKey={dataKey}
                animationDuration={200}
                name="Sales"
                fill={color}
                radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]}
                onClick={(d) => onSelect?.(String(d.name))}
              >
                {data.map((d, i) => (
                  <Cell
                    key={d.name}
                    fill={horizontal ? palette[i % palette.length] : color}
                    cursor={onSelect ? "pointer" : "default"}
                  />
                ))}
              </Bar>
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
      {kind !== "bar" && (
        <button
          className={`series-legend ${!show ? "muted" : ""}`}
          onClick={() => setShow(!show)}
        >
          <i style={{ background: color }} />
          {currency
            ? "Revenue"
            : dataKey === "service"
              ? "Services booked"
              : dataKey === "units"
                ? "Units sold"
                : "Performance"}
        </button>
      )}
    </>
  );
}
export type Column = {
  key: string;
  title: string;
  render?: (row: any) => ReactNode;
};
export function DataTable({
  rows,
  columns,
  onRow,
  searchPlaceholder = "Search records...",
  extra,
  initialSize = 10,
}: {
  rows: any[];
  columns: Column[];
  onRow?: (row: any) => void;
  searchPlaceholder?: string;
  extra?: ReactNode;
  initialSize?: number;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(initialSize);
  const [sort, setSort] = useState({ key: "", ascending: true });
  const filtered = rows
    .filter((r) =>
      Object.values(r).some((v) =>
        String(v).toLowerCase().includes(search.toLowerCase()),
      ),
    )
    .sort((a, b) =>
      sort.key
        ? (typeof a[sort.key] === "number"
            ? a[sort.key] - b[sort.key]
            : String(a[sort.key]).localeCompare(String(b[sort.key]))) *
          (sort.ascending ? 1 : -1)
        : 0,
    );
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(page, pages - 1);
  return (
    <div className="data-table">
      <div className="table-toolbar">
        <label className="search-input">
          <Search size={16} />
          <input
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <div className="table-filters">{extra}</div>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key}>
                  <button
                    onClick={() =>
                      setSort({
                        key: c.key,
                        ascending: sort.key === c.key ? !sort.ascending : true,
                      })
                    }
                  >
                    {c.title}
                    {sort.key === c.key ? (
                      sort.ascending ? (
                        <ArrowUp size={12} />
                      ) : (
                        <ArrowDown size={12} />
                      )
                    ) : (
                      <ChevronsUpDown size={12} />
                    )}
                  </button>
                </th>
              ))}
              {onRow && <th />}
            </tr>
          </thead>
          <tbody>
            {filtered
              .slice(current * size, (current + 1) * size)
              .map((r, i) => (
                <tr
                  key={r.id ?? i}
                  className={onRow ? "clickable-row" : ""}
                  onClick={() => onRow?.(r)}
                >
                  {columns.map((c) => (
                    <td key={c.key}>{c.render ? c.render(r) : r[c.key]}</td>
                  ))}
                  {onRow && (
                    <td>
                      <button
                        aria-label={`View ${r.id}`}
                        className="icon-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRow(r);
                        }}
                      >
                        <MoreHorizontal size={17} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
          </tbody>
        </table>
        {!filtered.length && (
          <div className="empty-state">
            <Inbox />
            <h3>No matching records</h3>
            <p>Try adjusting your search or filters.</p>
            <Button onClick={() => setSearch("")}>Clear search</Button>
          </div>
        )}
      </div>
      <div className="pagination">
        <span>
          Showing {filtered.length ? current * size + 1 : 0}–
          {Math.min((current + 1) * size, filtered.length)} of{" "}
          {filtered.length.toLocaleString()} records
        </span>
        <div>
          <select
            aria-label="Rows per page"
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(0);
            }}
          >
            {[10, 25, 50, 100].map((n) => (
              <option key={n} value={n}>
                {n} / page
              </option>
            ))}
          </select>
          <button
            className="icon-button"
            aria-label="Previous page"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={16} />
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button
            className="icon-button"
            aria-label="Next page"
            disabled={current >= pages - 1}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}
export function Overlay({
  children,
  title,
  onClose,
  drawer = false,
}: {
  children: ReactNode;
  title: string;
  onClose: () => void;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.focus();
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab") {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button,input,select,textarea,[tabindex="0"]',
        );
        if (!elements?.length) return;
        const first = elements[0],
          last = elements[elements.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      previous?.focus();
    };
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={drawer ? "drawer" : "modal"}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-button" aria-label="Close" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
