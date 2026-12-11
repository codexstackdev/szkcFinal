"use client";

import "./vehicle.css";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  CarFront,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  CreditCard,
  Download,
  FileChartColumn,
  FileText,
  Gauge,
  Inbox,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Moon,
  MoreHorizontal,
  Package,
  PanelLeftClose,
  Palette,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrendingUp,
  Users,
  Wrench,
  X,
  Clock,
  Truck,
  CircleAlert,
  CheckCircle2,
  MapPin,
  Building2,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Chart,
  DataTable,
  KPI,
  Overlay,
  type Column,
} from "./ui";
import {
  group,
  mapActivity,
  money,
  monthly,
  rangeStart,
  sales,
  STATUS_DB,
  sum,
  TODAY,
  type Customer,
  type Order,
  journeySteps,
} from "./helpers";
import { useVehicleData } from "./use-vehicle-data";

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Inventory", icon: CarFront },
  { name: "Orders", icon: ClipboardList },
  { name: "Customers", icon: Users },
  { name: "Staff", icon: Users },
  { name: "Reports", icon: FileChartColumn },
  { name: "Activity Log", icon: Activity },
  { name: "Settings", icon: Settings },
];
const descriptions: Record<string, string> = {
  Overview: "Here's how your store is performing.",
  Inventory: "Every vehicle, every detail. Keep your stock moving.",
  Orders: "Manage your sales from first handshake to final delivery.",
  Customers: "The people behind every journey.",
  Staff: "A great store starts with a great team.",
  Reports: "Turn your store’s performance into actionable insights.",
  "Activity Log": "A complete trail of what’s happening in your store.",
  Settings: "Make your workspace work for you.",
  "Design System": "The foundations of the Vehicle Store Manager Console.",
};
function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All {label}</option>
      {options.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  );
}
interface AvatarProps {
  name: string;
  size?: string;
}
function Avatar({ name, size = "" }: AvatarProps) {
  return (
    <span className={`avatar ${size}`}>
      {name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")}
    </span>
  );
}
interface FieldProps {
  label: string;
  children: ReactNode;
}
function Field({ label, children }: FieldProps) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
function Dashboard() {
  const data = useVehicleData();
  const { orders, stock: inventory, me, settings } = data;
  const loading = data.status === "loading";
  const [screen, setScreen] = useState("Overview");
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [dark, setDark] = useState(false);
  const [range, setRange] = useState("12M");
  const [customStart, setCustomStart] = useState(
    new Date(TODAY.getFullYear(), 0, 1).toISOString().slice(0, 10),
  );
  const [customEnd, setCustomEnd] = useState(TODAY.toISOString().slice(0, 10));
  const [category, setCategory] = useState("");
  const [payment, setPayment] = useState("");
  const [region, setRegion] = useState("");
  const [orderStatus, setOrderStatus] = useState("");
  const [stockStatus, setStockStatus] = useState("");
  const [price, setPrice] = useState("");
  const [drawer, setDrawer] = useState<Order | null>(null);
  const [modal, setModal] = useState("");
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);
  const [notifications, setNotifications] = useState(false);
  const [read, setRead] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [staffFilter, setStaffFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");

  const fullName = me?.fullName || me?.email || "Vehicle Admin";
  const firstName = me?.fullName ? me.fullName.split(" ")[0] : fullName;
  const roleLabel = me?.dept === "super" ? "Super Admin" : "Vehicle Admin";
  const storeName = String(settings.store_name ?? "Vehicle Store");

  const staff = data.staff;
  const models = useMemo(
    () => [...new Set(inventory.map((v) => v.model))].map((name) => ({ name })),
    [inventory],
  );
  const categories = useMemo(
    () =>
      [
        ...new Set([
          ...orders.map((o) => o.category),
          ...inventory.map((v) => v.category),
        ]),
      ]
        .filter(Boolean)
        .sort(),
    [orders, inventory],
  );
  const cities = useMemo(
    () =>
      [...new Set(orders.map((o) => o.city))]
        .filter((c) => c && c !== "—")
        .sort(),
    [orders],
  );
  const customers: Customer[] = useMemo(() => {
    const stats = new Map<string, any>(
      data.customerStats.map((c) => [String(c.id), c]),
    );
    const seen = new Map<string, Customer>();
    orders.forEach((o) => {
      if (seen.has(o.customerId)) return;
      const s = stats.get(o.customerId);
      seen.set(o.customerId, {
        id: o.customerId,
        name: o.customer,
        contact: [s?.email, s?.phone].filter(Boolean).join(" · ") || "—",
        city: s?.city ?? o.city,
        segment: s?.segment ?? "New",
      });
    });
    return [...seen.values()];
  }, [orders, data.customerStats]);
  const activityAll = useMemo(
    () => mapActivity(data.activityRaw, orders),
    [data.activityRaw, orders],
  );

  useEffect(() => {
    document.title = "Vehicle Store Manager Console · SZKC Industry";
    try {
      setDark(localStorage.getItem("vd-dark") === "1");
    } catch {}
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        document
          .querySelector<HTMLInputElement>(
            '[aria-label="Search Vehicle Store"]',
          )
          ?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (data.errors.length)
      setToast(`Some data could not be loaded: ${data.errors.join(", ")}`);
  }, [data.errors]);
  const chooseTheme = (next: boolean) => {
    setDark(next);
    try {
      localStorage.setItem("vd-dark", next ? "1" : "0");
    } catch {}
  };
  const logout = async () => {
    try {
      await fetch("/api/v1/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/";
    }
  };
  const changeStatus = async (order: Order, next: string) => {
    if (next === order.status) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/vehicle/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: order.id, status: STATUS_DB[next] }),
      });
      const json = await res.json().catch(() => null);
      if (json?.success) {
        setDrawer({ ...order, status: next });
        setToast(`${order.id} updated to ${next}`);
        await data.reload();
      } else {
        setToast("Could not update this order. There may not be enough stock.");
      }
    } catch {
      setToast("Could not update this order.");
    }
    setSaving(false);
  };
  const saveNotification = async (key: string, value: boolean) => {
    const current = (settings.notifications ?? {}) as Record<string, boolean>;
    const next = { ...current, [key]: value };
    data.setSettings({ ...settings, notifications: next });
    try {
      const res = await fetch("/api/v1/vehicle/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "notifications", value: next }),
      });
      const json = await res.json().catch(() => null);
      if (!json?.success) throw new Error("save failed");
      setToast("Your settings have been saved.");
    } catch {
      data.setSettings({ ...settings, notifications: current });
      setToast("Could not save this setting.");
    }
  };
  const navigate = (name: string) => {
    setScreen(name);
    setMobileMenu(false);
    setSearch("");
    setOrderStatus("");
    setStockStatus("");
    setPrice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const start =
    range === "All" && orders.length
      ? new Date(
          orders.reduce(
            (min, o) => (o.date && o.date < min ? o.date : min),
            "9999-12-31",
          ) + "T00:00:00",
        )
      : rangeStart(range === "All" ? "12M" : range, customStart);
  const end = range === "Custom" ? new Date(customEnd + "T23:59:59") : TODAY;
  const inRange = (date: string) =>
    new Date(date + "T12:00:00") >= start &&
    new Date(date + "T12:00:00") <= end;
  const scoped = useMemo(
    () =>
      orders.filter(
        (o) =>
          inRange(o.date) &&
          (!category || o.category === category) &&
          (!payment || o.payment === payment) &&
          (!region || o.city === region),
      ),
    [orders, range, customStart, customEnd, category, payment, region],
  );
  const closed = sales(scoped);
  const revenue = sum(closed);
  const approved = scoped.filter((o) => o.status === "Approved");
  const approvedValue = sum(approved);
  const finance = closed.filter((o) => o.payment === "Financed");
  const financeRate = closed.length
    ? (finance.length / closed.length) * 100
    : 0;
  const drives = scoped.reduce((s, o) => s + o.testDrives, 0);
  const services = scoped.reduce((s, o) => s + o.service, 0);
  const months = monthly(scoped);
  const weekCount = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime() + 1) / 604800000),
  );
  const periodDays = Math.max(
    1,
    Math.ceil((end.getTime() - start.getTime() + 1) / 86400000),
  );
  const previousStart = new Date(start);
  previousStart.setDate(previousStart.getDate() - periodDays);
  const previous = orders.filter(
    (o) =>
      new Date(o.date + "T12:00:00") >= previousStart &&
      new Date(o.date + "T12:00:00") < start &&
      (!category || o.category === category) &&
      (!payment || o.payment === payment) &&
      (!region || o.city === region),
  );
  const priorSales = sales(previous);
  const change = (a: number, b: number) =>
    b ? ((a - b) / b) * 100 : Number.NaN;
  const stockRows = inventory.filter(
    (v) =>
      (!v.date || inRange(v.date)) &&
      (!category || v.category === category) &&
      (!stockStatus || v.status === stockStatus) &&
      (!price || (price === "below" ? v.price < 1000000 : v.price >= 1000000)),
  );
  const availableByModel = Object.fromEntries(
    models.map((m) => [
      m.name,
      inventory.filter((v) => v.model === m.name && v.status === "In Stock")
        .length,
    ]),
  );
  const stockAlert =
    stockRows.find(
      (v) => v.status === "In Stock" && availableByModel[v.model] <= 2,
    ) || stockRows.find((v) => v.status === "In Stock" && v.days > 90);
  const orderRows = scoped.filter(
    (o) =>
      (!orderStatus || o.status === orderStatus) &&
      (!price ||
        (price === "below" ? o.amount < 1000000 : o.amount >= 1000000)),
  );
  const customerRows = customers
    .map((c) => {
      const purchased = closed.filter((o) => o.customerId === c.id);
      const visits = scoped.filter((o) => o.customerId === c.id);
      return {
        ...c,
        purchased: purchased.length,
        ltv: sum(purchased),
        lastVisit: visits[0]?.date || "—",
        financing: visits.filter((o) => o.payment === "Financed").length,
      };
    })
    .filter((c) => scoped.some((o) => o.customerId === c.id));
  const activity = activityAll.filter((a) => !a.date || inRange(a.date));
  const activityStaff = [...new Set(activityAll.map((a) => a.staff))].sort();

  const exportCSV = (rows: any[], filename: string) => {
    if (!rows.length) {
      setToast("No records to export. Try a wider date range.");
      return;
    }
    const keys = Object.keys(rows[0]);
    const csv = [
      keys.join(","),
      ...rows.map((r) =>
        keys
          .map((k) => `"${String(r[k] ?? "").replace(/"/g, '""')}"`)
          .join(","),
      ),
    ].join("\n");
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = filename + ".csv";
    a.click();
    URL.revokeObjectURL(url);
    setToast(`${filename} downloaded · ${rows.length} records`);
  };
  const crossFilter = (
    type: "category" | "payment" | "region",
    name: string,
  ) => {
    const setters = {
      category: setCategory,
      payment: setPayment,
      region: setRegion,
    };
    const values = { category, payment, region };
    setters[type](values[type] === name ? "" : name);
  };
  const orderColumns: Column[] = [
    {
      key: "id",
      title: "Order ID",
      render: (o) => <span className="order-id">{o.id}</span>,
    },
    {
      key: "customer",
      title: "Customer",
      render: (o) => (
        <span className="customer-cell">
          <Avatar name={o.customer} />
          {o.customer}
          {o.channel === "Online" && <span className="online-tag">Online</span>}
        </span>
      ),
    },
    { key: "model", title: "Vehicle" },
    {
      key: "date",
      title: "Date",
      render: (o) =>
        new Date(o.date).toLocaleDateString("en", {
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
    },
    {
      key: "amount",
      title: "Amount",
      render: (o) => <span className="amount">{money(o.amount)}</span>,
    },
    {
      key: "payment",
      title: "Payment",
      render: (o) => (
        <span className="payment-cell">
          {o.payment === "Financed" ? (
            <CreditCard size={13} />
          ) : (
            <Building2 size={13} />
          )}
          {o.payment}
        </span>
      ),
    },
    {
      key: "status",
      title: "Status",
      render: (o) => <Badge>{o.status}</Badge>,
    },
  ];
  const formatDate = (date: Date) =>
    date.toLocaleDateString("en", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  const filters = (
    <>
      {category && (
        <button onClick={() => setCategory("")}>
          {category}
          <X size={12} />
        </button>
      )}
      {payment && (
        <button onClick={() => setPayment("")}>
          {payment}
          <X size={12} />
        </button>
      )}
      {region && (
        <button onClick={() => setRegion("")}>
          {region}
          <X size={12} />
        </button>
      )}
      {(category || payment || region) && (
        <button
          className="clear-filters"
          onClick={() => {
            setCategory("");
            setPayment("");
            setRegion("");
          }}
        >
          Clear all
        </button>
      )}
    </>
  );
  const titleAction =
    screen === "Settings" || screen === "Design System" ? null : screen ===
      "Activity Log" ? (
      <Button
        onClick={() =>
          exportCSV(
            activity.map(({ order, key, ...rest }) => rest),
            "Vehicle Store Activity",
          )
        }
      >
        <Download size={16} />
        Export log
      </Button>
    ) : (
      <Button
        onClick={() =>
          exportCSV(
            screen === "Inventory"
              ? stockRows
              : screen === "Customers"
                ? customerRows
                : screen === "Staff"
                  ? staff
                  : orderRows,
            `Vehicle Store ${screen}`,
          )
        }
      >
        <ArrowDownToLine size={16} />
        Export {screen === "Overview" ? "overview" : "CSV"}
      </Button>
    );

  return (
    <div
      className={`vd ${dark ? "dark" : ""} ${collapsed ? "is-collapsed" : ""}`}
    >
      {mobileMenu && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileMenu(false)}
        />
      )}
      <aside className={`sidebar ${mobileMenu ? "mobile-open" : ""}`}>
        <div className="brand">
          <div className="brand-logo">
            <span />
            <span />
            <span />
          </div>
          {!collapsed && (
            <div>
              <strong>
                SZKC<span> INDUSTRY</span>
              </strong>
              <small>Organization workspace</small>
            </div>
          )}
          <button
            className="mobile-close icon-button"
            aria-label="Close navigation"
            onClick={() => setMobileMenu(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="organization">
          <div className="org-icon">
            <CarFront size={21} />
          </div>
          {!collapsed && (
            <div>
              <strong>Vehicle Store</strong>
              <small>
                <span className="live-dot" />
                Single organization
              </small>
            </div>
          )}
          {!collapsed && <ShieldCheck size={15} className="org-shield" />}
        </div>
        {!collapsed && <div className="nav-section-label">WORKSPACE</div>}
        <nav>
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              title={collapsed ? name : undefined}
              className={`nav-item ${screen === name ? "active" : ""}`}
              onClick={() => navigate(name)}
            >
              <Icon size={19} />
              {!collapsed && (
                <>
                  <span>{name}</span>
                  {name === "Orders" && (
                    <small>
                      {orders.filter((o) => o.status === "Pending").length}
                    </small>
                  )}
                </>
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {!collapsed && (
            <div className="workspace-note">
              <ShieldCheck size={18} />
              <strong>Your store. Your workspace.</strong>
              <p>
                You’re viewing Vehicle Store data only. Everything, in one
                place.
              </p>
            </div>
          )}
          <button
            className={`nav-item ${screen === "Design System" ? "active" : ""}`}
            onClick={() => navigate("Design System")}
            title="Design system"
          >
            <Palette size={18} />
            {!collapsed && <span>Design system</span>}
          </button>
          <button
            className="nav-item"
            onClick={() => setModal("Help & support")}
            title="Help and support"
          >
            <CircleHelp size={18} />
            {!collapsed && (
              <span>
                Help & support
                <ArrowUpRight size={13} />
              </span>
            )}
          </button>
          <button className="nav-item" onClick={logout} title="Log out">
            <LogOut size={18} />
            {!collapsed && <span>Log out</span>}
          </button>
          <div className="sidebar-footer">
            <span className="live-dot" />
            {!collapsed && <span>All systems operational</span>}
            <button
              className="icon-button"
              aria-label="Collapse sidebar"
              onClick={() => setCollapsed(!collapsed)}
            >
              {collapsed ? (
                <ChevronRight size={16} />
              ) : (
                <PanelLeftClose size={16} />
              )}
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="icon-button hamburger"
              aria-label="Open menu"
              onClick={() => setMobileMenu(true)}
            >
              <Menu size={21} />
            </button>
            <span>{storeName}</span>
            <ChevronRight size={13} />
            <strong>{screen}</strong>
          </div>
          <div className="topbar-right">
            <div className="global-search">
              <Search size={16} />
              <input
                aria-label="Search Vehicle Store"
                placeholder="Search anything..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <kbd>⌘ K</kbd>
              {search && (
                <div className="search-results">
                  <small>VEHICLE STORE RESULTS</small>
                  {navigation
                    .filter((n) =>
                      n.name.toLowerCase().includes(search.toLowerCase()),
                    )
                    .map((n) => (
                      <button key={n.name} onClick={() => navigate(n.name)}>
                        <n.icon size={16} />
                        {n.name}
                        <ArrowRight size={14} />
                      </button>
                    ))}
                  {orders
                    .filter((o) =>
                      `${o.id} ${o.customer} ${o.model}`
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    )
                    .slice(0, 5)
                    .map((o) => (
                      <button
                        key={o.id}
                        onClick={() => {
                          setDrawer(o);
                          setSearch("");
                        }}
                      >
                        <CarFront size={16} />
                        <span>
                          {o.id}
                          <small>
                            {o.customer} · {o.model}
                          </small>
                        </span>
                        <ArrowRight size={14} />
                      </button>
                    ))}
                  {!navigation.some((n) =>
                    n.name.toLowerCase().includes(search.toLowerCase()),
                  ) &&
                    !orders.some((o) =>
                      `${o.id} ${o.customer} ${o.model}`
                        .toLowerCase()
                        .includes(search.toLowerCase()),
                    ) && <p>No results. Try an order ID or vehicle model.</p>}
                </div>
              )}
            </div>
            <button
              className="icon-button theme-button"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            <div className="popover-anchor">
              <button
                className="icon-button notification-button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifications(!notifications);
                  setProfileMenu(false);
                }}
              >
                <Bell size={19} />
                {!read && <span />}
              </button>
              {notifications && (
                <div className="popover notification-popover">
                  <div className="popover-title">
                    <strong>Notifications</strong>
                    <button
                      className="text-button"
                      onClick={() => setRead(true)}
                    >
                      <CheckCheck size={15} />
                      Mark all read
                    </button>
                  </div>
                  {activityAll.slice(0, 3).map((n) => (
                    <button
                      className="notification-row"
                      key={n.key}
                      onClick={() => {
                        if (n.order) setDrawer(n.order);
                        setNotifications(false);
                      }}
                    >
                      <span className="feed-icon">
                        <CreditCard size={15} />
                      </span>
                      <span>
                        <strong>{n.staff}</strong>
                        <small>{n.text}</small>
                      </span>
                    </button>
                  ))}
                  {!activityAll.length && (
                    <small className="scope-footer">No recent activity</small>
                  )}
                  <small className="scope-footer">
                    Vehicle Store notifications only
                  </small>
                </div>
              )}
            </div>
            <div className="topbar-divider" />
            <div className="popover-anchor">
              <button
                className="profile-button"
                onClick={() => {
                  setProfileMenu(!profileMenu);
                  setNotifications(false);
                }}
              >
                <span className="profile-avatar">
                  {fullName.charAt(0).toUpperCase()}
                  <span />
                </span>
                <span>
                  <strong>{firstName}</strong>
                  <small>{roleLabel}</small>
                </span>
                <ChevronDown size={13} />
              </button>
              {profileMenu && (
                <div className="popover profile-popover">
                  <strong>
                    {fullName} · {roleLabel}
                  </strong>
                  <small>{storeName} · SZKC Industry</small>
                  <button
                    onClick={() => {
                      navigate("Settings");
                      setProfileMenu(false);
                    }}
                  >
                    <Settings size={16} />
                    Profile & settings
                  </button>
                  <button
                    onClick={() => {
                      setModal("Workspace access");
                      setProfileMenu(false);
                    }}
                  >
                    <ShieldCheck size={16} />
                    Workspace access
                  </button>
                  {me?.dept === "super" && (
                    <button
                      onClick={() => {
                        window.location.href = "/superadmin";
                      }}
                    >
                      <ArrowRight size={16} />
                      Back to Super Admin
                    </button>
                  )}
                  <button onClick={logout}>
                    <LogOut size={16} />
                    Log out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>
        <main>
          <div className="page-heading">
            <div className="page-title">
              <div className="eyebrow">
                <span />
                VEHICLE STORE MANAGER CONSOLE
              </div>
              <h1>
                {screen}
                {screen === "Overview" && (
                  <span className="live-badge">
                    <span className="live-dot" />
                    Live overview
                  </span>
                )}
              </h1>
              <p>
                {screen === "Overview"
                  ? `Welcome back, ${firstName}. ${descriptions.Overview}`
                  : descriptions[screen]}
              </p>
            </div>
            {titleAction}
          </div>
          {!["Settings", "Design System"].includes(screen) && (
            <div className="date-toolbar">
              <div className="range-group">
                {[
                  "Today",
                  "7D",
                  "30D",
                  "90D",
                  "YTD",
                  "12M",
                  "All",
                  "Custom",
                ].map((r) => (
                  <button
                    className={range === r ? "selected" : ""}
                    key={r}
                    onClick={() => setRange(r)}
                  >
                    {r === "Custom" && <CalendarDays size={13} />}
                    {r}
                  </button>
                ))}
              </div>
              <div className="date-detail">
                {range === "Custom" ? (
                  <>
                    <input
                      type="date"
                      aria-label="Start date"
                      value={customStart}
                      max={customEnd}
                      onChange={(e) => setCustomStart(e.target.value)}
                    />
                    <span>–</span>
                    <input
                      type="date"
                      aria-label="End date"
                      value={customEnd}
                      min={customStart}
                      max={TODAY.toISOString().slice(0, 10)}
                      onChange={(e) => setCustomEnd(e.target.value)}
                    />
                  </>
                ) : (
                  <>
                    <CalendarDays size={14} />
                    <span>
                      {formatDate(start)} – {formatDate(end)}
                    </span>
                    <ChevronDown size={13} />
                  </>
                )}
                <span className="date-separator" />
                <Button
                  className="filter-button"
                  onClick={() => setModal("Dashboard filters")}
                >
                  <SlidersHorizontal size={14} />
                  Filters
                  {(category || payment || region) && (
                    <span className="filter-count">
                      {[category, payment, region].filter(Boolean).length}
                    </span>
                  )}
                </Button>
              </div>
            </div>
          )}
          {(category || payment || region) && (
            <div className="active-filters">
              <span>Filtered by</span>
              {filters}
            </div>
          )}
          {!loading && data.orders.length >= 1000 && (
            <div className="info-banner">
              <CircleAlert size={20} />
              <div>
                <strong>Showing the latest 1,000 orders</strong>
                <p>
                  The orders service returns up to 1,000 records, so older
                  orders and previous-period comparisons may be incomplete.
                </p>
              </div>
            </div>
          )}
          {loading ? (
            <div className="skeleton-layout">
              <div className="kpi-grid">
                {Array.from({ length: 6 }, (_, i) => (
                  <div className="skeleton kpi-skeleton" key={i} />
                ))}
              </div>
              <div className="skeleton large-skeleton" />
              <div className="skeleton large-skeleton" />
            </div>
          ) : data.status === "error" ? (
            <Card title="We couldn’t load your store data">
              <div className="empty-state">
                <Inbox />
                <h3>The orders service is not responding</h3>
                <p>Check your connection and try again.</p>
                <Button primary onClick={data.retry}>
                  Try again
                </Button>
              </div>
            </Card>
          ) : (
            <div className="screen-content" key={screen}>
              {screen === "Overview" && (
                <>
                  <div className="kpi-grid">
                    <KPI
                      label="Total revenue"
                      value={money(revenue, true)}
                      change={change(revenue, sum(priorSales))}
                      data={months.map((m) => m.revenue)}
                      icon={<CreditCard size={15} />}
                    />
                    <KPI
                      label="Vehicles sold"
                      value={closed.length.toLocaleString()}
                      change={change(closed.length, priorSales.length)}
                      data={months.map((m) => m.units)}
                      icon={<CarFront size={15} />}
                    />
                    <KPI
                      label="Test drives"
                      value={drives.toLocaleString()}
                      change={change(
                        drives,
                        previous.reduce((s, o) => s + o.testDrives, 0),
                      )}
                      data={months.map((m) => m.drives)}
                      icon={<Gauge size={15} />}
                    />
                    <KPI
                      label="Financing rate"
                      value={`${financeRate.toFixed(1)}%`}
                      change={change(
                        financeRate,
                        priorSales.length
                          ? (priorSales.filter((o) => o.payment === "Financed")
                              .length /
                              priorSales.length) *
                              100
                          : 0,
                      )}
                      data={months.map((m) => m.financing)}
                      icon={<CreditCard size={15} />}
                    />
                    <KPI
                      label="Average deal size"
                      value={money(
                        closed.length ? revenue / closed.length : 0,
                        true,
                      )}
                      change={change(
                        closed.length ? revenue / closed.length : 0,
                        priorSales.length
                          ? sum(priorSales) / priorSales.length
                          : 0,
                      )}
                      data={months.map((m) =>
                        m.units ? m.revenue / m.units : 0,
                      )}
                      icon={<TrendingUp size={15} />}
                    />
                    <KPI
                      label="Service requests"
                      value={
                        data.serviceTracked
                          ? services.toLocaleString()
                          : "No data"
                      }
                      change={change(
                        services,
                        previous.reduce((s, o) => s + o.service, 0),
                      )}
                      data={months.map((m) => m.service)}
                      icon={<Wrench size={15} />}
                    />
                  </div>
                  <div className="dashboard-grid">
                    <Card
                      title="Revenue overview"
                      subtitle="Your sales performance over the last 12 months"
                      className="span-8 revenue-card"
                      action={
                        <span className="chart-period">
                          <CalendarDays size={13} />
                          Last 12 months
                        </span>
                      }
                    >
                      <div className="revenue-summary">
                        <strong>{money(revenue, true)}</strong>
                        <span className="soft-label">Recognized revenue</span>
                        <small>
                          <span className="live-dot" />
                          Delivered orders
                          {approved.length > 0 &&
                            ` · +${money(approvedValue, true)} approved, awaiting delivery`}
                        </small>
                      </div>
                      <Chart
                        data={months}
                        kind="area"
                        dataKey="revenue"
                        currency
                        height={220}
                      />
                    </Card>
                    <Card
                      title="Payment breakdown"
                      subtitle="How your customers choose to pay"
                      className="span-4"
                      action={<MoreHorizontal size={18} className="muted" />}
                    >
                      <Chart
                        data={group(closed, "payment")}
                        kind="donut"
                        height={188}
                        onSelect={(name) => crossFilter("payment", name)}
                      />
                      <div className="chart-insight">
                        <span className="insight-icon">
                          <CreditCard size={15} />
                        </span>
                        <p>
                          <strong>{financeRate.toFixed(0)}% of sales</strong>{" "}
                          are financed.
                          <br />
                          <span>Flexible options. More journeys.</span>
                        </p>
                      </div>
                    </Card>
                    <Card
                      title="Sales by category"
                      subtitle="Find your best-performing segments"
                      className="span-4"
                      action={
                        <button
                          className="icon-button"
                          aria-label="Category filter"
                          onClick={() => setModal("Dashboard filters")}
                        >
                          <MoreHorizontal size={18} />
                        </button>
                      }
                    >
                      <Chart
                        data={categories.map((name) => ({
                          name: name === "Motorcycles" ? "Motorcycles" : name,
                          value: closed.filter((o) => o.category === name)
                            .length,
                        }))}
                        onSelect={(name) => crossFilter("category", name)}
                        height={200}
                      />
                      <div className="card-footnote">
                        <span className="indigo-dot" />
                        {closed.length} vehicles sold{" "}
                        <span>Click a bar to filter</span>
                      </div>
                    </Card>
                    <Card
                      title="From interest to ignition"
                      subtitle="Your test drive → sale funnel"
                      className="span-4"
                    >
                      <Chart
                        horizontal
                        height={200}
                        data={[
                          {
                            name: "Walk-ins",
                            value: scoped.reduce((s, o) => s + o.walkIns, 0),
                          },
                          { name: "Test drives", value: drives },
                          { name: "Finance approved", value: finance.length },
                          { name: "Closed sales", value: closed.length },
                        ]}
                      />
                      <div className="card-footnote">
                        <TrendingUp size={14} />
                        <strong>
                          {drives
                            ? ((closed.length / drives) * 100).toFixed(1)
                            : 0}
                          %
                        </strong>{" "}
                        test drive conversion
                      </div>
                    </Card>
                    <Card
                      title="Sales by region"
                      subtitle="Where your customers call home"
                      className="span-4"
                    >
                      <Chart
                        horizontal
                        data={group(closed, "city")}
                        height={200}
                        onSelect={(name) => crossFilter("region", name)}
                      />
                      <div className="card-footnote">
                        <MapPin size={14} />
                        Serving {group(closed, "city").length} Philippine cities
                        <span>Click to explore</span>
                      </div>
                    </Card>
                    <Card
                      title="Recent orders"
                      subtitle="The latest movements in your store"
                      className="span-8 recent-orders"
                      action={
                        <button
                          className="text-button"
                          onClick={() => navigate("Orders")}
                        >
                          View all orders
                          <ArrowRight size={14} />
                        </button>
                      }
                    >
                      <DataTable
                        rows={scoped.slice(0, 10)}
                        columns={orderColumns.filter(
                          (c) => !["date", "payment"].includes(c.key),
                        )}
                        onRow={setDrawer}
                        searchPlaceholder="Search recent orders..."
                      />
                    </Card>
                    <Card
                      title="Alerts & activity"
                      subtitle="Stay a step ahead"
                      className="span-4 activity-card"
                      action={
                        <span className="tiny-count">
                          {scoped.length
                            ? Math.min(activity.length, 4) +
                              (stockAlert ? 1 : 0)
                            : 0}{" "}
                          new
                        </span>
                      }
                    >
                      <div className="activity-feed">
                        {scoped.length ? (
                          <>
                            {stockAlert && (
                              <button
                                className="feed-row warning-row"
                                onClick={() => {
                                  navigate("Inventory");
                                  setCategory(stockAlert.category);
                                }}
                              >
                                <span className="feed-icon amber">
                                  <CircleAlert size={17} />
                                </span>
                                <div>
                                  <strong>
                                    A little attention goes a long way
                                  </strong>
                                  <p>
                                    {availableByModel[stockAlert.model] <= 2
                                      ? "Low stock"
                                      : "Aging stock"}
                                    : {stockAlert.model}
                                  </p>
                                  <small>
                                    Review your{" "}
                                    {stockAlert.category.toLowerCase()}{" "}
                                    inventory
                                    <ArrowRight size={12} />
                                  </small>
                                </div>
                              </button>
                            )}
                            {activity.slice(0, 4).map((a, i) => (
                              <button
                                className="feed-row"
                                key={a.key}
                                onClick={() => a.order && setDrawer(a.order)}
                              >
                                <span
                                  className={`feed-icon ${
                                    i === 0 ? "green" : ""
                                  }`}
                                >
                                  {i === 0 ? (
                                    <CheckCircle2 size={17} />
                                  ) : i === 1 ? (
                                    <CarFront size={17} />
                                  ) : (
                                    <ClipboardList size={17} />
                                  )}
                                </span>
                                <div>
                                  <strong>
                                    {a.action === "Financing"
                                      ? "Financing approved"
                                      : a.action === "Inventory"
                                        ? "Inventory updated"
                                        : "Order status updated"}
                                  </strong>
                                  <p>
                                    {a.ref} · {a.order?.model ?? a.text}
                                  </p>
                                  <small>
                                    {a.staff} · {a.date}
                                  </small>
                                </div>
                              </button>
                            ))}
                          </>
                        ) : (
                          <div className="empty-state">
                            <Activity />
                            <p>No activity in this period.</p>
                          </div>
                        )}
                      </div>
                      <button
                        className="feed-view-all"
                        onClick={() => navigate("Activity Log")}
                      >
                        View activity log
                        <ArrowRight size={14} />
                      </button>
                    </Card>
                    <Card
                      title="Top-selling models"
                      subtitle="The vehicles driving your success"
                      className="span-6"
                    >
                      <Chart
                        horizontal
                        data={group(closed, "model").slice(0, 10)}
                        height={290}
                      />
                    </Card>
                    <Card
                      title="After-sales service"
                      subtitle="Services booked each week in the selected period"
                      className="span-6"
                    >
                      {data.serviceTracked ? (
                        <Chart
                          kind="line"
                          dataKey="service"
                          height={290}
                          data={Array.from({ length: weekCount }, (_, i) => {
                            const weekEnd = new Date(
                              end.getTime() - (weekCount - 1 - i) * 604800000,
                            );
                            const weekStart = new Date(
                              weekEnd.getTime() - 604800000,
                            );
                            return {
                              name: weekEnd.toLocaleDateString("en", {
                                month: "short",
                                day: "numeric",
                              }),
                              service: scoped
                                .filter(
                                  (o) =>
                                    new Date(o.date + "T12:00:00") >
                                      weekStart &&
                                    new Date(o.date + "T12:00:00") <= weekEnd,
                                )
                                .reduce((s, o) => s + o.service, 0),
                            };
                          })}
                        />
                      ) : (
                        <div className="chart-empty" style={{ height: 290 }}>
                          <Inbox size={26} />
                          <p>No service data</p>
                          <small>Service requests are not tracked yet.</small>
                        </div>
                      )}
                    </Card>
                  </div>
                </>
              )}
              {screen === "Inventory" && (
                <>
                  <div className="summary-grid">
                    <Summary
                      label="Vehicles in view"
                      value={String(stockRows.length)}
                      icon={<CarFront />}
                    />
                    <Summary
                      label="Available inventory"
                      value={String(
                        stockRows.filter((v) => v.status === "In Stock").length,
                      )}
                      icon={<Package />}
                    />
                    <Summary
                      label="Inventory value"
                      value={money(
                        stockRows
                          .filter((v) => v.status === "In Stock")
                          .reduce((s, v) => s + v.price, 0),
                        true,
                      )}
                      icon={<CreditCard />}
                    />
                    <Summary
                      label="Aging vehicles · 90+ days"
                      value={String(
                        stockRows.filter(
                          (v) => v.days > 90 && v.status === "In Stock",
                        ).length,
                      )}
                      icon={<Clock />}
                    />
                  </div>
                  <div className="dashboard-grid">
                    <Card
                      title="Stock levels by category"
                      subtitle="Available, reserved and incoming vehicles"
                      className="span-6"
                    >
                      <Chart
                        data={categories.map((name) => ({
                          name,
                          value: stockRows.filter(
                            (v) => v.category === name && v.status !== "Sold",
                          ).length,
                        }))}
                        onSelect={(name) => crossFilter("category", name)}
                      />
                    </Card>
                    <Card
                      title="Average days on lot"
                      subtitle="Received vehicles by month · days"
                      className="span-6"
                    >
                      <Chart
                        kind="line"
                        data={months.map((m, i) => {
                          const date = new Date(
                            TODAY.getFullYear(),
                            TODAY.getMonth() - 11 + i,
                            1,
                          );
                          const rows = stockRows.filter((v) =>
                            v.date.startsWith(
                              `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
                            ),
                          );
                          return {
                            name: m.name,
                            value: rows.length
                              ? Math.round(
                                  rows.reduce((s, v) => s + v.days, 0) /
                                    rows.length,
                                )
                              : 0,
                          };
                        })}
                      />
                    </Card>
                  </div>
                  <Card
                    title="Vehicle inventory"
                    subtitle={`${inventory.length.toLocaleString()} stock records · Click a vehicle to view its related order`}
                    className="table-card"
                    action={
                      <span className="soft-label">Vehicle Store only</span>
                    }
                  >
                    <DataTable
                      rows={stockRows}
                      onRow={(v) => {
                        const related =
                          scoped.find((o) => o.model === v.model) ||
                          orders.find((o) => o.model === v.model);
                        if (related) setDrawer(related);
                      }}
                      searchPlaceholder="Search stock ID, model or color..."
                      extra={
                        <>
                          <FilterSelect
                            label="categories"
                            value={category}
                            onChange={setCategory}
                            options={categories}
                          />
                          <FilterSelect
                            label="statuses"
                            value={stockStatus}
                            onChange={setStockStatus}
                            options={[
                              "In Stock",
                              "Reserved",
                              "Sold",
                              "Incoming",
                            ]}
                          />
                          <PriceFilter value={price} onChange={setPrice} />
                        </>
                      }
                      columns={[
                        {
                          key: "id",
                          title: "Stock ID",
                          render: (v) => (
                            <span className="order-id">{v.id}</span>
                          ),
                        },
                        {
                          key: "model",
                          title: "Model",
                          render: (v) => (
                            <span className="vehicle-cell">
                              <CarFront size={18} />
                              <span>
                                <strong>{v.model}</strong>
                                <small>{v.category}</small>
                                {v.status === "In Stock" &&
                                  availableByModel[v.model] <= 2 && (
                                    <small className="low-stock-label">
                                      <CircleAlert size={10} />
                                      Low stock · {
                                        availableByModel[v.model]
                                      }{" "}
                                      remaining
                                    </small>
                                  )}
                              </span>
                            </span>
                          ),
                        },
                        { key: "category", title: "Category" },
                        { key: "color", title: "Color" },
                        { key: "year", title: "Year" },
                        {
                          key: "price",
                          title: "Unit price",
                          render: (v) => money(v.price),
                        },
                        {
                          key: "status",
                          title: "Stock status",
                          render: (v) => <Badge>{v.status}</Badge>,
                        },
                        {
                          key: "days",
                          title: "Days on lot",
                          render: (v) => (
                            <span className={v.days > 90 ? "aging-stock" : ""}>
                              {v.days > 90 && <CircleAlert size={12} />}
                              {v.days} days
                            </span>
                          ),
                        },
                      ]}
                    />
                  </Card>
                </>
              )}
              {screen === "Orders" && (
                <>
                  <div className="summary-grid five">
                    <Summary
                      label="Total orders"
                      value={scoped.length.toLocaleString()}
                      icon={<ClipboardList />}
                    />
                    <Summary
                      label="Delivered"
                      value={String(
                        scoped.filter((o) => o.status === "Delivered").length,
                      )}
                      icon={<CheckCircle2 />}
                    />
                    <Summary
                      label="Pending approval"
                      value={String(
                        scoped.filter((o) => o.status === "Pending").length,
                      )}
                      icon={<Clock />}
                    />
                    <Summary
                      label="Approved, awaiting delivery"
                      value={String(approved.length)}
                      note={
                        approved.length ? money(approvedValue, true) : undefined
                      }
                      icon={<Truck />}
                    />
                    <Summary
                      label="Recognized revenue"
                      value={money(revenue, true)}
                      icon={<CreditCard />}
                    />
                  </div>
                  <Card
                    title="All orders"
                    subtitle={`${orderRows.length} orders in the selected period`}
                    className="table-card"
                  >
                    <DataTable
                      rows={orderRows}
                      columns={[
                        ...orderColumns.slice(0, 6),
                        {
                          key: "financing",
                          title: "Financing status",
                          render: (o) => <Badge>{o.financing}</Badge>,
                        },
                        orderColumns[6],
                      ]}
                      onRow={setDrawer}
                      searchPlaceholder="Search order ID, customer or vehicle..."
                      extra={
                        <>
                          <FilterSelect
                            label="statuses"
                            value={orderStatus}
                            onChange={setOrderStatus}
                            options={[
                              "Pending",
                              "Approved",
                              "Delivered",
                              "Cancelled",
                            ]}
                          />
                          <FilterSelect
                            label="payments"
                            value={payment}
                            onChange={setPayment}
                            options={["Cash", "Financed"]}
                          />
                          <PriceFilter value={price} onChange={setPrice} />
                        </>
                      }
                    />
                  </Card>
                </>
              )}
              {screen === "Customers" && (
                <>
                  <div className="summary-grid">
                    <Summary
                      label="Customers in period"
                      value={String(customerRows.length)}
                      icon={<Users />}
                    />
                    <Summary
                      label="Customer lifetime value"
                      value={money(revenue, true)}
                      icon={<CreditCard />}
                    />
                    <Summary
                      label="VIP customers"
                      value={String(
                        customerRows.filter((c) => c.segment === "VIP").length,
                      )}
                      icon={<Sparkles />}
                    />
                    <Summary
                      label="Repeat purchase rate"
                      value={`${
                        customerRows.length
                          ? (
                              (customerRows.filter((c) => c.purchased > 1)
                                .length /
                                customerRows.length) *
                              100
                            ).toFixed(1)
                          : 0
                      }%`}
                      icon={<TrendingUp />}
                    />
                  </div>
                  <div className="dashboard-grid">
                    <Card
                      title="Customer segments"
                      subtitle="A closer look at your community"
                      className="span-4"
                    >
                      <Chart
                        kind="donut"
                        data={["New", "Returning", "VIP"].map((name) => ({
                          name,
                          value: customerRows.filter((c) => c.segment === name)
                            .length,
                        }))}
                      />
                    </Card>
                    <Card
                      title="Lifetime value distribution"
                      subtitle="Customer purchase value in selected period"
                      className="span-4"
                    >
                      <Chart
                        data={[
                          { name: "< ₱500K", min: 0, max: 500000 },
                          { name: "₱500K–1M", min: 500000, max: 1000000 },
                          { name: "₱1M–2M", min: 1000000, max: 2000000 },
                          { name: "₱2M+", min: 2000000, max: Infinity },
                        ].map((b) => ({
                          name: b.name,
                          value: customerRows.filter(
                            (c) => c.ltv >= b.min && c.ltv < b.max,
                          ).length,
                        }))}
                      />
                    </Card>
                    <Card
                      title="Repeat purchase rate"
                      subtitle="Customers with more than one purchase"
                      className="span-4"
                    >
                      <Chart
                        kind="line"
                        data={months.map((m, i) => {
                          const date = new Date(
                            TODAY.getFullYear(),
                            TODAY.getMonth() - 11 + i,
                            1,
                          );
                          const rows = closed.filter((o) =>
                            o.date.startsWith(
                              `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
                            ),
                          );
                          const ids = [
                            ...new Set(rows.map((o) => o.customerId)),
                          ];
                          return {
                            name: m.name,
                            value: ids.length
                              ? Math.round(
                                  (ids.filter(
                                    (id) =>
                                      closed.filter((o) => o.customerId === id)
                                        .length > 1,
                                  ).length /
                                    ids.length) *
                                    100,
                                )
                              : 0,
                          };
                        })}
                      />
                    </Card>
                  </div>
                  <Card
                    title="Customer directory"
                    subtitle={`${customers.length.toLocaleString()} customers · Showing customers active in your selected period`}
                    className="table-card"
                  >
                    <DataTable
                      rows={customerRows}
                      searchPlaceholder="Search customer, contact or city..."
                      columns={[
                        {
                          key: "name",
                          title: "Customer",
                          render: (c) => (
                            <span className="customer-cell">
                              <Avatar name={c.name} />
                              <span>
                                <strong>{c.name}</strong>
                                <small>{c.city}</small>
                              </span>
                            </span>
                          ),
                        },
                        { key: "contact", title: "Contact" },
                        { key: "purchased", title: "Vehicles purchased" },
                        {
                          key: "ltv",
                          title: "Lifetime value",
                          render: (c) => money(c.ltv),
                        },
                        { key: "lastVisit", title: "Last visit" },
                        {
                          key: "segment",
                          title: "Segment",
                          render: (c) => <Badge>{c.segment}</Badge>,
                        },
                        { key: "financing", title: "Financed purchases" },
                      ]}
                    />
                  </Card>
                </>
              )}
              {screen === "Staff" && (
                <>
                  <div className="info-banner">
                    <ShieldCheck size={20} />
                    <div>
                      <strong>Your team, scoped to your store.</strong>
                      <p>
                        Sales and test-drive numbers follow the selected date
                        range.
                      </p>
                    </div>
                  </div>
                  {staff.length ? (
                    <div className="staff-grid">
                      {staff.map((s) => {
                        const theirOrders = closed.filter(
                          (o) => o.staff === s.name,
                        );
                        const theirDrives = scoped
                          .filter((o) => o.staff === s.name)
                          .reduce((sum, o) => sum + o.testDrives, 0);
                        return (
                          <Card key={s.name} className="staff-card">
                            <Avatar name={s.name} size="large" />
                            <h2>{s.name}</h2>
                            <p>{s.role}</p>
                            <div className="staff-meta">
                              <Badge>Active</Badge>
                              <span>Staff access</span>
                            </div>
                            <div className="staff-stats">
                              <div>
                                <strong>{theirOrders.length}</strong>
                                <small>Units sold</small>
                              </div>
                              <div>
                                <strong>{theirDrives}</strong>
                                <small>Test drives</small>
                              </div>
                              <div>
                                <strong>{money(sum(theirOrders), true)}</strong>
                                <small>Revenue</small>
                              </div>
                            </div>
                            <div className="staff-footer">
                              <Mail size={14} />
                              {s.email || "No email on file"}
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="card">
                      <div className="empty-state">
                        <Users />
                        <h3>No staff found</h3>
                        <p>
                          Staff records will appear here once they are added.
                        </p>
                      </div>
                    </div>
                  )}
                </>
              )}
              {screen === "Reports" && (
                <>
                  <div className="report-grid">
                    {[
                      {
                        name: "Sales Summary",
                        text: "Revenue, vehicle sales and your store’s performance.",
                        icon: TrendingUp,
                        rows: closed,
                      },
                      {
                        name: "Inventory Report",
                        text: "Stock levels, aging vehicles and inventory value.",
                        icon: CarFront,
                        rows: stockRows,
                      },
                      {
                        name: "Customer Report",
                        text: "Customer segments, lifetime value and retention.",
                        icon: Users,
                        rows: customerRows,
                      },
                      {
                        name: "Financing Report",
                        text: "Financing approvals, payment mix and deal values.",
                        icon: CreditCard,
                        rows: scoped.filter((o) => o.payment === "Financed"),
                      },
                    ].map((r) => (
                      <Card key={r.name} className="report-card">
                        <span className="report-icon">
                          <r.icon size={23} />
                        </span>
                        <h2>{r.name}</h2>
                        <p>{r.text}</p>
                        <div className="report-meta">
                          <span>
                            <FileText size={13} />
                            CSV report
                          </span>
                        </div>
                        <div className="report-actions">
                          <Button onClick={() => exportCSV(r.rows, r.name)}>
                            <Download size={14} />
                            Download
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                  <Card
                    title="Month-over-month performance"
                    subtitle="Compare the metrics that matter · Selected date range"
                    action={<span className="soft-label">12-month view</span>}
                  >
                    <div className="performance-grid">
                      <div>
                        <h3>Revenue</h3>
                        <Chart
                          data={months}
                          kind="area"
                          dataKey="revenue"
                          currency
                        />
                      </div>
                      <div>
                        <h3>Units sold</h3>
                        <Chart data={months} kind="bar" dataKey="units" />
                      </div>
                      <div>
                        <h3>Financing rate · %</h3>
                        <Chart data={months} kind="line" dataKey="financing" />
                      </div>
                    </div>
                  </Card>
                  <div className="info-banner report-tip">
                    <Sparkles size={20} />
                    <div>
                      <strong>Insights, ready when you are.</strong>
                      <p>
                        Download any report as a CSV file. Every report only
                        contains Vehicle Store data.
                      </p>
                    </div>
                  </div>
                </>
              )}
              {screen === "Activity Log" && (
                <Card
                  title="Workspace activity"
                  subtitle="Accountability at every step · Vehicle Store only"
                  className="activity-log"
                >
                  <div className="table-toolbar">
                    <div className="table-filters">
                      <FilterSelect
                        label="staff"
                        value={staffFilter}
                        onChange={setStaffFilter}
                        options={activityStaff}
                      />
                      <FilterSelect
                        label="actions"
                        value={actionFilter}
                        onChange={setActionFilter}
                        options={["Financing", "Inventory", "Order"]}
                      />
                    </div>
                    <span className="soft-label">
                      {
                        activity.filter(
                          (a) =>
                            (!staffFilter || a.staff === staffFilter) &&
                            (!actionFilter || a.action === actionFilter),
                        ).length
                      }{" "}
                      events
                    </span>
                  </div>
                  <div className="timeline">
                    {activity
                      .filter(
                        (a) =>
                          (!staffFilter || a.staff === staffFilter) &&
                          (!actionFilter || a.action === actionFilter),
                      )
                      .map((a) => (
                        <button
                          className="timeline-row"
                          key={a.key}
                          onClick={() => a.order && setDrawer(a.order)}
                        >
                          <span className="timeline-icon">
                            {a.action === "Financing" ? (
                              <CreditCard size={17} />
                            ) : a.action === "Inventory" ? (
                              <CarFront size={17} />
                            ) : (
                              <ClipboardList size={17} />
                            )}
                          </span>
                          <div>
                            <p>
                              <strong>{a.staff}</strong> {a.text}
                            </p>
                            <small>
                              <Badge>{a.action}</Badge>Vehicle Store · {a.ref}
                            </small>
                          </div>
                          <time>{a.date}</time>
                          <ChevronRight size={16} />
                        </button>
                      ))}
                    {!activity.filter(
                      (a) =>
                        (!staffFilter || a.staff === staffFilter) &&
                        (!actionFilter || a.action === actionFilter),
                    ).length && (
                      <div className="empty-state">
                        <Activity />
                        <h3>No activity found</h3>
                        <p>Change your date range or staff filters.</p>
                      </div>
                    )}
                  </div>
                </Card>
              )}
              {screen === "Settings" && (
                <div className="settings-layout">
                  <Card
                    title="Your profile"
                    subtitle="Your details across the Vehicle Store workspace"
                  >
                    <div className="profile-settings">
                      <Avatar name={fullName} size="large" />
                      <div>
                        <strong>
                          {fullName} · {roleLabel}
                        </strong>
                        <p>{storeName} · SZKC Industry</p>
                      </div>
                    </div>
                    <div className="form-grid">
                      <Field label="Full name">
                        <input value={me?.fullName ?? ""} disabled />
                      </Field>
                      <Field label="Email address">
                        <input value={me?.email ?? ""} disabled />
                      </Field>
                      <Field label="Store">
                        <input
                          value={`${storeName}${settings.store_location ? ` · ${settings.store_location}` : ""}`}
                          disabled
                        />
                      </Field>
                      <Field label="Currency">
                        <input
                          value={String(settings.currency ?? "PHP")}
                          disabled
                        />
                      </Field>
                    </div>
                  </Card>
                  <Card
                    title="Notifications"
                    subtitle="Stay informed without the noise"
                  >
                    {Object.keys(
                      (settings.notifications ?? {}) as Record<string, boolean>,
                    ).length ? (
                      Object.keys(
                        (settings.notifications ?? {}) as Record<
                          string,
                          boolean
                        >,
                      ).map((key) => (
                        <Toggle
                          key={key}
                          label={key
                            .replace(/([A-Z])/g, " $1")
                            .replace(/^./, (c) => c.toUpperCase())}
                          description="Saved to your Vehicle Store settings"
                          value={
                            !!(
                              settings.notifications as Record<string, boolean>
                            )[key]
                          }
                          onChange={(value) => saveNotification(key, value)}
                        />
                      ))
                    ) : (
                      <div className="empty-state">
                        <Bell />
                        <p>No notification settings found.</p>
                      </div>
                    )}
                  </Card>
                  <Card
                    title="Appearance"
                    subtitle="A workspace that feels like yours"
                  >
                    <div className="theme-options">
                      <button
                        className={!dark ? "selected" : ""}
                        onClick={() => chooseTheme(false)}
                      >
                        <Sun size={24} />
                        <strong>Light</strong>
                        <small>Clean and bright</small>
                        {!dark && <Check size={16} />}
                      </button>
                      <button
                        className={dark ? "selected" : ""}
                        onClick={() => chooseTheme(true)}
                      >
                        <Moon size={24} />
                        <strong>Dark</strong>
                        <small>Easy on the eyes</small>
                        {dark && <Check size={16} />}
                      </button>
                    </div>
                  </Card>
                  <Card
                    title="Security"
                    subtitle="How your account is protected"
                  >
                    <div className="security-note">
                      <ShieldCheck size={17} />
                      {me?.dept === "super"
                        ? "You are signed in as a Super Admin, so you can open every division."
                        : "Your permissions are limited to Vehicle Store."}{" "}
                      Accounts and roles are managed by SZKC Industry’s Super
                      Admin.
                    </div>
                  </Card>
                </div>
              )}
              {screen === "Design System" && (
                <>
                  <div className="design-hero">
                    <div className="brand-logo">
                      <span />
                      <span />
                      <span />
                    </div>
                    <div>
                      <h2>Built for clarity. Designed for momentum.</h2>
                      <p>Vehicle Store’s interface foundations · Version 1.0</p>
                    </div>
                  </div>
                  <div className="dashboard-grid">
                    <Card
                      title="Color palette"
                      subtitle="Indigo at the core. Meaning in every accent."
                      className="span-6"
                    >
                      <div className="swatch-grid">
                        {[
                          {
                            name: "Primary",
                            color: "#6366f1",
                            code: "Indigo · #6366F1",
                          },
                          {
                            name: "Success",
                            color: "#16866b",
                            code: "Green · #16866B",
                          },
                          {
                            name: "Warning",
                            color: "#b77a16",
                            code: "Amber · #B77A16",
                          },
                          {
                            name: "Error",
                            color: "#d44f58",
                            code: "Red · #D44F58",
                          },
                          {
                            name: "Background",
                            color: "#f7f8fc",
                            code: "Neutral · #F7F8FC",
                          },
                          {
                            name: "Text",
                            color: "#242638",
                            code: "Ink · #242638",
                          },
                        ].map((s) => (
                          <div key={s.name}>
                            <div
                              className="swatch"
                              style={{ background: s.color }}
                            />
                            <strong>{s.name}</strong>
                            <small>{s.code}</small>
                          </div>
                        ))}
                      </div>
                    </Card>
                    <Card
                      title="Typography"
                      subtitle="Inter · Quiet confidence. Clear hierarchy."
                      className="span-6"
                    >
                      <div className="type-specimen">
                        <h1>Aa · Heading 01</h1>
                        <small>28 / 36 · Semibold 600</small>
                        <h2>Heading 02 · Card title</h2>
                        <small>15 / 24 · Semibold 600</small>
                        <p>Body text. A clear view of your store.</p>
                        <small>13 / 20 · Regular 400</small>
                        <span className="eyebrow">LABELS & METADATA</span>
                        <small>11 / 16 · Medium 500</small>
                      </div>
                    </Card>
                    <Card
                      title="Buttons & feedback"
                      subtitle="Visible states and intentional actions"
                      className="span-6"
                    >
                      <div className="component-samples">
                        <Button
                          primary
                          onClick={() => setToast("Primary action completed.")}
                        >
                          <Plus size={16} />
                          Primary action
                        </Button>
                        <Button
                          onClick={() =>
                            setToast("Secondary action completed.")
                          }
                        >
                          Secondary
                        </Button>
                        <Button disabled>Disabled</Button>
                      </div>
                      <div className="component-samples">
                        <Badge>Approved</Badge>
                        <Badge>Pending</Badge>
                        <Badge>Cancelled</Badge>
                        <Badge>VIP</Badge>
                      </div>
                      <div className="security-note">
                        <CheckCircle2 size={17} />
                        Toasts communicate success. Inline states explain empty
                        or invalid results.
                      </div>
                    </Card>
                    <Card
                      title="Foundations & components"
                      subtitle="Consistent by design"
                      className="span-6"
                    >
                      <div className="foundation-list">
                        <p>
                          <strong>Spacing</strong>8px base · 24px grid gutters
                        </p>
                        <p>
                          <strong>Surfaces</strong>12px radius · Subtle
                          elevation
                        </p>
                        <p>
                          <strong>Motion</strong>200ms transitions ·
                          Reduced-motion aware
                        </p>
                        <p>
                          <strong>Components</strong>KPI, Chart, Table, Badge,
                          Drawer, Modal
                        </p>
                        <p>
                          <strong>Accessibility</strong>Focus rings · Labels ·
                          Keyboard navigation
                        </p>
                        <p>
                          <strong>Icons</strong>Lucide · 16–24px
                        </p>
                      </div>
                    </Card>
                  </div>
                </>
              )}
            </div>
          )}
          <footer className="main-footer">
            <span>
              <ShieldCheck size={13} />
              Secure workspace · Vehicle Store only
            </span>
            <span>
              SZKC Industry<span className="footer-dot">·</span>Made for the
              road ahead
            </span>
          </footer>
        </main>
      </div>
      {drawer && (
        <Overlay title="Order details" drawer onClose={() => setDrawer(null)}>
          <div className="drawer-content">
            <div className="drawer-title">
              <span className="eyebrow">VEHICLE STORE ORDER</span>
              <h1>{drawer.id}</h1>
              <Badge>{drawer.status}</Badge>
            </div>
            <div className="drawer-vehicle">
              <div className="vehicle-illustration">
                <CarFront size={82} strokeWidth={1.2} />
              </div>
              <span className="soft-label">{drawer.category}</span>
              <h2>{drawer.model}</h2>
              <strong>{money(drawer.amount)}</strong>
            </div>
            <h3>Customer details</h3>
            <div className="drawer-customer">
              <Avatar name={drawer.customer} />
              <div>
                <strong>{drawer.customer}</strong>
                <small>{drawer.city}, Philippines</small>
              </div>
            </div>
            <div className="detail-list">
              <p>
                <span>Order date</span>
                <strong>{drawer.date}</strong>
              </p>
              <p>
                <span>Payment method</span>
                <strong>{drawer.payment}</strong>
              </p>
              <p>
                <span>Financing status</span>
                <Badge>{drawer.financing}</Badge>
              </p>
              <p>
                <span>Sales representative</span>
                <strong>{drawer.staff}</strong>
              </p>
              {drawer.channel === "Online" && (
                <>
                  <p>
                    <span>Channel</span>
                    <strong>Online reservation</strong>
                  </p>
                  <p>
                    <span>Email</span>
                    <strong>{drawer.email}</strong>
                  </p>
                  <p>
                    <span>Phone</span>
                    <strong>{drawer.phone}</strong>
                  </p>
                  <p>
                    <span>Reserved unit</span>
                    <strong>{drawer.unitId}</strong>
                  </p>
                  {drawer.notes && (
                    <p>
                      <span>Customer note</span>
                      <strong>{drawer.notes}</strong>
                    </p>
                  )}
                </>
              )}
              <p>
                <span>Organization</span>
                <strong>Vehicle Store</strong>
              </p>
            </div>
            <h3>Update status</h3>
            <Field label="Order status">
              <select
                value={drawer.status}
                disabled={saving}
                onChange={(e) => changeStatus(drawer, e.target.value)}
              >
                {["Pending", "Approved", "Delivered", "Cancelled"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            {drawer.channel === "Online" && (
              <p className="status-hint">
                Pending: reserved online, waiting for the customer to visit.
                Approved: visit and deal confirmed. Delivered: paid and handed
                over, so the vehicle becomes Sold. Cancelled releases the
                vehicle back to stock.
              </p>
            )}
            <h3>Order journey</h3>
            <div className="order-journey">
              {journeySteps(drawer).map((step) => (
                <div key={step.label}>
                  <span className={step.done ? "complete" : ""}>
                    <Check size={13} />
                  </span>
                  <p>
                    {step.label}
                    <small>{step.note}</small>
                  </p>
                </div>
              ))}
            </div>
            <div className="drawer-actions">
              <Button onClick={() => exportCSV([drawer], drawer.id)}>
                <Download size={15} />
                Download order
              </Button>
              <Button
                primary
                onClick={() => {
                  setDrawer(null);
                  navigate("Reports");
                }}
              >
                View reports
                <ArrowRight size={15} />
              </Button>
            </div>
          </div>
        </Overlay>
      )}
      {modal && (
        <Overlay title={modal} onClose={() => setModal("")}>
          <div className="modal-content">
            {modal === "Dashboard filters" && (
              <>
                <p>Filter all widgets using the same Vehicle Store dataset.</p>
                <Field label="Vehicle category">
                  <FilterSelect
                    label="categories"
                    value={category}
                    onChange={setCategory}
                    options={categories}
                  />
                </Field>
                <Field label="Payment method">
                  <FilterSelect
                    label="payments"
                    value={payment}
                    onChange={setPayment}
                    options={["Cash", "Financed"]}
                  />
                </Field>
                <Field label="Customer region">
                  <FilterSelect
                    label="regions"
                    value={region}
                    onChange={setRegion}
                    options={cities}
                  />
                </Field>
                <div className="modal-actions">
                  <Button
                    onClick={() => {
                      setCategory("");
                      setPayment("");
                      setRegion("");
                    }}
                  >
                    Reset filters
                  </Button>
                  <Button primary onClick={() => setModal("")}>
                    Show results
                    <ArrowRight size={15} />
                  </Button>
                </div>
              </>
            )}
            {modal === "Workspace access" && (
              <>
                <div className="info-banner">
                  <ShieldCheck size={23} />
                  <div>
                    <strong>
                      {me?.dept === "super"
                        ? "Access to every division"
                        : "Vehicle Store access only"}
                    </strong>
                    <p>
                      {fullName} · {roleLabel}
                    </p>
                  </div>
                </div>
                <p className="muted">
                  Accounts, departments and approvals are managed by SZKC
                  Industry’s Super Admin.
                </p>
                <div className="modal-actions">
                  <Button primary onClick={() => setModal("")}>
                    Got it
                  </Button>
                </div>
              </>
            )}
            {modal === "Help & support" && (
              <>
                <span className="report-icon">
                  <CircleHelp size={28} />
                </span>
                <h3>A little guidance for the road.</h3>
                <p>
                  Use the date range to update every screen. Click chart bars to
                  filter categories or regions. Open an order to see its
                  complete journey.
                </p>
                <div className="security-note">
                  <Mail size={17} />
                  Need help? Contact your store administrator.
                </div>
                <div className="modal-actions">
                  <Button primary onClick={() => setModal("")}>
                    Back to workspace
                  </Button>
                </div>
              </>
            )}
          </div>
        </Overlay>
      )}
      {toast && (
        <div className="toast" role="status">
          <span>
            <CheckCircle2 size={19} />
          </span>
          <div>
            <strong>{toast}</strong>
          </div>
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
function Summary({
  label,
  value,
  icon,
  note,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  note?: string;
}) {
  return (
    <div className="card summary-card">
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
        {note && <small>{note}</small>}
      </div>
      <span>{icon}</span>
    </div>
  );
}
function PriceFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <select
      aria-label="Price range"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">All price ranges</option>
      <option value="below">Below ₱1,000,000</option>
      <option value="above">₱1,000,000 and above</option>
    </select>
  );
}
function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string;
  description: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="toggle-row">
      <div>
        <strong>{label}</strong>
        <p>{description}</p>
      </div>
      <button
        role="switch"
        aria-checked={value}
        aria-label={label}
        className={`toggle ${value ? "on" : ""}`}
        onClick={() => onChange(!value)}
      >
        <span />
      </button>
    </div>
  );
}

export default function VehiclePage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? (
    <Dashboard />
  ) : (
    <div className="vd" style={{ minHeight: "100vh" }} />
  );
}
