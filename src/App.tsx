import React, { useEffect, useState } from 'react';
import { INITIAL_PRODUCTS } from './data/catalog';
import { CartItem, CategoryId, LegalDocumentKey, PaymentSettings, Product } from './types';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { CategoriesSection } from './components/CategoriesSection';
import { ProductShowcase } from './components/ProductShowcase';
import { PaymentSection } from './components/PaymentSection';
import { ProductModal } from './components/ProductModal';
import { CartDrawer } from './components/CartDrawer';
import { AdminPanelDrawer } from './components/AdminPanelDrawer';
import { LegalModal } from './components/LegalModal';
import { Footer } from './components/Footer';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';

const CATALOG_STORAGE_KEY = 'pav_catalog_v1';
const CART_STORAGE_KEY = 'pav_cart_v1';
const PAYMENT_SETTINGS_STORAGE_KEY = 'pav_payment_settings_v1';

const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  pixKey: '',
  pixKeyType: 'cpf',
  pixMerchantName: 'paraguai ate voce',
  pixMerchantCity: 'Foz do Iguacu',
  infinitePayHandle: '',
};

function loadSavedProducts(): Product[] {
  try {
    const raw = window.localStorage.getItem(CATALOG_STORAGE_KEY);
    if (!raw) return INITIAL_PRODUCTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PRODUCTS;
  } catch {
    return INITIAL_PRODUCTS;
  }
}

function loadSavedCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadSavedPaymentSettings(): PaymentSettings {
  try {
    const raw = window.localStorage.getItem(PAYMENT_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_PAYMENT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PaymentSettings>;
    return {
      ...DEFAULT_PAYMENT_SETTINGS,
      ...parsed,
    };
  } catch {
    return DEFAULT_PAYMENT_SETTINGS;
  }
}

export default function App() {
  const [products, setProducts] = useState<Product[]>(loadSavedProducts);
  const [cart, setCart] = useState<CartItem[]>(loadSavedCart);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(
    loadSavedPaymentSettings
  );
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartInitialStep, setCartInitialStep] = useState<'cart' | 'checkout'>('cart');
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [adminInitialTab, setAdminInitialTab] = useState<'catalog' | 'payments'>('catalog');
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [activeLegalDoc, setActiveLegalDoc] = useState<LegalDocumentKey | null>(null);

  useEffect(() => {
    fetch('/api/store/public')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { products?: Product[] | null; paymentSettings?: Partial<PaymentSettings> } | null) => {
        if (!data) return;
        if (Array.isArray(data.products) && data.products.length > 0) {
          setProducts(data.products);
        }
        if (data.paymentSettings) {
          const ps = data.paymentSettings;
          if (ps.pixKey || ps.infinitePayHandle) {
            setPaymentSettings((prev) => ({
              ...prev,
              ...ps,
            }));
          }
        }
      })
      .catch(() => {
        // Fallback silently to local defaults if offline
      });
  }, []);

  useEffect(() => {
    const checkAdminHash = () => {
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (hash === '#admin' || params.get('admin') === '1') {
        setAdminInitialTab('catalog');
        setIsAdminOpen(true);
      }
    };
    checkAdminHash();
    window.addEventListener('hashchange', checkAdminHash);
    return () => window.removeEventListener('hashchange', checkAdminHash);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify(products));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [products]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        PAYMENT_SETTINGS_STORAGE_KEY,
        JSON.stringify(paymentSettings)
      );
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [paymentSettings]);

  const syncCatalogToServer = async (nextProducts: Product[], tokenOverride?: string) => {
    const token = tokenOverride ?? adminToken;
    if (!token) return;
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ products: nextProducts }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAdminEmail(null);
      }
    } catch {
      // Ignore transient network errors
    }
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (product: Product, quantity = 1) => {
    if (product.availability === 'indisponivel') return;
    const safeQuantity = Math.max(1, quantity);
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, product, quantity: i.quantity + safeQuantity }
            : i
        );
      }
      return [...prev, { product, quantity: safeQuantity }];
    });
  };

  const handleBuyNow = (product: Product, quantity = 1) => {
    if (product.availability === 'indisponivel') return;
    handleAddToCart(product, quantity);
    setInspectedProduct(null);
    setCartInitialStep('checkout');
    setIsCartOpen(true);
  };

  const handleUpdateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const handleAddProduct = (newProduct: Product) => {
    if (!adminToken) return;
    setProducts((prev) => {
      const next = [newProduct, ...prev];
      void syncCatalogToServer(next);
      return next;
    });
  };

  const handleUpdateProduct = (id: string, patch: Partial<Product>) => {
    if (!adminToken) return;
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, ...patch } : p));
      void syncCatalogToServer(next);
      return next;
    });
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === id
          ? { ...item, product: { ...item.product, ...patch } }
          : item
      )
    );
  };

  const handleDeleteProduct = (id: string) => {
    if (!adminToken) return;
    setProducts((prev) => {
      const next = prev.filter((p) => p.id !== id);
      void syncCatalogToServer(next);
      return next;
    });
    setCart((prev) => prev.filter((item) => item.product.id !== id));
  };

  const handleResetCatalog = () => {
    if (!adminToken) return;
    setProducts(INITIAL_PRODUCTS);
    void syncCatalogToServer(INITIAL_PRODUCTS);
  };

  const handleSetFeaturedProducts = (orderedIds: string[]) => {
    if (!adminToken) return;
    const limitedIds = orderedIds.slice(0, 5);
    const orderMap = new Map(limitedIds.map((id, idx) => [id, idx]));
    setProducts((prev) => {
      const next = prev.map((p) => {
        const order = orderMap.get(p.id);
        return {
          ...p,
          featured: order !== undefined,
          featuredOrder: order !== undefined ? order : undefined,
        };
      });
      void syncCatalogToServer(next);
      return next;
    });
  };

  const handleSavePaymentSettings = async (nextSettings: PaymentSettings): Promise<boolean> => {
    if (!adminToken) return false;
    try {
      const res = await fetch('/api/admin/payment-settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(nextSettings),
      });
      if (res.status === 401) {
        setAdminToken(null);
        setAdminEmail(null);
        return false;
      }
      if (!res.ok) return false;
      setPaymentSettings(nextSettings);
      return true;
    } catch {
      return false;
    }
  };

  const handleSearchSubmit = () => {
    const catalogEl = document.getElementById('catalogo');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openAdminOnTab = (tab: 'catalog' | 'payments') => {
    setAdminInitialTab(tab);
    setIsAdminOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0B1D3A]">
      <Header
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={handleSearchSubmit}
        cartCount={totalCartItems}
        onOpenCart={() => {
          setCartInitialStep('cart');
          setIsCartOpen(true);
        }}
      />

      <main className="flex-1">
        <Hero
          products={products}
          onInspectProduct={setInspectedProduct}
        />

        <CategoriesSection
          activeCategory={activeCategory}
          onSelectCategory={(cat) => setActiveCategory(cat)}
        />

        <ProductShowcase
          products={products}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          searchQuery={searchQuery}
          onClearSearch={() => setSearchQuery('')}
          onAddToCart={handleAddToCart}
          onInspectProduct={setInspectedProduct}
        />

        <PaymentSection />
      </main>

      <Footer
        onOpenLegal={setActiveLegalDoc}
        onOpenAdmin={() => openAdminOnTab('catalog')}
      />

      <FloatingWhatsApp />

      <ProductModal
        product={inspectedProduct}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveFromCart}
        onClearCart={handleClearCart}
        paymentSettings={paymentSettings}
        initialStep={cartInitialStep}
      />

      <AdminPanelDrawer
        isOpen={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        products={products}
        onAddProduct={handleAddProduct}
        onUpdateProduct={handleUpdateProduct}
        onDeleteProduct={handleDeleteProduct}
        onResetCatalog={handleResetCatalog}
        onSetFeaturedProducts={handleSetFeaturedProducts}
        paymentSettings={paymentSettings}
        onSavePaymentSettings={handleSavePaymentSettings}
        initialTab={adminInitialTab}
        adminToken={adminToken}
        adminEmail={adminEmail}
        onAuthenticated={(token, email) => {
          setAdminToken(token);
          setAdminEmail(email);
        }}
        onLogout={() => {
          setAdminToken(null);
          setAdminEmail(null);
        }}
      />

      <LegalModal
        docKey={activeLegalDoc}
        onClose={() => setActiveLegalDoc(null)}
      />
    </div>
  );
}
