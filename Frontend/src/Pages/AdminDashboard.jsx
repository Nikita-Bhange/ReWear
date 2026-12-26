import React, { useContext, useEffect, useMemo, useState } from "react";
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  ShoppingCart,
  Tags,
  Users,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { UserContext } from "../Context/UserContext.js";
import "./../styles/admin-dashboard.css";

const tabs = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "products", label: "Products", icon: Package },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "payments", label: "Payments", icon: CircleDollarSign },
  { id: "categories", label: "Categories", icon: Tags },
];

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { logout, user } = useContext(UserContext);
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tableSearch, setTableSearch] = useState("");
  const [stats, setStats] = useState({
    totalUsers: 0,
    totalProducts: 0,
    soldProducts: 0,
    pendingOrders: 0,
    revenue: 0,
  });
  const [users, setUsers] = useState([]);
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryForm, setCategoryForm] = useState({
    id: null,
    name: "",
    description: "",
    status: "active",
    image: null,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  useEffect(() => {
    setTableSearch("");
  }, [activeTab]);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/admin/stats`, { withCredentials: true }),
        axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/admin/users`, { withCredentials: true }),
        axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/admin/products`, { withCredentials: true }),
        axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/admin/orders`, { withCredentials: true }),
        axios.get(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/category/admin/all`, { withCredentials: true }),
      ]);

      const [statsRes, usersRes, productsRes, ordersRes, categoriesRes] = results;
      if (statsRes.status === "fulfilled") setStats(statsRes.value.data);
      if (usersRes.status === "fulfilled") setUsers(usersRes.value.data.users || []);
      if (productsRes.status === "fulfilled") setProducts(productsRes.value.data.products || []);
      if (ordersRes.status === "fulfilled") setOrders(ordersRes.value.data.orders || []);
      if (categoriesRes.status === "fulfilled") {
        setCategories(Array.isArray(categoriesRes.value.data) ? categoriesRes.value.data : []);
      }
      results.forEach((result) => {
        if (result.status === "rejected") console.error("Admin dashboard request failed:", result.reason);
      });
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  const saveCategory = async (event) => {
    event.preventDefault();
    const formData = new FormData();
    formData.append("name", categoryForm.name);
    formData.append("description", categoryForm.description);
    formData.append("status", categoryForm.status);
    if (categoryForm.image) formData.append("image", categoryForm.image);

    try {
      if (categoryForm.id) {
        await axios.put(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/category/${categoryForm.id}`, formData, { withCredentials: true });
      } else {
        await axios.post(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/category`, formData, { withCredentials: true });
      }
      setCategoryForm({ id: null, name: "", description: "", status: "active", image: null });
      await fetchDashboardData();
    } catch (error) {
      alert(error.response?.data?.error || "Could not save category");
    }
  };

  const toggleCategory = async (category) => {
    try {
      await axios.patch(
        `${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/category/${category.id}/status`,
        { status: category.status === "active" ? "inactive" : "active" },
        { withCredentials: true }
      );
      await fetchDashboardData();
    } catch (error) {
      alert(error.response?.data?.error || "Could not update category");
    }
  };

  const deleteCategory = async (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return;
    try {
      await axios.delete(`${import.meta.env.VITE_API_URL || "https://rewear-iefk.onrender.com"}/api/category/${category.id}`, { withCredentials: true });
      await fetchDashboardData();
    } catch (error) {
      alert(error.response?.data?.error || "Could not delete category");
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      navigate("/login", { replace: true });
    }
  };

  const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN")}`;

  const filteredUsers = useMemo(() => {
    const term = tableSearch.toLowerCase();
    return users.filter((item) =>
      [item.id, item.username, item.email, item.role].some((value) =>
        String(value ?? "").toLowerCase().includes(term)
      )
    );
  }, [users, tableSearch]);

  const filteredProducts = useMemo(() => {
    const term = tableSearch.toLowerCase();
    return products.filter((item) =>
      [item.id, item.p_name, item.category, item.status].some((value) =>
        String(value ?? "").toLowerCase().includes(term)
      )
    );
  }, [products, tableSearch]);

  const filteredOrders = useMemo(() => {
    const term = tableSearch.toLowerCase();
    return orders.filter((item) =>
      [item.id, item.p_name, item.buyer_name, item.status, item.payment_method].some((value) =>
        String(value ?? "").toLowerCase().includes(term)
      )
    );
  }, [orders, tableSearch]);

  const filteredCategories = useMemo(() => {
    const term = tableSearch.toLowerCase();
    return categories.filter((item) =>
      [item.id, item.name, item.description, item.status].some((value) =>
        String(value ?? "").toLowerCase().includes(term)
      )
    );
  }, [categories, tableSearch]);

  const statusCounts = ["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"].map((status) => ({
    status,
    count: orders.filter((order) => order.status === status).length,
  }));

  const selectTab = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const currentTab = tabs.find((tab) => tab.id === activeTab);

  return (
    <div className="admin-dashboard">
      {sidebarOpen && (
        <button className="admin-sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`admin-sidebar ${sidebarOpen ? "admin-sidebar--open" : ""}`}>
        <div className="admin-brand">
          <div className="admin-brand-mark">R</div>
          <div>
            <strong>ReWear</strong>
            <span>Admin workspace</span>
          </div>
          <button className="admin-sidebar-close" type="button" onClick={() => setSidebarOpen(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <nav className="admin-nav" aria-label="Admin navigation">
          <p className="admin-nav-label">Workspace</p>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                type="button"
                key={tab.id}
                className={`admin-nav-item ${activeTab === tab.id ? "admin-nav-item--active" : ""}`}
                onClick={() => selectTab(tab.id)}
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-account">
            <div className="admin-avatar">{(user?.username || "A").charAt(0).toUpperCase()}</div>
            <div>
              <strong>{user?.username || "Administrator"}</strong>
              <span>Administrator</span>
            </div>
          </div>
          <button type="button" className="admin-logout" onClick={handleLogout}>
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <button className="admin-menu-button" type="button" onClick={() => setSidebarOpen(true)} aria-label="Open navigation">
            <Menu size={20} />
          </button>
          <div className="admin-topbar-title">
            <span>{currentTab?.label}</span>
            <small>ReWear administration</small>
          </div>
          <div className="admin-topbar-actions">
            <button className="admin-icon-button" type="button" aria-label="Notifications">
              <Bell size={19} />
            </button>
            <button className="admin-profile-button" type="button">
              <div className="admin-avatar admin-avatar--small">{(user?.username || "A").charAt(0).toUpperCase()}</div>
              <span>{user?.username || "Admin"}</span>
              <ChevronDown size={16} />
            </button>
          </div>
        </header>

        <div className="admin-content">
          {loading ? (
            <AdminLoading />
          ) : (
            <>
              {activeTab === "dashboard" && (
                <DashboardView
                  stats={stats}
                  formatCurrency={formatCurrency}
                  statusCounts={statusCounts}
                  orders={orders}
                />
              )}
              {activeTab === "users" && (
                <TableView
                  title="Users"
                  description="Manage customer accounts and marketplace access."
                  search={tableSearch}
                  setSearch={setTableSearch}
                  count={filteredUsers.length}
                >
                  <AdminTable headers={["ID", "Customer", "Email", "Role"]}>
                    {filteredUsers.map((item) => (
                      <tr key={item.id}>
                        <td>#{item.id}</td>
                        <td>
                          <div className="admin-person">
                            <div className="admin-person-avatar">{String(item.username || "U").charAt(0).toUpperCase()}</div>
                            <strong>{item.username}</strong>
                          </div>
                        </td>
                        <td>{item.email}</td>
                        <td><StatusBadge tone={item.role === "admin" ? "sage" : "neutral"}>{item.role}</StatusBadge></td>
                      </tr>
                    ))}
                  </AdminTable>
                </TableView>
              )}
              {activeTab === "products" && (
                <TableView title="Products" description="Review marketplace listings and availability." search={tableSearch} setSearch={setTableSearch} count={filteredProducts.length}>
                  <AdminTable headers={["ID", "Product", "Category", "Price", "Status"]}>
                    {filteredProducts.map((item) => (
                      <tr key={item.id}>
                        <td>#{item.id}</td>
                        <td><strong>{item.p_name}</strong></td>
                        <td>{item.category || "—"}</td>
                        <td>{formatCurrency(item.price)}</td>
                        <td><StatusBadge tone={item.status === "sold" ? "warning" : "success"}>{item.status}</StatusBadge></td>
                      </tr>
                    ))}
                  </AdminTable>
                </TableView>
              )}
              {activeTab === "orders" && (
                <TableView title="Orders" description="Track fulfillment and payment status." search={tableSearch} setSearch={setTableSearch} count={filteredOrders.length}>
                  <AdminTable headers={["Order", "Product", "Buyer", "Status", "Amount"]}>
                    {filteredOrders.map((item) => (
                      <tr key={item.id}>
                        <td>#{item.id}</td>
                        <td><strong>{item.p_name}</strong></td>
                        <td>{item.buyer_name || "—"}</td>
                        <td><StatusBadge tone={item.status === "Delivered" ? "success" : item.status === "Cancelled" ? "error" : "warning"}>{item.status}</StatusBadge></td>
                        <td>{formatCurrency(item.amount)}</td>
                      </tr>
                    ))}
                  </AdminTable>
                </TableView>
              )}
              {activeTab === "payments" && (
                <TableView title="Payments" description="Payment transactions associated with delivered orders." search={tableSearch} setSearch={setTableSearch} count={orders.filter((item) => item.status === "Delivered").length}>
                  <AdminTable headers={["Order", "Method", "Amount", "Status"]}>
                    {orders.filter((item) => item.status === "Delivered").map((item) => (
                      <tr key={item.id}>
                        <td>#{item.id}</td>
                        <td>{item.payment_method || "—"}</td>
                        <td>{formatCurrency(item.amount)}</td>
                        <td><StatusBadge tone="success">Delivered</StatusBadge></td>
                      </tr>
                    ))}
                  </AdminTable>
                </TableView>
              )}
              {activeTab === "categories" && (
                <CategoryView
                  categories={filteredCategories}
                  categoryForm={categoryForm}
                  setCategoryForm={setCategoryForm}
                  saveCategory={saveCategory}
                  toggleCategory={toggleCategory}
                  deleteCategory={deleteCategory}
                  search={tableSearch}
                  setSearch={setTableSearch}
                />
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

const AdminLoading = () => (
  <div className="admin-loading" aria-label="Loading dashboard">
    <div className="admin-skeleton admin-skeleton--heading" />
    <div className="admin-stat-grid">
      {[0, 1, 2, 3].map((item) => <div className="admin-skeleton admin-skeleton--stat" key={item} />)}
    </div>
    <div className="admin-skeleton admin-skeleton--chart" />
  </div>
);

const StatusBadge = ({ children, tone = "neutral" }) => (
  <span className={`admin-status admin-status--${tone}`}>{children}</span>
);

const StatCard = ({ title, value, icon, accent }) => (
  <article className="admin-stat-card">
    <div className={`admin-stat-icon ${accent || ""}`}>{React.createElement(icon, { size: 20, strokeWidth: 1.8 })}</div>
    <div>
      <p>{title}</p>
      <strong>{value}</strong>
    </div>
  </article>
);

const DashboardView = ({ stats, formatCurrency, statusCounts, orders }) => {
  const maxCount = Math.max(...statusCounts.map((item) => item.count), 1);
  return (
    <div className="admin-dashboard-view">
      <section className="admin-welcome">
        <div>
          <p className="admin-eyebrow">Marketplace overview</p>
          <h1>Good morning, Admin</h1>
          <p>Here is what is happening across ReWear today.</p>
        </div>
        <div className="admin-welcome-date">Marketplace live</div>
      </section>

      <section className="admin-stat-grid">
        <StatCard title="Total users" value={stats.totalUsers} icon={Users} accent="admin-stat-icon--green" />
        <StatCard title="Total products" value={stats.totalProducts} icon={Package} accent="admin-stat-icon--sage" />
        <StatCard title="Sold products" value={stats.soldProducts} icon={CheckCircle2} accent="admin-stat-icon--muted" />
        <StatCard title="Revenue" value={formatCurrency(stats.revenue)} icon={CircleDollarSign} accent="admin-stat-icon--beige" />
      </section>

      <section className="admin-overview-grid">
        <article className="admin-panel admin-order-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="admin-eyebrow">Fulfillment</p>
              <h2>Order activity</h2>
            </div>
            <StatusBadge tone="sage">{orders.length} total</StatusBadge>
          </div>
          <div className="admin-bar-chart" aria-label="Orders by status">
            {statusCounts.map((item) => (
              <div className="admin-bar-column" key={item.status}>
                <div className="admin-bar-track">
                  <div
                    className={`admin-bar admin-bar--${item.status.toLowerCase()}`}
                    style={{ height: `${Math.max((item.count / maxCount) * 100, item.count ? 12 : 3)}%` }}
                  />
                </div>
                <span>{item.status}</span>
                <strong>{item.count}</strong>
              </div>
            ))}
          </div>
        </article>

        <article className="admin-panel admin-summary-panel">
          <div className="admin-panel-heading">
            <div>
              <p className="admin-eyebrow">Operations</p>
              <h2>Marketplace summary</h2>
            </div>
          </div>
          <div className="admin-summary-list">
            <SummaryRow label="Pending orders" value={stats.pendingOrders} />
            <SummaryRow label="Sold listings" value={stats.soldProducts} />
            <SummaryRow label="Active listings" value={Math.max(Number(stats.totalProducts || 0) - Number(stats.soldProducts || 0), 0)} />
          </div>
        </article>
      </section>
    </div>
  );
};

const SummaryRow = ({ label, value }) => (
  <div className="admin-summary-row">
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

const TableView = ({ title, description, search, setSearch, count, children }) => (
  <section className="admin-table-page">
    <div className="admin-page-heading">
      <div>
        <p className="admin-eyebrow">Management</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
    <div className="admin-panel admin-table-panel">
      <div className="admin-table-toolbar">
        <div className="admin-search">
          <Search size={18} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${title.toLowerCase()}...`} />
        </div>
        <span>{count} records</span>
      </div>
      {count ? children : (
        <div className="admin-empty-state">
          <ShoppingBag size={28} />
          <strong>No matching records</strong>
          <p>Try changing your search or check back later.</p>
        </div>
      )}
    </div>
  </section>
);

const AdminTable = ({ headers, children }) => (
  <div className="admin-table-scroll">
    <table className="admin-table">
      <thead>
        <tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  </div>
);

const CategoryView = ({ categories, categoryForm, setCategoryForm, saveCategory, toggleCategory, deleteCategory, search, setSearch }) => (
  <section className="admin-category-page">
    <div className="admin-page-heading">
      <div>
        <p className="admin-eyebrow">Catalog</p>
        <h1>Categories</h1>
        <p>Create and maintain marketplace categories.</p>
      </div>
    </div>

    <div className="admin-category-layout">
      <form className="admin-panel admin-category-form" onSubmit={saveCategory}>
        <h2>{categoryForm.id ? "Edit category" : "Add category"}</h2>
        <label>
          Name
          <input
            value={categoryForm.name}
            onChange={(event) => setCategoryForm((current) => ({ ...current, name: event.target.value }))}
            required
          />
        </label>
        <label>
          Description
          <textarea
            value={categoryForm.description}
            onChange={(event) => setCategoryForm((current) => ({ ...current, description: event.target.value }))}
            rows="4"
          />
        </label>
        <label>
          Image
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => setCategoryForm((current) => ({ ...current, image: event.target.files?.[0] || null }))}
          />
        </label>
        <button className="admin-primary-button" type="submit">
          {categoryForm.id ? "Update category" : "Add category"}
        </button>
        {categoryForm.id && (
          <button
            type="button"
            className="admin-secondary-button"
            onClick={() => setCategoryForm({ id: null, name: "", description: "", status: "active", image: null })}
          >
            Cancel editing
          </button>
        )}
      </form>

      <div className="admin-panel admin-category-list">
        <div className="admin-table-toolbar">
          <div className="admin-search">
            <Search size={18} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search categories..." />
          </div>
          <span>{categories.length} records</span>
        </div>
        {categories.length ? (
          <div className="admin-category-grid">
            {categories.map((category) => (
              <article className="admin-category-card" key={category.id}>
                <div className="admin-category-card-title">
                  <strong>{category.name}</strong>
                  <StatusBadge tone={category.status === "active" ? "success" : "neutral"}>{category.status}</StatusBadge>
                </div>
                <p>{category.description || "No description provided."}</p>
                <div className="admin-category-actions">
                  <button
                    type="button"
                    onClick={() => setCategoryForm({
                      id: category.id,
                      name: category.name,
                      description: category.description || "",
                      status: category.status,
                      image: null,
                    })}
                  >
                    Edit
                  </button>
                  <button type="button" onClick={() => toggleCategory(category)}>
                    {category.status === "active" ? "Deactivate" : "Activate"}
                  </button>
                  <button type="button" className="admin-danger-action" onClick={() => deleteCategory(category)}>Delete</button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="admin-empty-state">
            <Tags size={28} />
            <strong>No categories found</strong>
            <p>Add a category or try another search.</p>
          </div>
        )}
      </div>
    </div>
  </section>
);

export default AdminDashboard;
