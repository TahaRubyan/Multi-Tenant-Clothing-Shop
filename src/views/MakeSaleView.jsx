import React, { useState, useEffect, useRef } from "react";
import { usePOS } from "../context/POSContext";
import confetti from "canvas-confetti";
import {
  printThermalReceipt,
  formatConciseArticle,
  triggerCashDrawerKick,
} from "../utils/printUtils";
import { ModalPortal } from "../components/ModalPortal";
import {
  Search,
  Barcode,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  Printer,
  CreditCard,
  Banknote,
  Smartphone,
  Tag,
  X,
  Scissors,
  Check,
  Percent,
  Shirt,
  Sparkles,
  ShieldCheck,
  Lock,
  Package,
  ShoppingBag,
  HelpCircle,
  ArrowRight,
  Eye,
  EyeOff,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export const MakeSaleView = () => {
  const {
    products,
    cart,
    addToCart,
    updateCartQty,
    toggleCartReturn,
    setItemDiscount,
    setItemDiscountPercent,
    removeFromCart,
    clearCart,
    wholeSaleDiscountPercent,
    setWholeSaleDiscountPercent,
    wholeSaleDiscountAmount,
    setWholeSaleDiscountAmount,
    wholeSaleDiscountMode,
    setWholeSaleDiscountMode,
    setWholeSaleDiscount,
    completeSale,
    getActiveStorewideDiscount,
    shopSettings,
    printerSettings,
    showToast,
    salesLogs,
    addReturnItemToCart,
    currentUser,
  } = usePOS();

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [amountReceived, setAmountReceived] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash"); // 'Cash' | 'Card' | 'Mobile Banking'
  const [completedSaleData, setCompletedSaleData] = useState(null);

  // Stealth PIN Protection State for Both Item & Whole Bill Discounts
  const [isDiscountPinUnlocked, setIsDiscountPinUnlocked] = useState(false);
  const [showPinPromptModal, setShowPinPromptModal] = useState(false);
  const [enteredPin, setEnteredPin] = useState("");
  const [pendingDiscountAction, setPendingDiscountAction] = useState(null); // { type: 'bill', val } or { type: 'item', cartItemId, val, isReturn }
  const [pinError, setPinError] = useState("");
  const [showPinPreview, setShowPinPreview] = useState(false);

  // Invoice Return / Exchange Search State
  const [isReturnBarOpen, setIsReturnBarOpen] = useState(false);
  const [returnInvoiceQuery, setReturnInvoiceQuery] = useState("");
  const [showReturnItemsModal, setShowReturnItemsModal] = useState(false);
  const [selectedReturnInvoice, setSelectedReturnInvoice] = useState(null);
  const [isDiscountBoxExpanded, setIsDiscountBoxExpanded] = useState(true);

  const selectedRowRef = useRef(null);
  const searchInputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Flattened searchable items list (Master Products + Variant SKUs)
  const flattenedSearchItems = [];
  products.forEach((p) => {
    const dept = p.department || "Garments";
    if (p.hasVariants && p.variants?.length) {
      p.variants.forEach((v) => {
        flattenedSearchItems.push({
          id: p.id,
          variantId: v.id,
          isVariant: true,
          variant: v,
          product: p,
          department: dept,
          barcode: v.sku,
          masterBarcode: p.barcode,
          fabricMaterial: p.fabricMaterial,
          tagLabel: p.tagLabel || "",
          barcodeKeywords: p.barcodeKeywords || "",
          apparelCategory: p.apparelCategory || "",
          fabricType: p.fabricType || "Garments",
          fabricColor: `${v.color} • Size ${v.size}`,
          retailPrice: v.retailPrice,
          wholesalePrice: v.wholesalePrice,
          stock: v.stock,
          unitType: p.unitType || "Piece",
        });
      });
    } else {
      flattenedSearchItems.push({
        id: p.id,
        isVariant: false,
        variant: null,
        product: p,
        department: dept,
        barcode: p.barcode,
        masterBarcode: p.barcode,
        fabricMaterial: p.fabricMaterial,
        tagLabel: p.tagLabel || "",
        barcodeKeywords: p.barcodeKeywords || "",
        apparelCategory: p.apparelCategory || "",
        fabricType: p.fabricType || "Garments",
        fabricColor: p.fabricColor,
        retailPrice: p.retailPrice,
        wholesalePrice: p.wholesalePrice,
        stock: p.stock,
        unitType: p.unitType || "Suit",
      });
    }
  });

  // Filter by search query (barcode, SKU, product name, color, department, tag label, keywords)
  const searchResults = isSearchFocused
    ? searchQuery.trim()
      ? flattenedSearchItems.filter((item) => {
          const q = searchQuery.toLowerCase();
          return (
            item.barcode.toLowerCase().includes(q) ||
            item.masterBarcode.toLowerCase().includes(q) ||
            item.fabricMaterial.toLowerCase().includes(q) ||
            (item.tagLabel && item.tagLabel.toLowerCase().includes(q)) ||
            (item.barcodeKeywords &&
              item.barcodeKeywords.toLowerCase().includes(q)) ||
            item.fabricType.toLowerCase().includes(q) ||
            item.fabricColor.toLowerCase().includes(q) ||
            item.department.toLowerCase().includes(q) ||
            (item.apparelCategory &&
              item.apparelCategory.toLowerCase().includes(q))
          );
        })
      : flattenedSearchItems
    : [];

  // Scroll active item into view within search dropdown
  useEffect(() => {
    if (selectedRowRef.current) {
      selectedRowRef.current.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [selectedIndex]);

  // Stealth PIN: Request PIN for item discount or bill discount if not unlocked
  const handleItemDiscountChange = (
    cartItemId,
    val,
    isReturn = false,
    mode = "percent",
  ) => {
    if (val === "" || val === 0 || val === "0") {
      setItemDiscount(cartItemId, mode, 0, isReturn);
      return;
    }
    if (isDiscountPinUnlocked) {
      setItemDiscount(cartItemId, mode, val, isReturn);
    } else {
      setPendingDiscountAction({
        type: "item",
        cartItemId,
        val,
        isReturn,
        mode,
      });
      setEnteredPin("");
      setPinError("");
      setShowPinPromptModal(true);
    }
  };

  const handleBillDiscountChange = (val, mode = wholeSaleDiscountMode) => {
    if (val === "" || val === 0 || val === "0") {
      setWholeSaleDiscount(mode, 0);
      return;
    }
    if (isDiscountPinUnlocked) {
      setWholeSaleDiscount(mode, val);
    } else {
      setPendingDiscountAction({ type: "bill", mode, val });
      setEnteredPin("");
      setPinError("");
      setShowPinPromptModal(true);
    }
  };

  const handleVerifyPinSubmit = (e) => {
    e.preventDefault();
    const correctPin = shopSettings?.discountPin || "1234";
    if (enteredPin === correctPin) {
      setIsDiscountPinUnlocked(true);
      if (pendingDiscountAction?.type === "bill") {
        const targetMode = pendingDiscountAction.mode || "percent";
        const defaultVal = targetMode === "rupees" ? "100" : "10";
        setWholeSaleDiscount(
          targetMode,
          pendingDiscountAction.val || defaultVal,
        );
      } else if (pendingDiscountAction?.type === "item") {
        const itemMode = pendingDiscountAction.mode || "percent";
        setItemDiscount(
          pendingDiscountAction.cartItemId,
          itemMode,
          pendingDiscountAction.val || (itemMode === "rupees" ? "50" : "10"),
          pendingDiscountAction.isReturn,
        );
      }
      setShowPinPromptModal(false);
      setEnteredPin("");
      setPinError("");
      setShowPinPreview(false);
      showToast("Manager authorization verified.", "success");
    } else {
      setPinError("Incorrect Manager PIN. Authorization denied.");
    }
  };

  // Direct Invoice Lookup for Return / Exchange
  const handleReturnInvoiceSearch = (e) => {
    if (e) e.preventDefault();
    const q = returnInvoiceQuery.trim().toLowerCase();
    if (!q) {
      showToast(
        "Please enter an invoice number (e.g. INV-2026-9101)",
        "warning",
      );
      return;
    }
    const matched = (salesLogs || []).find(
      (inv) =>
        inv.receiptNumber?.toLowerCase() === q ||
        inv.receiptNumber?.toLowerCase().includes(q),
    );
    if (!matched) {
      showToast(`No invoice found matching "${returnInvoiceQuery}"`, "danger");
      return;
    }
    if (!matched.items || matched.items.length === 0) {
      showToast(`Invoice ${matched.receiptNumber} has no items.`, "warning");
      return;
    }
    if (matched.items.length === 1) {
      addReturnItemToCart(matched.items[0], matched.receiptNumber, {
        subtotal: matched.subtotal,
        storewideDiscount: matched.storewideDiscount,
        wholeSaleDiscount: matched.wholeSaleDiscount,
      });
      showToast(
        `Added returned item from ${matched.receiptNumber} for exchange credit`,
        "success",
      );
      setReturnInvoiceQuery("");
    } else {
      setSelectedReturnInvoice(matched);
      setShowReturnItemsModal(true);
    }
  };

  // Handle clicking outside of search dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target) &&
        searchInputRef.current &&
        !searchInputRef.current.contains(e.target)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Handle ESC key to dismiss receipt preview modal
  useEffect(() => {
    if (!completedSaleData) return;
    const handleReceiptModalEsc = (e) => {
      if (e.key === "Escape") {
        setCompletedSaleData(null);
      }
    };
    window.addEventListener("keydown", handleReceiptModalEsc);
    return () => window.removeEventListener("keydown", handleReceiptModalEsc);
  }, [completedSaleData]);

  // Universal Hardware Barcode Gun Listener (Scans instantly from anywhere on screen)
  useEffect(() => {
    let scanBuffer = "";
    let lastKeyTime = 0;

    const handleGlobalKeyDown = (e) => {
      const activeTag = document.activeElement
        ? document.activeElement.tagName.toLowerCase()
        : "";
      const isInputActive = activeTag === "input" || activeTag === "textarea";
      const isModalOpen = showPinPromptModal || showReturnItemsModal;
      if (isModalOpen) return;

      const currentTime = Date.now();
      const timeDiff = currentTime - lastKeyTime;
      lastKeyTime = currentTime;

      // Printable single characters
      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        // Barcode guns type characters in rapid bursts (< 100ms between keys)
        if (timeDiff < 100 || scanBuffer.length === 0) {
          scanBuffer += e.key;
        } else {
          scanBuffer = e.key;
        }
      } else if (e.key === "Enter") {
        const potentialBarcode = scanBuffer.trim();
        if (potentialBarcode.length >= 3 && timeDiff < 300) {
          const queryLower = potentialBarcode.toLowerCase();
          const cleanQuery = queryLower.replace(/[-\s]/g, "");

          const matchedItem = (flattenedSearchItems || []).find((it) => {
            const b = (it.barcode || "").toLowerCase();
            const mb = (it.masterBarcode || "").toLowerCase();
            const fm = (it.fabricMaterial || "").toLowerCase();
            return (
              b === queryLower ||
              mb === queryLower ||
              fm === queryLower ||
              b.replace(/[-\s]/g, "") === cleanQuery ||
              mb.replace(/[-\s]/g, "") === cleanQuery
            );
          });

          if (matchedItem) {
            e.preventDefault();
            addToCart(matchedItem.product, 1, matchedItem.variant);
            showToast(
              `Scanned: ${matchedItem.product.fabricMaterial} (${matchedItem.variant ? matchedItem.variant.size : "Standard"}) added to cart!`,
              "success",
            );
            setSearchQuery("");
            setIsSearchFocused(false);
            scanBuffer = "";
            return;
          }
        }
        scanBuffer = "";
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [flattenedSearchItems, showPinPromptModal, showReturnItemsModal]);

  const handleKeyDown = (e) => {
    if (!isSearchFocused || searchResults.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev < searchResults.length - 1 ? prev + 1 : 0,
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) =>
        prev > 0 ? prev - 1 : searchResults.length - 1,
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const targetItem = searchResults[selectedIndex] || searchResults[0];
      if (targetItem) {
        addToCart(targetItem.product, 1, targetItem.variant);
        setSearchQuery("");
        setSelectedIndex(0);
        setIsSearchFocused(false);
      }
    } else if (e.key === "Escape") {
      setIsSearchFocused(false);
    }
  };

  const handleBarcodeSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      setIsSearchFocused(true);
      return;
    }

    const queryLower = searchQuery.trim().toLowerCase();
    const cleanQuery = queryLower.replace(/[-\s]/g, "");

    const matchedItem = flattenedSearchItems.find((it) => {
      const b = (it.barcode || "").toLowerCase();
      const mb = (it.masterBarcode || "").toLowerCase();
      const fm = (it.fabricMaterial || "").toLowerCase();
      return (
        b === queryLower ||
        mb === queryLower ||
        fm === queryLower ||
        b.replace(/[-\s]/g, "") === cleanQuery ||
        mb.replace(/[-\s]/g, "") === cleanQuery
      );
    });

    if (matchedItem) {
      addToCart(matchedItem.product, 1, matchedItem.variant);
      setSearchQuery("");
      setSelectedIndex(0);
      setIsSearchFocused(false);
    } else if (searchResults.length > 0) {
      const itemToAdd = searchResults[selectedIndex] || searchResults[0];
      addToCart(itemToAdd.product, 1, itemToAdd.variant);
      setSearchQuery("");
      setSelectedIndex(0);
      setIsSearchFocused(false);
    } else {
      showToast(`No item found matching: "${searchQuery}"`, "danger");
    }
  };

  let cartSubtotal = 0;
  let cartItemDiscountsTotal = 0; // sum of per-item discounts (forward items only)
  let returnCreditTotal = 0; // total value being returned (positive number)
  let newSalesTotal = 0; // total value of forward sale items (positive)

  cart.forEach((i) => {
    const lineVal = i.unitPrice * i.qty - (i.itemDiscount || 0);
    if (i.isReturn) {
      cartSubtotal -= lineVal;
      returnCreditTotal += lineVal;
    } else {
      cartSubtotal += lineVal;
      newSalesTotal += lineVal;
      cartItemDiscountsTotal += i.itemDiscount || 0;
    }
  });

  // Cart mode detection — drives payment panel and checkout behaviour
  const isAllReturns = cart.length > 0 && cart.every((i) => i.isReturn);
  const hasMixedCart =
    cart.some((i) => i.isReturn) && cart.some((i) => !i.isReturn);
  const hasReturnInCart = isAllReturns || hasMixedCart;

  // Auto-collapse whole-bill discount presets whenever a return item enters the cart
  // so Return Credit, Amount Received, Change, and the Exchange/Refund button fit cleanly
  useEffect(() => {
    setIsDiscountBoxExpanded(!hasReturnInCart);
  }, [hasReturnInCart]);

  const activeStorewidePromo = getActiveStorewideDiscount(cartSubtotal);
  const storewideDiscountAmt =
    activeStorewidePromo && cartSubtotal > 0
      ? Math.round(cartSubtotal * (activeStorewidePromo.discountPercent / 100))
      : 0;

  let wholeSaleDiscountAmt = 0;
  let wholeDiscPercentNum = 0;

  if (wholeSaleDiscountMode === "rupees") {
    const flatAmt = Math.max(0, parseFloat(wholeSaleDiscountAmount) || 0);
    wholeSaleDiscountAmt = Math.min(Math.max(0, cartSubtotal), flatAmt);
    wholeDiscPercentNum =
      cartSubtotal > 0
        ? parseFloat(((wholeSaleDiscountAmt / cartSubtotal) * 100).toFixed(1))
        : 0;
  } else {
    wholeDiscPercentNum = parseFloat(wholeSaleDiscountPercent) || 0;
    wholeSaleDiscountAmt = Math.round(
      cartSubtotal * (wholeDiscPercentNum / 100),
    );
  }

  // Raw net (can be negative when returns exceed new sales)
  const rawCartNet = cartSubtotal - storewideDiscountAmt - wholeSaleDiscountAmt;
  // Displayed net total — never negative for UI, but we track refund separately
  const cartNetTotal = Math.max(0, rawCartNet);
  // When rawCartNet < 0 the store owes the customer this amount
  const refundDueToCustomer = rawCartNet < 0 ? Math.abs(rawCartNet) : 0;

  // Cash vs Digital Payment Calculation
  const isCash = paymentMethod === "Cash";
  const amountRecNum =
    amountReceived !== "" ? parseFloat(amountReceived) || 0 : cartNetTotal;
  const changeReturned =
    isCash && amountReceived !== ""
      ? Math.max(0, amountRecNum - cartNetTotal)
      : 0;

  const handleCheckout = () => {
    if (cart.length === 0) {
      showToast("Cart is empty", "warning");
      return;
    }

    // PURE RETURN / CASH REFUND MODE
    if (isAllReturns) {
      const enteredRefund = String(amountReceived || "").trim();
      if (!enteredRefund || parseFloat(enteredRefund) <= 0) {
        showToast(
          "Enter the refund amount you are giving back to the customer.",
          "warning",
        );
        return;
      }
      // Pass the refund amount as amountReceived so it appears on the receipt.
      // completeSale stores it in amountReceived and sets changeReturned = 0
      // since netTotal = 0 on a pure-return cart.
      const saleResult = completeSale(paymentMethod, parseFloat(enteredRefund));
      if (saleResult) {
        showToast(
          `Refund processed — Rs. ${parseFloat(enteredRefund).toLocaleString()} returned to customer.`,
          "success",
        );
        setAmountReceived("");
        setIsDiscountPinUnlocked(false);
        setCompletedSaleData(saleResult);
      }
      return;
    }

    // MIXED CART — returns exceed new sales — store gives cash back
    if (refundDueToCustomer > 0) {
      // Pass refundDueToCustomer as the 3rd arg (refundGiven) so it is
      // stored on the invoice and visible in dashboard/settlement/analytics.
      const saleResult = completeSale(paymentMethod, 0, refundDueToCustomer);
      if (saleResult) {
        showToast(
          `Exchange complete — refund Rs. ${refundDueToCustomer.toLocaleString()} to customer.`,
          "success",
        );
        setAmountReceived("");
        setIsDiscountPinUnlocked(false);
        setCompletedSaleData(saleResult);
      }
      return;
    }

    // NORMAL CHECKOUT (cartNetTotal >= 0, customer pays)
    if (isCash) {
      const enteredAmt = String(amountReceived || "").trim();
      if (!enteredAmt || parseFloat(enteredAmt) <= 0) {
        showToast(
          "Cash Received is required. Please enter amount received from customer.",
          "warning",
        );
        return;
      }
      if (parseFloat(enteredAmt) < cartNetTotal) {
        showToast(
          `Insufficient cash: Received Rs. ${parseFloat(enteredAmt).toLocaleString()} is less than Net Total Rs. ${cartNetTotal.toLocaleString()}`,
          "danger",
        );
        return;
      }
    }

    const effectiveAmountRec = isCash
      ? parseFloat(amountReceived) || 0
      : cartNetTotal;
    const saleResult = completeSale(paymentMethod, effectiveAmountRec);
    if (saleResult) {
      try {
        confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
      } catch (_) {}
      const isAutoPrint = printerSettings?.autoPrintReceipt !== false;
      if (isAutoPrint) {
        printThermalReceipt(saleResult, shopSettings, {
          silent: true,
          type: "receipt",
        });
      } else if (isCash) {
        triggerCashDrawerKick(shopSettings).catch(() => {});
      }
      showToast(`Sale #${saleResult.receiptNumber} recorded!`, "success");
      setAmountReceived("");
      setIsDiscountPinUnlocked(false);
      setCompletedSaleData(saleResult);
    }
  };

  return (
    <div className="view-container make-sale-full-view">
      {/* TOP: Universal Barcode Gun & Catalog Search */}
      <div className="pos-search-header-card glass-card">
        {/* Universal Search / Barcode Gun Form */}
        <form onSubmit={handleBarcodeSubmit} className="search-barcode-form">
          <div className="search-barcode-input-group">
            <Search size={22} className="search-icon-accent" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Scan barcode gun or search Ladies Pret, Gents Suits, Shirts, Chinos, Perfumes & Wallets..."
              value={searchQuery}
              onClick={() => setIsSearchFocused(true)}
              onFocus={() => setIsSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedIndex(0);
                setIsSearchFocused(true);
              }}
              onKeyDown={handleKeyDown}
            />
            {searchQuery && (
              <button
                type="button"
                className="btn-text-icon"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedIndex(0);
                }}
              >
                <X size={18} />
              </button>
            )}
            <button type="submit" className="btn btn-primary">
              <Barcode size={18} /> Scan / Add
            </button>
          </div>
        </form>

        {/* Search Results Dropdown List */}
        {isSearchFocused && searchResults.length > 0 && (
          <div ref={dropdownRef} className="search-results-dropdown glass-card">
            <div className="dropdown-header-note flex-between">
              <span>
                {searchQuery
                  ? `Matching Articles (${searchResults.length})`
                  : `All Inventory Catalog (${searchResults.length} articles)`}
              </span>
              <small className="text-muted">
                Use ↑ ↓ arrows &amp; Enter to select
              </small>
            </div>
            <div className="dropdown-items-scroll">
              {searchResults.map((it, idx) => (
                <div
                  key={`${it.id}-${it.barcode}-${idx}`}
                  ref={idx === selectedIndex ? selectedRowRef : null}
                  className={`search-result-row ${idx === selectedIndex ? "selected-row" : ""}`}
                  onClick={() => {
                    addToCart(it.product, 1, it.variant);
                    setSearchQuery("");
                    setSelectedIndex(0);
                    setIsSearchFocused(false);
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                >
                  <div className="res-info">
                    <div className="flex-align-center gap-2">
                      <span
                        className={`badge ${
                          it.department === "Ladies Pret"
                            ? "badge-info"
                            : it.department === "Gents Wear"
                              ? "badge-sage"
                              : it.department === "Packaged Gift Boxes"
                                ? "badge-warning"
                                : "badge-amber"
                        } badge-compact`}
                      >
                        {it.department}
                      </span>
                      {it.isVariant && (
                        <span className="badge badge-compact font-mono">
                          {it.variant?.size}
                        </span>
                      )}
                      <strong className="res-title">{it.fabricMaterial}</strong>
                    </div>
                    <span className="res-sub">
                      {it.barcode} • {it.fabricColor} • Available Stock:{" "}
                      <strong>
                        {it.stock} {it.unitType}s
                      </strong>
                    </span>
                  </div>
                  <div className="res-right">
                    <span className="res-price font-mono">
                      Rs. {it.retailPrice.toLocaleString()}
                    </span>
                    <button className="btn btn-secondary btn-sm">
                      <Plus size={14} /> Add
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* MAIN CHECKOUT WORKSPACE */}
      <div className="pos-main-workspace-grid">
        {/* LEFT / CENTER: Cart Item Table */}
        <div className="cart-table-panel glass-card">
          <div className="cart-panel-header">
            <div className="flex-align-center gap-2 flex-wrap">
              <ShoppingCart size={20} className="text-primary" />
              <h3 className="mb-0">Current Sale Order</h3>
              <span className="badge badge-sage badge-compact">
                {cart.length} items
              </span>
              {activeStorewidePromo && (
                <span className="badge badge-warning badge-compact flex-align-center gap-1">
                  <Percent size={11} /> {activeStorewidePromo.discountPercent}%
                  Storewide Sale
                </span>
              )}
            </div>
            <div className="flex-align-center gap-2 flex-wrap">
              {!isReturnBarOpen ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm flex-align-center gap-1"
                  onClick={() => setIsReturnBarOpen(true)}
                  title="Lookup past invoice for return or exchange"
                >
                  <RotateCcw size={14} className="text-amber" /> Return /
                  Exchange
                </button>
              ) : (
                <div className="pos-return-expand-container">
                  <form
                    onSubmit={handleReturnInvoiceSearch}
                    className="pos-return-form-group"
                  >
                    <div className="pos-return-input-wrap">
                      <RotateCcw size={15} className="text-amber return-icon" />
                      <input
                        type="text"
                        placeholder="Invoice # (e.g. INV-2026-1001)"
                        value={returnInvoiceQuery}
                        onChange={(e) => setReturnInvoiceQuery(e.target.value)}
                        className="pos-return-input font-mono"
                        autoFocus
                      />
                      {returnInvoiceQuery && (
                        <button
                          type="button"
                          className="btn-text-icon"
                          onClick={() => setReturnInvoiceQuery("")}
                          aria-label="Clear invoice query"
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm pos-return-btn-submit flex-align-center gap-1"
                    >
                      <RotateCcw size={14} />
                      <span>Load Items</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm pos-return-btn-cancel flex-align-center gap-1"
                      onClick={() => {
                        setIsReturnBarOpen(false);
                        setReturnInvoiceQuery("");
                      }}
                      title="Cancel return lookup"
                    >
                      <X size={14} />
                      <span>Cancel</span>
                    </button>
                  </form>
                </div>
              )}
              {cart.length > 0 && (
                <button
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    clearCart();
                    setIsDiscountPinUnlocked(false);
                  }}
                >
                  <Trash2 size={13} /> Clear Cart
                </button>
              )}
            </div>
          </div>

          <div className="cart-table-scroll-container">
            {cart.length === 0 ? (
              <div className="empty-cart-display">
                <ShoppingCart size={44} className="text-subtle mb-2" />
                <h4>No Items Added to Sale Order</h4>
                <p className="text-muted">
                  Scan a barcode with the barcode gun, type in the search bar,
                  or click a department chip above to add items to the cart.
                </p>
              </div>
            ) : (
              <table className="cart-data-table">
                <thead>
                  <tr>
                    <th style={{ minWidth: "150px" }}>Article Description</th>
                    <th style={{ width: "110px" }}>Barcode / SKU</th>
                    <th style={{ width: "80px" }}>Rate</th>
                    <th style={{ width: "76px" }} className="text-center">
                      Qty
                    </th>
                    <th style={{ width: "86px" }} className="text-center">
                      Discount
                    </th>
                    <th style={{ width: "80px" }} className="text-center">
                      Mode
                    </th>
                    <th style={{ width: "92px" }} className="text-right">
                      Line Total
                    </th>
                    <th style={{ width: "34px" }} className="text-center"></th>
                  </tr>
                </thead>
                <tbody>
                  {cart.map((item, idx) => {
                    const isVariant = Boolean(item.variantDetails);
                    const lineGross = item.unitPrice * item.qty;

                    return (
                      <tr
                        key={`${item.cartItemId}-${item.isReturn ? "ret" : "sale"}-${idx}`}
                        className={item.isReturn ? "return-item-row" : ""}
                      >
                        <td>
                          <div className="compact-item-cell">
                            <div className="flex-align-center gap-1">
                              {item.isReturn && (
                                <span className="badge badge-danger badge-compact">
                                  RETURN
                                </span>
                              )}
                              <span
                                className={`badge ${
                                  isVariant
                                    ? "badge-warning"
                                    : item.unitType === "Box"
                                      ? "badge-info"
                                      : "badge-sage"
                                } badge-compact`}
                              >
                                {isVariant
                                  ? item.variantDetails.size
                                  : item.unitType || "Suit"}
                              </span>
                              <strong
                                className="compact-item-name"
                                title={item.fabricMaterial}
                              >
                                {item.fabricMaterial}
                              </strong>
                            </div>
                            <div className="compact-item-sub">
                              {item.fabricType}
                              {item.fabricColor ? ` • ${item.fabricColor}` : ""}
                              {item.promoTag && ` • ${item.promoTag}`}
                            </div>
                          </div>
                        </td>
                        <td className="font-mono text-highlight font-weight-600 text-xs white-space-nowrap">
                          {item.barcode}
                        </td>
                        <td className="font-mono text-xs white-space-nowrap">
                          {item.isReturn &&
                          item.originalUnitPrice &&
                          item.originalUnitPrice !== item.unitPrice ? (
                            <div>
                              {/* Show original retail price struck through */}
                              <div
                                style={{
                                  textDecoration: "line-through",
                                  color: "var(--text-muted)",
                                  fontSize: "0.68rem",
                                }}
                              >
                                Rs. {item.originalUnitPrice.toLocaleString()}
                              </div>
                              {/* Actual sold price they paid */}
                              <div
                                className="font-weight-700"
                                style={{
                                  color: "var(--color-success, #16a34a)",
                                }}
                              >
                                Rs. {item.unitPrice.toLocaleString()}
                              </div>
                              {/* Discount label */}
                              {item.originalItemDiscount > 0 && (
                                <div
                                  className="badge badge-danger badge-compact"
                                  style={{
                                    fontSize: "0.6rem",
                                    marginTop: "2px",
                                  }}
                                >
                                  {item.itemDiscountPercent > 0
                                    ? `${item.itemDiscountPercent}% disc.`
                                    : `-Rs. ${item.originalItemDiscount.toLocaleString()}`}
                                </div>
                              )}
                            </div>
                          ) : (
                            <>Rs. {item.unitPrice.toLocaleString()}</>
                          )}
                        </td>
                        <td className="text-center">
                          <div className="cart-qty-counter-compact">
                            <button
                              type="button"
                              className="btn-qty-compact"
                              onClick={() =>
                                updateCartQty(
                                  item.cartItemId,
                                  -1,
                                  item.isReturn,
                                )
                              }
                            >
                              <Minus size={10} />
                            </button>
                            <span className="qty-number-compact font-mono">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              className="btn-qty-compact"
                              onClick={() =>
                                updateCartQty(item.cartItemId, 1, item.isReturn)
                              }
                            >
                              <Plus size={10} />
                            </button>
                          </div>
                        </td>
                        <td className="text-center">
                          <div className="item-disc-widget">
                            <div className="item-disc-mode-btns">
                              <button
                                type="button"
                                className={`item-disc-mode-btn ${(item.itemDiscountMode || "percent") === "percent" ? "active" : ""}`}
                                onClick={() => {
                                  if (
                                    (item.itemDiscountMode || "percent") !==
                                    "percent"
                                  ) {
                                    handleItemDiscountChange(
                                      item.cartItemId,
                                      item.itemDiscountPercent || "",
                                      item.isReturn,
                                      "percent",
                                    );
                                  }
                                }}
                                disabled={item.isReturn}
                                title="Discount by Percentage (%)"
                              >
                                %
                              </button>
                              <button
                                type="button"
                                className={`item-disc-mode-btn ${item.itemDiscountMode === "rupees" ? "active" : ""}`}
                                onClick={() => {
                                  if (item.itemDiscountMode !== "rupees") {
                                    handleItemDiscountChange(
                                      item.cartItemId,
                                      item.itemDiscount || "",
                                      item.isReturn,
                                      "rupees",
                                    );
                                  }
                                }}
                                disabled={item.isReturn}
                                title="Discount by Flat Rupees (Rs.)"
                              >
                                Rs
                              </button>
                            </div>
                            <div className="item-disc-input-wrap">
                              <input
                                type="number"
                                min="0"
                                max={
                                  (item.itemDiscountMode || "percent") ===
                                  "rupees"
                                    ? lineGross
                                    : 100
                                }
                                value={
                                  (item.itemDiscountMode || "percent") ===
                                  "rupees"
                                    ? item.itemDiscountAmount !== undefined &&
                                      item.itemDiscountAmount !== null
                                      ? item.itemDiscountAmount
                                      : item.itemDiscount || ""
                                    : item.itemDiscountPercent !== undefined &&
                                        item.itemDiscountPercent !== null
                                      ? item.itemDiscountPercent
                                      : ""
                                }
                                onChange={(e) =>
                                  handleItemDiscountChange(
                                    item.cartItemId,
                                    e.target.value,
                                    item.isReturn,
                                    item.itemDiscountMode || "percent",
                                  )
                                }
                                placeholder="0"
                                disabled={item.isReturn}
                                className="disc-input-compact font-mono"
                                aria-label="Item Discount"
                              />
                              <span className="disc-pct-lbl">
                                {(item.itemDiscountMode || "percent") ===
                                "rupees"
                                  ? "Rs"
                                  : "%"}
                              </span>
                            </div>
                            {item.itemDiscount > 0 && (
                              <div className="item-disc-subtext font-mono">
                                {(item.itemDiscountMode || "percent") ===
                                "rupees"
                                  ? `(${item.itemDiscountPercent}% off)`
                                  : `-Rs. ${item.itemDiscount}`}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            className={`return-mode-toggle ${item.isReturn ? "is-return" : "is-sale"}`}
                            onClick={() =>
                              toggleCartReturn(item.cartItemId, item.isReturn)
                            }
                            title={
                              item.isReturn
                                ? "Switch to Sale"
                                : "Switch to Return"
                            }
                          >
                            {item.isReturn ? (
                              <>
                                <RotateCcw size={10} />
                                <span>RETURN</span>
                              </>
                            ) : (
                              <>
                                <ShoppingCart size={10} />
                                <span>SALE</span>
                              </>
                            )}
                          </button>
                        </td>
                        <td
                          className={`text-right font-mono font-weight-700 text-xs white-space-nowrap ${item.isReturn ? "text-danger" : ""}`}
                        >
                          {item.isReturn ? "-" : ""}Rs.{" "}
                          {(
                            lineGross - (item.itemDiscount || 0)
                          ).toLocaleString()}
                        </td>
                        <td className="text-center">
                          <button
                            type="button"
                            className="btn-delete-cart-compact"
                            onClick={() =>
                              removeFromCart(item.cartItemId, item.isReturn)
                            }
                            title="Remove item"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* RIGHT: Payment & Order Settlement Panel */}
        <div className="checkout-summary-panel glass-card">
          <div className="checkout-panel-header">
            <h3 className="checkout-panel-title">
              Order Payment &amp; Settlement
            </h3>
          </div>

          <div className="checkout-panel-body">
            <div className="totals-breakdown-card">
            {/* Cart Balance Strip — shown when cart has return items */}
            {(isAllReturns || hasMixedCart) && (
              <div className="cart-balance-strip">
                {hasMixedCart && (
                  <>
                    <div className="balance-row new-sales">
                      <span>New Sales</span>
                      <span className="font-mono font-weight-700 text-success">
                        +Rs. {newSalesTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="balance-row returns-credit">
                      <span>Return Credit</span>
                      <span className="font-mono font-weight-700 text-danger">
                        -Rs. {returnCreditTotal.toLocaleString()}
                      </span>
                    </div>
                    <div className="balance-row balance-due">
                      <span className="font-weight-800">
                        {refundDueToCustomer > 0
                          ? "Refund to Customer"
                          : "Balance Due"}
                      </span>
                      <span
                        className="font-mono font-weight-800"
                        style={{
                          color:
                            refundDueToCustomer > 0
                              ? "var(--status-danger, #ef4444)"
                              : "var(--text-main)",
                        }}
                      >
                        {refundDueToCustomer > 0
                          ? `-Rs. ${refundDueToCustomer.toLocaleString()}`
                          : `Rs. ${cartNetTotal.toLocaleString()}`}
                      </span>
                    </div>
                  </>
                )}
                {isAllReturns && (
                  <div className="balance-row refund-only">
                    <span className="font-weight-800">
                      Cash Refund to Customer
                    </span>
                    <span className="font-mono font-weight-800 text-danger">
                      Rs. {returnCreditTotal.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="t-row">
              <span>Subtotal {cartSubtotal < 0 ? "(Return Credit)" : ""}</span>
              <span
                className={`font-mono font-weight-600 ${cartSubtotal < 0 ? "text-danger" : ""}`}
              >
                Rs. {cartSubtotal.toLocaleString()}
              </span>
            </div>

            {/* Item-level discounts: shown only when at least one cart item has a discount */}
            {cartItemDiscountsTotal > 0 && (
              <div
                className="t-row font-weight-600"
                style={{ color: "var(--color-success, #16a34a)" }}
              >
                <span>Item Discount(s) Applied</span>
                <span className="font-mono">
                  -Rs. {cartItemDiscountsTotal.toLocaleString()}
                </span>
              </div>
            )}

            {storewideDiscountAmt > 0 && (
              <div className="t-row text-warning font-weight-600">
                <span>
                  Storewide Promo ({activeStorewidePromo.discountPercent}%)
                </span>
                <span className="font-mono">
                  -Rs. {storewideDiscountAmt.toLocaleString()}
                </span>
              </div>
            )}

            {/* PRICE DISCOUNT OPTION: DUAL % AND RS. SELECTOR */}
            <div
              className={`whole-discount-box ${isDiscountBoxExpanded ? "" : "is-collapsed"}`}
            >
              <div className="discount-box-header-row">
                <div className="flex-align-center gap-1">
                  <Tag size={13} className="text-primary" />
                  <span className="font-weight-700 text-xs text-main">
                    Price Discount
                  </span>
                  {!isDiscountBoxExpanded && wholeSaleDiscountAmt > 0 && (
                    <span className="badge badge-warning text-xxs font-mono font-weight-700">
                      -Rs. {wholeSaleDiscountAmt.toLocaleString()}
                    </span>
                  )}
                </div>
                <div className="flex-align-center gap-1">
                  {/* Mode Selector Toggle: % vs Rs. (shown when expanded) */}
                  {isDiscountBoxExpanded && (
                    <div className="discount-mode-toggle flex-align-center gap-1">
                      <button
                        type="button"
                        className={`btn-mode-toggle ${wholeSaleDiscountMode === "percent" ? "active" : ""}`}
                        onClick={() => {
                          if (wholeSaleDiscountMode !== "percent") {
                            setWholeSaleDiscount("percent", 0);
                          }
                        }}
                        title="Discount by Percentage (%)"
                      >
                        % Option
                      </button>
                      <button
                        type="button"
                        className={`btn-mode-toggle ${wholeSaleDiscountMode === "rupees" ? "active" : ""}`}
                        onClick={() => {
                          if (wholeSaleDiscountMode !== "rupees") {
                            setWholeSaleDiscount("rupees", 0);
                          }
                        }}
                        title="Discount by Flat Rupees (Rs.)"
                      >
                        Rs. Option
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    className="btn-discount-expand-toggle"
                    onClick={() => setIsDiscountBoxExpanded((prev) => !prev)}
                    aria-expanded={isDiscountBoxExpanded}
                    aria-label="Toggle Price Discount options"
                    title={
                      isDiscountBoxExpanded
                        ? "Collapse discount options"
                        : "Expand discount options"
                    }
                  >
                    {isDiscountBoxExpanded ? (
                      <>
                        <span>Hide</span>
                        <ChevronUp size={12} />
                      </>
                    ) : (
                      <>
                        <span>Show</span>
                        <ChevronDown size={12} />
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isDiscountBoxExpanded && (
                <>
                  {/* Active Discount Badge */}
                  {wholeSaleDiscountAmt > 0 && (
                    <div className="flex-between w-100 mb-1">
                      <span className="text-xxs text-muted font-weight-600">
                        Applied Discount:
                      </span>
                      <span className="badge badge-warning text-xxs font-mono font-weight-700">
                        {wholeSaleDiscountMode === "rupees"
                          ? `-Rs. ${wholeSaleDiscountAmt.toLocaleString()} (${wholeDiscPercentNum}% off)`
                          : `-${wholeDiscPercentNum}% (-Rs. ${wholeSaleDiscountAmt.toLocaleString()})`}
                      </span>
                    </div>
                  )}

                  {/* MODE 1: PERCENTAGE MODE */}
                  {wholeSaleDiscountMode === "percent" ? (
                    <>
                      <div className="discount-pills-row">
                        {[0, 5, 10, 15, 20, 25, 30, 50].map((pct) => {
                          const isActive =
                            pct === 0
                              ? !wholeDiscPercentNum || wholeDiscPercentNum === 0
                              : wholeDiscPercentNum === pct;
                          return (
                            <button
                              key={pct}
                              type="button"
                              className={`discount-pill-btn ${isActive ? "active" : ""}`}
                              onClick={() =>
                                handleBillDiscountChange(pct, "percent")
                              }
                              title={
                                pct === 0
                                  ? "No discount"
                                  : `Apply ${pct}% discount`
                              }
                            >
                              {pct === 0 ? "None (0%)" : `${pct}%`}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex-between w-100 mt-1">
                        <span className="text-xxs text-muted font-weight-600">
                          Custom Discount %:
                        </span>
                        <div className="discount-input-field">
                          <Percent size={12} className="text-muted" />
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.5"
                            value={wholeSaleDiscountPercent || ""}
                            onChange={(e) =>
                              handleBillDiscountChange(e.target.value, "percent")
                            }
                            placeholder="0"
                            className="font-mono font-weight-700 text-xs"
                            aria-label="Custom Discount Percent"
                          />
                          <span className="font-weight-700 text-subtle text-xs">
                            %
                          </span>
                        </div>
                      </div>
                    </>
                  ) : (
                    /* MODE 2: FLAT RUPEES MODE */
                    <>
                      <div className="discount-pills-row">
                        {[0, 50, 100, 200, 500, 1000].map((amt) => {
                          const currentAmt =
                            parseFloat(wholeSaleDiscountAmount) || 0;
                          const isActive =
                            amt === 0
                              ? !currentAmt || currentAmt === 0
                              : currentAmt === amt;
                          return (
                            <button
                              key={amt}
                              type="button"
                              className={`discount-pill-btn ${isActive ? "active" : ""}`}
                              onClick={() =>
                                handleBillDiscountChange(amt, "rupees")
                              }
                              title={
                                amt === 0
                                  ? "No discount"
                                  : `Apply Rs. ${amt} discount`
                              }
                            >
                              {amt === 0 ? "None (Rs. 0)" : `Rs. ${amt}`}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex-between w-100 mt-1">
                        <span className="text-xxs text-muted font-weight-600">
                          Custom Discount Rs.:
                        </span>
                        <div className="discount-input-field">
                          <span className="font-weight-700 text-subtle text-xxs">
                            Rs.
                          </span>
                          <input
                            type="number"
                            min="0"
                            max={cartSubtotal > 0 ? cartSubtotal : 999999}
                            step="10"
                            value={wholeSaleDiscountAmount || ""}
                            onChange={(e) =>
                              handleBillDiscountChange(e.target.value, "rupees")
                            }
                            placeholder="0"
                            className="font-mono font-weight-700 text-xs"
                            aria-label="Custom Discount Rupees"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>

            <div className="t-row net-total-box">
              <span>NET TOTAL</span>
              <span className="net-total-price font-mono">
                Rs. {cartNetTotal.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Payment Method Selector */}
          <div className="payment-selector-group">
            <label className="form-label">Payment Method</label>
            <div className="payment-options-grid">
              <button
                type="button"
                className={`payment-option-card ${paymentMethod === "Cash" ? "active" : ""}`}
                onClick={() => setPaymentMethod("Cash")}
              >
                <Banknote size={16} />
                <span>Cash</span>
                {paymentMethod === "Cash" && (
                  <Check size={13} className="check-icon" />
                )}
              </button>

              <button
                type="button"
                className={`payment-option-card ${paymentMethod === "Card" ? "active" : ""}`}
                onClick={() => setPaymentMethod("Card")}
              >
                <CreditCard size={16} />
                <span>Card</span>
                {paymentMethod === "Card" && (
                  <Check size={13} className="check-icon" />
                )}
              </button>

              <button
                type="button"
                className={`payment-option-card ${paymentMethod === "Mobile Banking" ? "active" : ""}`}
                onClick={() => setPaymentMethod("Mobile Banking")}
              >
                <Smartphone size={16} />
                <span>Mobile Bank</span>
                {paymentMethod === "Mobile Banking" && (
                  <Check size={13} className="check-icon" />
                )}
              </button>
            </div>
          </div>

          {/* Payment Cash Tender Inputs */}
          {/* MODE A: Pure return — cashier enters how much cash to give back */}
          {isAllReturns ? (
            <div className="cash-tender-spacious-panel mb-2">
              <div className="refund-mode-banner mb-2">
                <RotateCcw size={15} />
                <span>Cash Refund Mode — No new sale items in cart</span>
              </div>
              <div className="tender-input-block mb-2">
                <label className="form-label font-weight-700 text-xs">
                  Cash Refund Amount (Rs.) *
                </label>
                <div className="tender-input-wrap">
                  <span className="tender-prefix font-mono font-weight-700">
                    Rs.
                  </span>
                  <input
                    type="number"
                    className="form-input font-mono tender-large-input"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    placeholder={String(returnCreditTotal)}
                    aria-label="Cash refund amount"
                  />
                </div>
              </div>
              <div className="text-xs text-muted font-weight-600 text-center">
                Return credit: Rs. {returnCreditTotal.toLocaleString()} — enter
                exact cash given back
              </div>
            </div>
          ) : refundDueToCustomer > 0 ? (
            /* MODE B: Mixed cart, returns exceed new sales — show refund due */
            <div className="refund-due-panel mb-2">
              <div className="refund-due-inner">
                <RotateCcw size={20} className="refund-icon" />
                <div>
                  <div className="refund-due-label">Refund Due to Customer</div>
                  <div className="refund-due-amount font-mono">
                    Rs. {refundDueToCustomer.toLocaleString()}
                  </div>
                  <div className="refund-due-note">
                    Returns exceed new purchase — give this amount back
                  </div>
                </div>
              </div>
            </div>
          ) : isCash ? (
            /* MODE C: Normal cash collection */
            <div className="cash-tender-spacious-panel mb-2">
              <div className="tender-input-block mb-2">
                <label className="form-label font-weight-700 text-xs">
                  Amount Received (Rs.) *
                </label>
                <div className="tender-input-wrap">
                  <span className="tender-prefix font-mono font-weight-700">
                    Rs.
                  </span>
                  <input
                    type="number"
                    className="form-input font-mono tender-large-input"
                    value={amountReceived}
                    onChange={(e) => setAmountReceived(e.target.value)}
                    placeholder={
                      cartNetTotal
                        ? String(cartNetTotal)
                        : "Enter cash received"
                    }
                    aria-label="Amount Received"
                  />
                </div>
              </div>
              <div
                className={`change-returned-spacious-card ${changeReturned > 0 ? "has-change" : ""}`}
              >
                <span className="change-label">Change to Return:</span>
                <span className="change-value font-mono">
                  Rs. {changeReturned.toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            /* MODE D: Digital payment */
            <div className="digital-settlement-alert glass-card mb-2">
              <div className="digital-settlement-inner">
                <div className="settlement-icon-badge">
                  <CheckCircle2 size={18} className="text-success" />
                </div>
                <div className="settlement-text-block">
                  <div className="settlement-heading">
                    Payment Mode: {paymentMethod} (Rs.{" "}
                    {cartNetTotal.toLocaleString()})
                  </div>
                  <p className="settlement-note">
                    Direct terminal transaction. Fixed price digital settlement.
                    No cash change required.
                  </p>
                </div>
              </div>
            </div>
          )}
          </div>
          {/* end checkout-panel-body */}

          <div className="checkout-panel-footer">
          {/* Inline Validation Hints */}
          {!isAllReturns &&
            !refundDueToCustomer &&
            isCash &&
            (!amountReceived || parseFloat(amountReceived) <= 0) && (
              <div
                className="text-danger text-xxs font-weight-700 mb-1 text-center"
                style={{ color: "#dc2626" }}
              >
                * Enter cash received to proceed with sale
              </div>
            )}
          {!isAllReturns &&
            !refundDueToCustomer &&
            isCash &&
            amountReceived &&
            parseFloat(amountReceived) > 0 &&
            parseFloat(amountReceived) < cartNetTotal && (
              <div
                className="text-danger text-xxs font-weight-700 mb-1 text-center"
                style={{ color: "#dc2626" }}
              >
                * Cash received (Rs.{" "}
                {parseFloat(amountReceived).toLocaleString()}) is less than Net
                Total
              </div>
            )}
          {isAllReturns &&
            (!amountReceived || parseFloat(amountReceived) <= 0) && (
              <div
                className="text-danger text-xxs font-weight-700 mb-1 text-center"
                style={{ color: "#dc2626" }}
              >
                * Enter refund amount to process return
              </div>
            )}
          {/* Checkout & Print Button */}
          <button
            type="button"
            className={`btn btn-checkout-primary hover-lift ${isAllReturns ? "btn-danger" : refundDueToCustomer > 0 ? "btn-warning" : "btn-primary"}`}
            disabled={
              cart.length === 0 ||
              // Pure return: need a refund amount entered by cashier
              (isAllReturns &&
                (!amountReceived || parseFloat(amountReceived) <= 0)) ||
              // Normal forward sale or mixed where customer pays balance:
              // need sufficient cash received (skip this check when store
              // owes the customer a refund — no cash needed in that case)
              (!isAllReturns &&
                refundDueToCustomer === 0 &&
                isCash &&
                (!amountReceived || parseFloat(amountReceived) < cartNetTotal))
            }
            onClick={handleCheckout}
            aria-label={
              isAllReturns
                ? "Process Cash Refund"
                : refundDueToCustomer > 0
                  ? "Complete Exchange & Refund"
                  : "Save Order & Checkout"
            }
          >
            {isAllReturns ? (
              <>
                <RotateCcw size={19} />
                <span>Process Cash Refund</span>
              </>
            ) : refundDueToCustomer > 0 ? (
              <>
                <RotateCcw size={19} />
                <span>
                  Complete Exchange &amp; Refund Rs.{" "}
                  {refundDueToCustomer.toLocaleString()}
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 size={19} />
                <span>
                  {hasMixedCart ? "Complete Exchange" : "Save Order & Checkout"}
                </span>
              </>
            )}
          </button>
          </div>
          {/* end checkout-panel-footer */}
        </div>
        {/* end checkout-summary-panel */}
      </div>

      {/* 80mm THERMAL RECEIPT & SALE SETTLEMENT SPLIT MODAL */}
      {completedSaleData && (
        <ModalPortal>
          <div
            className="receipt-dialog-overlay"
            onClick={(e) => {
              if (e.target === e.currentTarget) setCompletedSaleData(null);
            }}
          >
            <div className="receipt-split-modal-card">
              {/* Split Modal Header with Shop Name from Settings */}
              <div className="receipt-split-header">
                <div className="modal-title flex-align-center gap-2">
                  <CheckCircle2 size={20} className="text-success" />
                  <h3 className="mb-0">
                    Order Saved &amp; Printed •{" "}
                    {shopSettings.shopName || "NOVA MEN AND WOMEN"} (80mm
                    Thermal Receipt)
                  </h3>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setCompletedSaleData(null)}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Split Modal Body: Receipt on Left, PRINT/SAVE Controls on Right */}
              <div className="receipt-split-modal-body">
                {/* LEFT: 80mm Thermal Receipt Preview */}
                <div className="receipt-preview-left-pane">
                  <div className="receipt-paper-slip printable-area">
                    {/* HEADER */}
                    <div className="receipt-header-center">
                      <h2>{shopSettings.shopName || "NOVA MEN AND WOMEN"}</h2>
                      <p>
                        {shopSettings.shopLocation ||
                          "Main Bazar, Jalal Pur Jattan, Gujrat, Pakistan"}
                      </p>
                      <p>Tel: {shopSettings.shopPhone || "+92 300 1234567"}</p>
                      <div className="receipt-divider">
                        --------------------------------
                      </div>
                    </div>

                    {/* META: Cashier, Payment, Date, Invoice */}
                    <div className="receipt-meta-grid">
                      <div>
                        Cashier:{" "}
                        <strong>
                          {completedSaleData.salesman || "Cashier"}
                        </strong>
                      </div>
                      <div>
                        Payment:{" "}
                        <strong>{completedSaleData.paymentMethod}</strong>
                      </div>
                      <div>Date: {completedSaleData.dateTime}</div>
                      <div>
                        Invoice:{" "}
                        <strong>{completedSaleData.receiptNumber}</strong>
                      </div>
                    </div>

                    <div className="receipt-divider">
                      --------------------------------
                    </div>

                    {/* ITEMS TABLE: Article, Qty, Price, Discount, Total */}
                    <table
                      className="receipt-table"
                      style={{ tableLayout: "fixed" }}
                    >
                      <thead>
                        <tr>
                          <th style={{ textAlign: "left", width: "36%" }}>
                            Article
                          </th>
                          <th className="text-center" style={{ width: "10%" }}>
                            Qty
                          </th>
                          <th
                            className="text-right"
                            style={{ width: "18%", whiteSpace: "nowrap" }}
                          >
                            Price
                          </th>
                          <th
                            className="text-right"
                            style={{ width: "16%", whiteSpace: "nowrap" }}
                          >
                            Discount
                          </th>
                          <th
                            className="text-right"
                            style={{ width: "20%", whiteSpace: "nowrap" }}
                          >
                            Total
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {completedSaleData.items.map((it, i) => {
                          const variantTag = it.variantDetails
                            ? it.variantDetails.size
                            : it.unitType || "Piece";
                          const conciseName = formatConciseArticle(it);
                          const itemDiscPercent = it.itemDiscountPercent || 0;
                          const itemDiscAmt = it.itemDiscount || 0;
                          const lineTotal =
                            it.total !== undefined
                              ? it.total
                              : it.unitPrice * (it.qty || 1) - itemDiscAmt;

                          return (
                            <tr key={i} className="item-row">
                              <td
                                style={{
                                  verticalAlign: "top",
                                  wordBreak: "break-word",
                                  textAlign: "left",
                                  fontSize: "0.74rem",
                                }}
                              >
                                <span className="font-weight-700">
                                  [{variantTag}] {conciseName}
                                </span>
                                {it.isReturn && (
                                  <span
                                    className="ret-tag"
                                    style={{
                                      color: "#b91c1c",
                                      fontWeight: 800,
                                    }}
                                  >
                                    {" "}
                                    (RET)
                                  </span>
                                )}
                              </td>
                              <td
                                className="text-center font-mono"
                                style={{
                                  verticalAlign: "top",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {it.qty}
                              </td>
                              <td
                                className="text-right font-mono"
                                style={{
                                  verticalAlign: "top",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                Rs. {it.unitPrice.toLocaleString()}
                              </td>
                              <td
                                className="text-right font-mono"
                                style={{
                                  verticalAlign: "top",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                {itemDiscAmt > 0 ? (
                                  <span className="item-disc-badge">
                                    {it.itemDiscountMode === "rupees"
                                      ? `Rs.${itemDiscAmt}`
                                      : `${itemDiscPercent}%`}
                                  </span>
                                ) : (
                                  <span className="text-muted">-</span>
                                )}
                              </td>
                              <td
                                className="text-right font-mono font-weight-700"
                                style={{
                                  verticalAlign: "top",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                Rs. {lineTotal.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>

                    <div className="receipt-divider">
                      --------------------------------
                    </div>

                    {/* TOTALS SECTION: Gross Total, Discount on Whole Bill, Net Total, Amount Tendered, Cash Returned */}
                    {(() => {
                      const modalItemDiscountsTotal =
                        completedSaleData.items.reduce(
                          (acc, it) => acc + (it.itemDiscount || 0),
                          0,
                        );
                      const modalRawSubtotal = completedSaleData.items.reduce(
                        (acc, it) => acc + (it.unitPrice || 0) * (it.qty || 1),
                        0,
                      );
                      const modalGrossSubtotal =
                        modalRawSubtotal > 0
                          ? modalRawSubtotal
                          : completedSaleData.subtotal +
                            modalItemDiscountsTotal;
                      const modalBillDiscount =
                        (completedSaleData.storewideDiscount || 0) +
                        (completedSaleData.wholeSaleDiscount || 0);
                      const modalAllDiscounts =
                        modalItemDiscountsTotal + modalBillDiscount;

                      return (
                        <div className="receipt-totals-section">
                          <div className="r-row">
                            <span>Gross Total:</span>
                            <span>
                              Rs. {modalGrossSubtotal.toLocaleString()}
                            </span>
                          </div>
                          {modalItemDiscountsTotal > 0 && (
                            <div className="r-row text-success">
                              <span>Item Discount:</span>
                              <span>
                                -Rs. {modalItemDiscountsTotal.toLocaleString()}
                              </span>
                            </div>
                          )}
                          {modalBillDiscount > 0 && (
                            <div className="r-row text-success">
                              <span>
                                Discount on Whole Bill
                                {completedSaleData.wholeSaleDiscountPercent > 0
                                  ? ` (${completedSaleData.wholeSaleDiscountPercent}%)`
                                  : completedSaleData.wholeSaleDiscountAmount >
                                      0
                                    ? ` (Rs. ${completedSaleData.wholeSaleDiscountAmount})`
                                    : ""}
                                :
                              </span>
                              <span>
                                -Rs. {modalBillDiscount.toLocaleString()}
                              </span>
                            </div>
                          )}
                          {modalAllDiscounts > 0 &&
                            modalItemDiscountsTotal > 0 &&
                            modalBillDiscount > 0 && (
                              <div className="r-row text-success font-weight-700 border-top pt-1">
                                <span>Total Discount:</span>
                                <span>
                                  -Rs. {modalAllDiscounts.toLocaleString()}
                                </span>
                              </div>
                            )}
                          <div className="receipt-divider">
                            --------------------------------
                          </div>
                          <div className="r-row r-bold">
                            <span>NET TOTAL:</span>
                            <span>
                              Rs. {completedSaleData.netTotal.toLocaleString()}
                            </span>
                          </div>
                          <div className="receipt-divider">
                            --------------------------------
                          </div>
                          <div className="r-row">
                            <span>Amount Tendered:</span>
                            <span>
                              Rs.{" "}
                              {completedSaleData.amountReceived.toLocaleString()}
                            </span>
                          </div>
                          {(completedSaleData.paymentMethod === "Cash" ||
                            parseFloat(completedSaleData.changeReturned) >
                              0) && (
                            <div className="r-row">
                              <span>Cash Returned:</span>
                              <span>
                                Rs.{" "}
                                {completedSaleData.changeReturned.toLocaleString()}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="receipt-divider">
                      --------------------------------
                    </div>

                    {/* FOOTER */}
                    <div className="receipt-footer-center">
                      <p>
                        Thank you for shopping at{" "}
                        {shopSettings.shopName || "NOVA MEN AND WOMEN"}.
                      </p>
                      <p className="receipt-footer-policy">
                        Exchanges accepted within 14 days with original receipt.
                      </p>
                      <p className="barcode-font">
                        * {completedSaleData.receiptNumber} *
                      </p>
                    </div>
                  </div>
                </div>

                {/* RIGHT: Buttons & Order Settlement Controls */}
                <div className="receipt-controls-right-pane">
                  {/* Shop Status Badge */}
                  <div className="receipt-order-status-card">
                    <div className="flex-between align-center mb-1">
                      <span className="badge badge-success flex-align-center gap-1">
                        <CheckCircle2 size={13} /> Sale Recorded
                      </span>
                      <span className="font-mono text-xs font-weight-700 text-primary">
                        {completedSaleData.paymentMethod}
                      </span>
                    </div>
                    <h4 className="mb-1 text-primary">
                      {shopSettings.shopName || "NOVA MEN AND WOMEN"}
                    </h4>
                    <div className="text-xs text-muted">
                      Invoice:{" "}
                      <strong>#{completedSaleData.receiptNumber}</strong>
                    </div>
                    <div className="text-xs text-muted">
                      Cashier:{" "}
                      <strong>{completedSaleData.salesman || "Cashier"}</strong>
                    </div>
                    <div className="text-xs text-muted">
                      Time: {completedSaleData.dateTime}
                    </div>
                  </div>

                  {/* Quick Audit / Breakdown Box */}
                  {(() => {
                    const modalItemDiscountsTotal =
                      completedSaleData.items.reduce(
                        (acc, it) => acc + (it.itemDiscount || 0),
                        0,
                      );
                    const modalRawSubtotal = completedSaleData.items.reduce(
                      (acc, it) => acc + (it.unitPrice || 0) * (it.qty || 1),
                      0,
                    );
                    const modalGrossSubtotal =
                      modalRawSubtotal > 0
                        ? modalRawSubtotal
                        : completedSaleData.subtotal + modalItemDiscountsTotal;
                    const modalBillDiscount =
                      (completedSaleData.storewideDiscount || 0) +
                      (completedSaleData.wholeSaleDiscount || 0);
                    const modalAllDiscounts =
                      modalItemDiscountsTotal + modalBillDiscount;

                    return (
                      <div className="receipt-audit-summary-card">
                        <div className="flex-between text-xs mb-1">
                          <span className="text-muted">Gross Total:</span>
                          <span className="font-mono font-weight-600">
                            Rs. {modalGrossSubtotal.toLocaleString()}
                          </span>
                        </div>
                        {modalItemDiscountsTotal > 0 && (
                          <div className="flex-between text-xs text-success mb-1">
                            <span>Item Discounts:</span>
                            <span className="font-mono">
                              -Rs. {modalItemDiscountsTotal.toLocaleString()}
                            </span>
                          </div>
                        )}
                        {modalBillDiscount > 0 && (
                          <div className="flex-between text-xs text-success mb-1">
                            <span>Bill Discount:</span>
                            <span className="font-mono">
                              -Rs. {modalBillDiscount.toLocaleString()}
                            </span>
                          </div>
                        )}
                        {modalAllDiscounts > 0 && (
                          <div className="flex-between text-xs text-success font-weight-700 border-top pt-1 mb-1">
                            <span>Total Discount:</span>
                            <span className="font-mono">
                              -Rs. {modalAllDiscounts.toLocaleString()}
                            </span>
                          </div>
                        )}
                        <div className="flex-between py-1 border-top border-bottom my-1">
                          <strong className="text-sm">NET TOTAL:</strong>
                          <strong className="text-primary font-mono text-base">
                            Rs. {completedSaleData.netTotal.toLocaleString()}
                          </strong>
                        </div>
                        <div className="flex-between text-xs mb-1">
                          <span className="text-muted">Amount Tendered:</span>
                          <span className="font-mono font-weight-600">
                            Rs.{" "}
                            {completedSaleData.amountReceived.toLocaleString()}
                          </span>
                        </div>
                        {(completedSaleData.paymentMethod === "Cash" ||
                          parseFloat(completedSaleData.changeReturned) > 0) && (
                          <div className="flex-between text-xs text-success font-weight-600">
                            <span>Change Returned:</span>
                            <span className="font-mono">
                              Rs.{" "}
                              {completedSaleData.changeReturned.toLocaleString()}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Primary Action Buttons: PRINT & SAVE */}
                  {printerSettings?.autoPrintReceipt !== false ? (
                    <>
                      <div
                        className="p-2 rounded mb-2 text-center"
                        style={{
                          background: "rgba(16, 185, 129, 0.1)",
                          border: "1px solid rgba(16, 185, 129, 0.3)",
                        }}
                      >
                        <span className="text-success font-weight-700 text-xs flex-align-center justify-center gap-1">
                          <CheckCircle2 size={15} /> Receipt Printed to{" "}
                          {shopSettings?.receiptPrinter ||
                            printerSettings?.receiptPrinter ||
                            "BIXOLON SRP-Q302"}
                        </span>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-receipt-action hover-lift"
                        onClick={() => {
                          setCompletedSaleData(null);
                          showToast(
                            `Sale #${completedSaleData.receiptNumber} completed! Ready for next sale.`,
                            "success",
                          );
                        }}
                        aria-label="Done & Next Customer / Save & Move to Next"
                      >
                        <ArrowRight size={18} />
                        <span>DONE &amp; MOVE TO NEXT</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-secondary btn-receipt-action mt-2 hover-lift"
                        onClick={() => {
                          printThermalReceipt(completedSaleData, shopSettings, {
                            skipDrawerKick: true,
                          });
                          const receiptDevName =
                            shopSettings?.receiptPrinter ||
                            printerSettings?.receiptPrinter ||
                            "BIXOLON SRP-Q302";
                          showToast(
                            `Re-printing receipt for #${completedSaleData.receiptNumber} to ${receiptDevName}...`,
                            "info",
                          );
                        }}
                        aria-label="Re-Print Receipt"
                      >
                        <Printer size={16} />
                        <span>Re-Print Receipt (80mm)</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary btn-receipt-action hover-lift"
                        onClick={() => {
                          printThermalReceipt(completedSaleData, shopSettings);
                          const receiptDevName =
                            shopSettings?.receiptPrinter ||
                            printerSettings?.receiptPrinter ||
                            "BIXOLON SRP-Q302";
                          showToast(
                            `Printing 80mm receipt for #${completedSaleData.receiptNumber} to ${receiptDevName}...`,
                            "info",
                          );
                          setCompletedSaleData(null);
                        }}
                        aria-label="Trigger Print Receipt"
                      >
                        <Printer size={18} />
                        <span>PRINT RECEIPT (80mm)</span>
                      </button>

                      <button
                        type="button"
                        className="btn btn-receipt-action btn-save-next hover-lift"
                        onClick={() => {
                          setCompletedSaleData(null);
                          showToast(
                            `Invoice #${completedSaleData.receiptNumber} saved! Ready for next sale.`,
                            "success",
                          );
                        }}
                        aria-label="Done & Next Customer / Save & Move to Next"
                      >
                        <ArrowRight size={18} />
                        <span>SAVE &amp; MOVE TO NEXT</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="btn btn-secondary flex-align-center justify-content-center gap-1 mt-1"
                    onClick={() => setCompletedSaleData(null)}
                    aria-label="Cancel or Close Receipt"
                  >
                    <X size={15} /> Close Window
                  </button>
                </div>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* INVOICE RETURN & EXCHANGE SELECTOR MODAL */}
      {showReturnItemsModal && selectedReturnInvoice && (
        <ModalPortal>
          <div className="modal-overlay">
            <div
              className="modal-content return-lookup-modal glass-card"
              style={{ maxWidth: "680px" }}
            >
              <div className="modal-header flex-between">
                <div className="flex-align-center gap-2">
                  <RotateCcw size={20} className="text-amber" />
                  <div>
                    <h3 className="mb-0">
                      Invoice {selectedReturnInvoice.receiptNumber}
                    </h3>
                    <small className="text-muted">
                      Select items to return for exchange credit or cash refund
                    </small>
                  </div>
                </div>
                <button
                  className="btn-close"
                  onClick={() => setShowReturnItemsModal(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="modal-body p-3">
                {/* Invoice summary — shows original sale amounts + any bill discount */}
                <div className="return-invoice-summary-header mb-2">
                  <div className="flex-between">
                    <span className="text-xs text-muted font-mono">
                      {selectedReturnInvoice.dateTime} •{" "}
                      {selectedReturnInvoice.paymentMethod}
                    </span>
                    <span className="font-mono text-xs font-weight-700">
                      Net: Rs.{" "}
                      {(selectedReturnInvoice.netTotal || 0).toLocaleString()}
                    </span>
                  </div>
                  {/* Show bill-level discounts so cashier knows what sale deal was running */}
                  {(selectedReturnInvoice.storewideDiscount || 0) +
                    (selectedReturnInvoice.wholeSaleDiscount || 0) >
                    0 && (
                    <div
                      className="flex-align-center gap-2 mt-1 flex-wrap"
                      style={{ fontSize: "0.72rem" }}
                    >
                      <span className="text-muted">Bill discount applied:</span>
                      {selectedReturnInvoice.storewideDiscount > 0 && (
                        <span className="badge badge-danger badge-compact">
                          Storewide -Rs.{" "}
                          {selectedReturnInvoice.storewideDiscount.toLocaleString()}
                        </span>
                      )}
                      {selectedReturnInvoice.wholeSaleDiscount > 0 && (
                        <span className="badge badge-warning badge-compact">
                          Wholesale -Rs.{" "}
                          {selectedReturnInvoice.wholeSaleDiscount.toLocaleString()}
                        </span>
                      )}
                      <span className="text-muted">
                        (pro-rated per item on return)
                      </span>
                    </div>
                  )}
                </div>
                <div className="flex-between mb-2">
                  <span className="text-xs text-muted" />
                  <button
                    type="button"
                    className="btn btn-secondary btn-xs"
                    onClick={() => {
                      selectedReturnInvoice.items?.forEach((it) => {
                        addReturnItemToCart(
                          it,
                          selectedReturnInvoice.receiptNumber,
                          {
                            subtotal: selectedReturnInvoice.subtotal,
                            storewideDiscount:
                              selectedReturnInvoice.storewideDiscount,
                            wholeSaleDiscount:
                              selectedReturnInvoice.wholeSaleDiscount,
                          },
                        );
                      });
                      showToast(
                        `Added all items from ${selectedReturnInvoice.receiptNumber} as exchange return`,
                        "success",
                      );
                      setShowReturnItemsModal(false);
                      setReturnInvoiceQuery("");
                    }}
                  >
                    Return All Items
                  </button>
                </div>

                <div className="return-items-list">
                  {selectedReturnInvoice.items?.map((it, idx) => {
                    const itQty = it.qty || 1;
                    const itDiscount = parseFloat(it.itemDiscount) || 0;
                    const itDiscPct = parseFloat(it.itemDiscountPercent) || 0;

                    // Pro-rate bill-level discount across this item
                    const invoiceSubtotal =
                      parseFloat(selectedReturnInvoice.subtotal) || 0;
                    const totalBillDiscount =
                      (parseFloat(selectedReturnInvoice.storewideDiscount) ||
                        0) +
                      (parseFloat(selectedReturnInvoice.wholeSaleDiscount) ||
                        0);
                    const itemLineVal = it.unitPrice * itQty - itDiscount;
                    const proRatedBill =
                      invoiceSubtotal > 0 && totalBillDiscount > 0
                        ? Math.round(
                            (itemLineVal / invoiceSubtotal) * totalBillDiscount,
                          )
                        : 0;

                    const totalEffectiveDisc = itDiscount + proRatedBill;
                    const soldPrice =
                      totalEffectiveDisc > 0
                        ? parseFloat(
                            (
                              (it.unitPrice * itQty - totalEffectiveDisc) /
                              itQty
                            ).toFixed(2),
                          )
                        : it.unitPrice;
                    const lineTotal = soldPrice * itQty;

                    return (
                      <div
                        key={`${it.barcode}-${idx}`}
                        className="return-item-row-card glass-card p-2 mb-2"
                      >
                        <div className="flex-between">
                          <div>
                            <div className="flex-align-center gap-2">
                              <span className="badge badge-sage badge-compact">
                                {it.variantDetails
                                  ? it.variantDetails.size
                                  : it.unitType || "Piece"}
                              </span>
                              <strong className="text-main text-sm">
                                {it.fabric}
                              </strong>
                            </div>

                            {/* Sold price breakdown — always visible */}
                            <div
                              className="font-mono mt-1"
                              style={{ fontSize: "0.72rem", lineHeight: 1.6 }}
                            >
                              {/* Original retail price */}
                              <span className="text-muted">
                                {it.barcode} • Qty: {itQty}
                              </span>
                              <div className="flex-align-center gap-2 mt-1 flex-wrap">
                                {totalEffectiveDisc > 0 ? (
                                  <>
                                    {/* Original price struck through */}
                                    <span
                                      style={{
                                        textDecoration: "line-through",
                                        color: "var(--text-muted)",
                                      }}
                                    >
                                      Rs. {it.unitPrice.toLocaleString()} /pc
                                    </span>
                                    {/* Item-level discount badge */}
                                    {itDiscount > 0 && (
                                      <span
                                        className="badge badge-danger badge-compact"
                                        style={{ fontSize: "0.65rem" }}
                                      >
                                        {itDiscPct > 0
                                          ? `${itDiscPct}% item disc.`
                                          : `-Rs. ${itDiscount.toLocaleString()}`}
                                      </span>
                                    )}
                                    {/* Bill-level discount badge */}
                                    {proRatedBill > 0 && (
                                      <span
                                        className="badge badge-warning badge-compact"
                                        style={{ fontSize: "0.65rem" }}
                                      >
                                        -Rs. {proRatedBill.toLocaleString()}{" "}
                                        bill
                                      </span>
                                    )}
                                    {/* Actual sold price */}
                                    <span
                                      className="font-weight-800"
                                      style={{
                                        color: "var(--color-success, #16a34a)",
                                      }}
                                    >
                                      Rs. {soldPrice.toLocaleString()} sold/pc
                                    </span>
                                  </>
                                ) : (
                                  <span className="font-weight-700">
                                    Rs. {it.unitPrice.toLocaleString()} /pc
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="text-right">
                            {/* Total return credit */}
                            <div
                              className="font-mono font-weight-800 mb-1"
                              style={{
                                color: "var(--status-danger, #ef4444)",
                                fontSize: "0.9rem",
                              }}
                            >
                              -Rs. {lineTotal.toLocaleString()}
                            </div>
                            {totalEffectiveDisc > 0 && (
                              <div
                                className="text-muted font-mono"
                                style={{ fontSize: "0.65rem" }}
                              >
                                (after Rs. {totalEffectiveDisc.toLocaleString()}{" "}
                                disc.)
                              </div>
                            )}
                            <button
                              type="button"
                              className="btn btn-warning btn-sm flex-align-center gap-1 mt-1"
                              onClick={() => {
                                addReturnItemToCart(
                                  it,
                                  selectedReturnInvoice.receiptNumber,
                                  {
                                    subtotal: selectedReturnInvoice.subtotal,
                                    storewideDiscount:
                                      selectedReturnInvoice.storewideDiscount,
                                    wholeSaleDiscount:
                                      selectedReturnInvoice.wholeSaleDiscount,
                                  },
                                );
                                showToast(
                                  `Returned "${it.fabric}" added for exchange`,
                                  "success",
                                );
                                setShowReturnItemsModal(false);
                                setReturnInvoiceQuery("");
                              }}
                            >
                              <RotateCcw size={12} /> Add to Cart (Return)
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="modal-actions flex-between p-3">
                <span className="text-xs text-muted font-weight-600">
                  Items are added with negative credit (-Rs. X,XXX) into your
                  cart.
                </span>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowReturnItemsModal(false)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* WHOLESALE DISCOUNT PIN AUTHORIZATION MODAL */}
      {showPinPromptModal && (
        <ModalPortal>
          <div className="pos-pin-modal-overlay">
            <div className="pos-pin-security-card glass-card">
              <div className="security-icon-circle mx-auto">
                <ShieldCheck size={28} className="text-primary" />
              </div>

              <div className="security-card-header text-center">
                <h3 className="security-card-title">
                  Manager PIN Authorization
                </h3>
                <p className="security-card-subtitle">
                  Enter the 4-digit Manager PIN (<strong>1234</strong>) to
                  unlock custom &amp; wholesale bill discounts.
                </p>
              </div>

              <form
                onSubmit={handleVerifyPinSubmit}
                className="security-card-form"
              >
                <div className="security-pin-input-wrap">
                  <input
                    type={showPinPreview ? "text" : "password"}
                    maxLength="6"
                    className="security-pin-input"
                    value={enteredPin}
                    onChange={(e) => setEnteredPin(e.target.value)}
                    placeholder={showPinPreview ? "1234" : "••••"}
                    autoFocus
                    required
                  />
                  <button
                    type="button"
                    className="pin-preview-toggle-btn"
                    onClick={() => setShowPinPreview((prev) => !prev)}
                    title={showPinPreview ? "Hide PIN" : "Preview PIN"}
                    aria-label={showPinPreview ? "Hide PIN" : "Preview PIN"}
                    tabIndex={-1}
                  >
                    {showPinPreview ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>

                {pinError && (
                  <div className="security-error-alert text-danger text-xs text-center font-weight-600">
                    {pinError}
                  </div>
                )}

                <div className="security-actions-row flex-between gap-3">
                  <button
                    type="button"
                    className="btn btn-secondary flex-1"
                    onClick={() => {
                      setShowPinPromptModal(false);
                      setEnteredPin("");
                      setPinError("");
                      setShowPinPreview(false);
                      setWholeSaleDiscountPercent(0);
                    }}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary flex-1">
                    Authorize Discount
                  </button>
                </div>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
};
