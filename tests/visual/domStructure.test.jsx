import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { POSProvider, usePOS } from '../../src/context/POSContext';
import { SettingsView } from '../../src/views/SettingsView';
import { MakeSaleView } from '../../src/views/MakeSaleView';

describe('Visual Structure & DOM Regression Tests', () => {
  it('SettingsView matches full-width executive workspace DOM hierarchy', () => {
    const { container } = render(
      <POSProvider>
        <SettingsView />
      </POSProvider>
    );

    const profileGrid = container.querySelector('.settings-profile-grid');
    expect(profileGrid).not.toBeNull();

    const sectionCards = container.querySelectorAll('.settings-section-card');
    expect(sectionCards.length).toBe(2);

    const footerActions = container.querySelector('.settings-actions-footer');
    expect(footerActions).not.toBeNull();
  });

  it('MakeSaleView renders high-density cart table structure and payment panel', () => {
    const { container } = render(
      <POSProvider>
        <MakeSaleView />
      </POSProvider>
    );

    const searchCard = container.querySelector('.pos-search-header-card');
    expect(searchCard).not.toBeNull();

    const cartPanel = container.querySelector('.cart-table-panel');
    expect(cartPanel).not.toBeNull();

    const checkoutPanel = container.querySelector('.checkout-summary-panel');
    expect(checkoutPanel).not.toBeNull();

    expect(checkoutPanel.querySelector('.checkout-panel-header')).not.toBeNull();
    expect(checkoutPanel.querySelector('.checkout-panel-body')).not.toBeNull();
    const checkoutFooter = checkoutPanel.querySelector('.checkout-panel-footer');
    expect(checkoutFooter).not.toBeNull();
    expect(checkoutFooter.querySelector('.btn-checkout-primary')).not.toBeNull();

    const paymentOptions = container.querySelectorAll('.payment-option-card');
    expect(paymentOptions.length).toBe(3);
  });

  it('MakeSaleView toggles Price Discount presets and auto-collapses when a return item is active', () => {
    const SeedArticle = () => {
      const { addProduct } = usePOS();
      const seeded = React.useRef(false);
      React.useEffect(() => {
        if (!seeded.current) {
          seeded.current = true;
          addProduct({
            barcode: 'RET-TEST-01',
            fabricMaterial: 'Oxford Shirt',
            retailPrice: 3200,
            stock: 10,
          });
        }
      }, []);
      return null;
    };

    const { container } = render(
      <POSProvider>
        <SeedArticle />
        <MakeSaleView />
      </POSProvider>
    );

    // Normal cart: Price Discount starts expanded
    expect(container.querySelector('.discount-pills-row')).not.toBeNull();
    const toggleBtn = screen.getByRole('button', { name: /Toggle Price Discount options/i });
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');

    // Manual collapse and re-expand
    fireEvent.click(toggleBtn);
    expect(container.querySelector('.discount-pills-row')).toBeNull();
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggleBtn);
    expect(container.querySelector('.discount-pills-row')).not.toBeNull();
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');

    // Add item via barcode search and toggle it to RETURN -> Price Discount auto-collapses
    const barcodeInput = screen.getByPlaceholderText(/Scan barcode gun or search/i);
    fireEvent.change(barcodeInput, { target: { value: 'RET-TEST-01' } });
    fireEvent.submit(barcodeInput.closest('form'));

    const modeBtn = screen.getByRole('button', { name: /^SALE$/i });
    fireEvent.click(modeBtn);

    expect(container.querySelector('.whole-discount-box.is-collapsed')).not.toBeNull();
    expect(container.querySelector('.discount-pills-row')).toBeNull();
    expect(container.querySelector('.checkout-panel-footer .btn-checkout-primary')).not.toBeNull();
  });
});
