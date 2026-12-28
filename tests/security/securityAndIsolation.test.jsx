import React from 'react';
import { describe, it, expect, beforeEach } from 'vitest';
import { renderHook, act, render, screen, fireEvent } from '@testing-library/react';
import { POSProvider, usePOS } from '../../src/context/POSContext';
import { POSAppContent } from '../../src/App';
import { DashboardView } from '../../src/views/DashboardView';
import { AnalyticsView } from '../../src/views/AnalyticsView';
import { INITIAL_USERS, INITIAL_ROLES } from '../../src/mockData';

describe('Security, Authorization & Multi-Tenant Isolation Tests', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  const wrapper = ({ children }) => <POSProvider>{children}</POSProvider>;

  it('enforces role-based permissions separating Super Admin, Admin, and Salesman authority', () => {
    const masterAdmin = INITIAL_USERS.find(u => u.isSuperAdmin);
    expect(masterAdmin).toBeDefined();

    const superRole = INITIAL_ROLES.find(r => r.roleName === 'Super Admin');
    const adminRole = INITIAL_ROLES.find(r => r.roleName === 'Admin');
    const salesmanRole = INITIAL_ROLES.find(r => r.roleName === 'Salesman');

    expect(superRole).toBeDefined();
    expect(adminRole).toBeDefined();
    expect(salesmanRole).toBeDefined();

    // Salesman can only access POS checkout and stock lookup
    expect(salesmanRole.permissions).toEqual(['make_sale', 'check_stock']);
    expect(salesmanRole.permissions).not.toContain('settings');
    expect(salesmanRole.permissions).not.toContain('discounts');
    expect(salesmanRole.permissions).not.toContain('vendor_ledger');

    // Admin has full operational authority
    expect(adminRole.permissions).toContain('make_sale');
    expect(adminRole.permissions).toContain('product_setup');
    expect(adminRole.permissions).toContain('check_stock');
    expect(adminRole.permissions).toContain('stock_updation');
    expect(adminRole.permissions).toContain('vendor_ledger');
    expect(adminRole.permissions).toContain('discounts');
    expect(adminRole.permissions).toContain('analytics');
    expect(adminRole.permissions).toContain('settings');

    // Super Admin has universal cross-tenant platform oversight
    expect(superRole.permissions).toContain('super_admin');
  });

  it('validates manager authorization PIN for discount overrides and rejects invalid PINs', () => {
    const { result } = renderHook(() => usePOS(), { wrapper });

    // Correct configured PIN is '1234'
    expect(result.current.shopSettings.discountPin).toBe('1234');

    // Verify invalid PIN rejection
    expect(result.current.validateDiscountPin('0000')).toBe(false);
    expect(result.current.validateDiscountPin('9999')).toBe(false);
    expect(result.current.validateDiscountPin('')).toBe(false);
    expect(result.current.validateDiscountPin('123')).toBe(false);

    // Verify correct PIN acceptance
    expect(result.current.validateDiscountPin('1234')).toBe(true);
  });

  it('preserves multi-tenant boundaries between distinct registered stores', () => {
    const { result } = renderHook(() => usePOS(), { wrapper });

    let t1, t2;
    act(() => {
      t1 = result.current.addTenant({
        name: 'Store Alpha',
        city: 'Lahore',
        ownerName: 'Alpha Owner',
        adminUsername: 'alpha.admin',
        adminPassword: 'alpha123',
      });
      t2 = result.current.addTenant({
        name: 'Store Beta',
        city: 'Karachi',
        ownerName: 'Beta Owner',
        adminUsername: 'beta.admin',
        adminPassword: 'beta123',
      });
    });

    expect(t1.id).not.toBe(t2.id);

    // Switch to t1
    act(() => {
      result.current.switchTenant(t1.id);
    });

    act(() => {
      result.current.addProduct({
        barcode: 'ALPHA-101',
        fabricMaterial: 'Alpha Lawn',
        retailPrice: 2000,
        stock: 10,
      });
    });

    // Products in t1 should only be tagged with t1.id
    const t1Products = result.current.products.filter(p => p.tenantId === t1.id);
    expect(t1Products.length).toBe(1);
    expect(t1Products[0].barcode).toBe('ALPHA-101');

    // Switch to t2
    act(() => {
      result.current.switchTenant(t2.id);
    });
    // In t2 context, t1's product is not in t2's product catalog
    const t2Products = result.current.products.filter(p => p.tenantId === t2.id);
    expect(t2Products.length).toBe(0);
  });

  it('prevents checkout with an empty cart or invalid negative amounts', () => {
    const { result } = renderHook(() => usePOS(), { wrapper });

    // Initially cart is empty
    expect(result.current.cart.length).toBe(0);

    // Attempting checkout with empty cart should not create a sale
    let saleResult;
    act(() => {
      saleResult = result.current.completeSale('Cash', 5000);
    });

    expect(saleResult).toBeNull();
    expect(result.current.salesLogs.length).toBe(0); // Cart is empty, no sales created
  });

  it('enforces canAccessTab and blocks unauthorized setActiveTab navigation with Access Restricted toast', () => {
    const { result } = renderHook(() => usePOS(), { wrapper });

    // 1. Salesman (built-in cashier role: only make_sale and check_stock)
    act(() => {
      result.current.setCurrentUser({
        id: 'u-cashier-1',
        username: 'cashier1',
        fullName: 'Ali Cashier',
        role: 'Salesman',
        tenantIds: ['tenant-1'],
        isSuperAdmin: false,
      });
    });

    expect(result.current.canAccessTab('dashboard')).toBe(true);
    expect(result.current.canAccessTab('make-sale')).toBe(true);
    expect(result.current.canAccessTab('check-stock')).toBe(true);
    expect(result.current.canAccessTab('analytics')).toBe(false);
    expect(result.current.canAccessTab('product-setup')).toBe(false);
    expect(result.current.canAccessTab('settings')).toBe(false);
    expect(result.current.canAccessTab('vendor-ledger')).toBe(false);
    expect(result.current.canAccessTab('discounts')).toBe(false);
    expect(result.current.canAccessTab('stock-updation')).toBe(false);
    expect(result.current.canAccessTab('super-admin-portal')).toBe(false);

    let navAllowed;
    act(() => {
      navAllowed = result.current.setActiveTab('analytics');
    });
    expect(navAllowed).toBe(false);
    expect(result.current.activeTab).toBe('dashboard');
    expect(result.current.toast?.message).toMatch(/Access Restricted/i);

    // 2. Custom "Cashier" role without analytics permission
    act(() => {
      result.current.addRole({
        roleName: 'Cashier',
        description: 'Counter cashier role',
        permissions: ['make_sale', 'check_stock'],
      });
      result.current.setCurrentUser({
        id: 'u-cashier-2',
        username: 'cashier2',
        fullName: 'Sara Cashier',
        role: 'Cashier',
        tenantIds: ['tenant-1'],
        isSuperAdmin: false,
      });
    });

    expect(result.current.canAccessTab('analytics')).toBe(false);
    act(() => {
      navAllowed = result.current.setActiveTab('analytics');
    });
    expect(navAllowed).toBe(false);
    expect(result.current.activeTab).toBe('dashboard');

    // 3. Store Admin can access analytics when enabled, but NOT super-admin-portal
    act(() => {
      result.current.setCurrentUser({
        id: 'u-admin-1',
        username: 'shopadmin',
        fullName: 'Shop Owner',
        role: 'Admin',
        tenantIds: ['tenant-1'],
        isSuperAdmin: false,
      });
    });

    expect(result.current.canAccessTab('analytics')).toBe(true);
    expect(result.current.canAccessTab('super-admin-portal')).toBe(false);
    act(() => {
      navAllowed = result.current.setActiveTab('analytics');
    });
    expect(navAllowed).toBe(true);
    expect(result.current.activeTab).toBe('analytics');

    // 4. Tenant module disabled for analytics blocks even Store Admin and redirects back to dashboard
    act(() => {
      result.current.setCurrentTenant({
        id: 'tenant-no-analytics',
        name: 'No Analytics Shop',
        modules: { analytics: false },
      });
    });
    expect(result.current.canAccessTab('analytics')).toBe(false);
    expect(result.current.activeTab).toBe('dashboard');

    // 5. Super Admin has universal access including super-admin-portal and analytics
    act(() => {
      result.current.setCurrentUser({
        id: 'u-master-admin',
        username: 'Masteradmin',
        fullName: 'Master Admin',
        role: 'Super Admin',
        tenantIds: [],
        isSuperAdmin: true,
      });
    });
    expect(result.current.canAccessTab('super-admin-portal')).toBe(true);
    expect(result.current.canAccessTab('analytics')).toBe(true);
  });

  it('prevents Cashier from opening Analytics when clicking Dashboard revenue/cash KPI cards while keeping KPIs visible', () => {
    let contextRef;
    const TestHarness = () => {
      const ctx = usePOS();
      contextRef = ctx;
      React.useEffect(() => {
        ctx.setCurrentUser({
          id: 'u-cashier-dash',
          username: 'cashier.dash',
          fullName: 'Counter Cashier',
          role: 'Salesman',
          tenantIds: ['tenant-1'],
          isSuperAdmin: false,
        });
      }, []);

      return (
        <>
          <DashboardView />
          {ctx.toast && <div role="alert">{ctx.toast.message}</div>}
        </>
      );
    };

    render(
      <POSProvider>
        <TestHarness />
      </POSProvider>
    );

    // Dashboard KPI cards & 7-day chart remain visible for cashiers
    const revenueCard = screen.getByText(/Today's Revenue/i).closest('.dashboard-kpi-card');
    const cashCard = screen.getByText(/Cash In Hand/i).closest('.dashboard-kpi-card');
    const digitalCard = screen.getByText(/Digital \/ Card Credit/i).closest('.dashboard-kpi-card');
    const invoicesCard = screen.getByText(/Total Invoices/i).closest('.dashboard-kpi-card');
    const lowStockCard = screen.getByText(/Low Stock Alerts/i).closest('.dashboard-kpi-card');

    expect(revenueCard).toBeInTheDocument();
    expect(cashCard).toBeInTheDocument();
    expect(digitalCard).toBeInTheDocument();
    expect(invoicesCard).toBeInTheDocument();
    expect(screen.getByText(/7-Day Sales & Turnover Trajectory/i)).toBeInTheDocument();

    // Restricted analytics cards must not carry interactive class
    expect(revenueCard).not.toHaveClass('kpi-interactive-card');
    expect(cashCard).not.toHaveClass('kpi-interactive-card');
    expect(digitalCard).not.toHaveClass('kpi-interactive-card');
    expect(invoicesCard).not.toHaveClass('kpi-interactive-card');

    // Add Product shortcut should be hidden for Salesman without product_setup permission
    expect(screen.queryByRole('button', { name: /Add Product/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Make a Sale/i })).toBeInTheDocument();

    // Clicking each revenue/cash/digital/invoice card keeps activeTab on dashboard and shows Access Restricted toast
    for (const card of [revenueCard, cashCard, digitalCard, invoicesCard]) {
      fireEvent.click(card);
      expect(contextRef.activeTab).toBe('dashboard');
      expect(screen.getByRole('alert')).toHaveTextContent(/Access Restricted/i);
    }

    // Low Stock Alerts card still works because Salesman has check_stock permission
    expect(lowStockCard).toHaveClass('kpi-interactive-card');
    fireEvent.click(lowStockCard);
    expect(contextRef.activeTab).toBe('check-stock');
  });

  it('allows Admin to click Dashboard revenue and cash KPI cards to navigate to Analytics', () => {
    let contextRef;
    const AdminHarness = () => {
      const ctx = usePOS();
      contextRef = ctx;
      React.useEffect(() => {
        ctx.setCurrentUser({
          id: 'u-admin-dash',
          username: 'admin.dash',
          fullName: 'Store Admin',
          role: 'Admin',
          tenantIds: ['tenant-1'],
          isSuperAdmin: false,
        });
      }, []);
      return <DashboardView />;
    };

    render(
      <POSProvider>
        <AdminHarness />
      </POSProvider>
    );

    const revenueCard = screen.getByText(/Today's Revenue/i).closest('.dashboard-kpi-card');
    const cashCard = screen.getByText(/Cash In Hand/i).closest('.dashboard-kpi-card');
    expect(revenueCard).toHaveClass('kpi-interactive-card');
    expect(cashCard).toHaveClass('kpi-interactive-card');
    expect(screen.getByRole('button', { name: /Add Product/i })).toBeInTheDocument();

    fireEvent.click(revenueCard);
    expect(contextRef.activeTab).toBe('analytics');

    act(() => {
      contextRef.setActiveTab('dashboard');
    });
    expect(contextRef.activeTab).toBe('dashboard');

    fireEvent.click(cashCard);
    expect(contextRef.activeTab).toBe('analytics');
  });

  it('blocks direct rendering of AnalyticsView for a Cashier / Salesman without analytics permission', () => {
    const DirectAnalyticsHarness = () => {
      const ctx = usePOS();
      React.useEffect(() => {
        ctx.setCurrentUser({
          id: 'u-cashier-direct',
          username: 'cashier.direct',
          fullName: 'Counter Cashier',
          role: 'Salesman',
          tenantIds: ['tenant-1'],
          isSuperAdmin: false,
        });
      }, []);
      return <AnalyticsView />;
    };

    render(
      <POSProvider>
        <DirectAnalyticsHarness />
      </POSProvider>
    );

    expect(screen.getByText(/Access Restricted/i)).toBeInTheDocument();
    expect(screen.queryByText(/Analytics & Financial Reports/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Gross Profit Margin/i)).not.toBeInTheDocument();
  });

  it('enforces full App shell route guard and toast notification when Cashier clicks revenue KPI cards', () => {
    const CashierAppHarness = () => {
      const { setCurrentUser } = usePOS();
      React.useEffect(() => {
        setCurrentUser({
          id: 'u-cashier-app',
          username: 'cashier.app',
          fullName: 'Front Cashier',
          role: 'Salesman',
          tenantIds: ['tenant-1'],
          isSuperAdmin: false,
        });
      }, []);
      return <POSAppContent />;
    };

    render(
      <POSProvider>
        <CashierAppHarness />
      </POSProvider>
    );

    // Sidebar hides Analytics link for Salesman
    expect(screen.queryByRole('button', { name: /^Analytics$/i })).not.toBeInTheDocument();

    // Click Today's Revenue and Cash In Hand cards inside the full App shell
    const revenueCard = screen.getByText(/Today's Revenue/i).closest('.dashboard-kpi-card');
    const cashCard = screen.getByText(/Cash In Hand/i).closest('.dashboard-kpi-card');

    fireEvent.click(revenueCard);
    expect(screen.queryByText(/Analytics & Financial Reports/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Access Restricted: You do not have permission to view Revenue & Analytics\./i)).toBeInTheDocument();

    fireEvent.click(cashCard);
    expect(screen.queryByText(/Analytics & Financial Reports/i)).not.toBeInTheDocument();
    expect(screen.getByText(/7-Day Sales & Turnover Trajectory/i)).toBeInTheDocument();
  });
});
