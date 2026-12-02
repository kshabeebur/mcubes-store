'use client';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  ShoppingBag,
  ShieldCheck,
  Plus,
  Minus,
  Trash2,
  Send,
  Upload,
  CheckCircle2,
  Package,
  X,
  ArrowRight,
  LogOut,
  Sparkles,
  Smartphone,
  Calendar,
} from 'lucide-react';

type Product = {
  id: string;
  name: string;
  tagline: string;
  description: string;
  price: number;
  image_url: string | null;
  in_stock: boolean;
};

type CartItem = Product & { qty: number };

type Order = {
  id: string;
  order_code: string;
  customer_name: string;
  phone: string;
  address: string;
  items: { name: string; qty: number; price: number }[];
  total_amount: number;
  status: string;
  courier_name: string | null;
  tracking_id: string | null;
  created_at: string;
};

type StoreSettings = {
  logo_url: string | null;
  qr_code_url: string | null;
  upi_id: string;
  whatsapp_number: string;
  payment_note: string;
};

export default function McubesApp() {
  const [view, setView] = useState<'landing' | 'shop' | 'receipt' | 'admin-login' | 'admin'>('landing');
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>({
    logo_url: null,
    qr_code_url: null,
    upi_id: '',
    whatsapp_number: '919087330715',
    payment_note: 'Please share the payment receipt screenshot once payment is made.',
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);
  const [upiLaunched, setUpiLaunched] = useState(false);

  const [adminPassInput, setAdminPassInput] = useState('');
  const [adminTab, setAdminTab] = useState<'orders' | 'catalog' | 'settings'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderDateFilter, setOrderDateFilter] = useState('');
  const [trackingInputs, setTrackingInputs] = useState<Record<string, { courier: string; code: string }>>({});

  const [newProd, setNewProd] = useState({ name: '', tagline: '', description: '', price: '' });
  const [newProdFile, setNewProdFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [settingsSaved, setSettingsSaved] = useState(false);

  useEffect(() => {
    fetchStoreData();
  }, []);

  async function fetchStoreData() {
    const { data: prodData } = await supabase.from('products').select('*').order('created_at', { ascending: true });
    if (prodData) setProducts(prodData);

    const { data: setData } = await supabase.from('store_settings').select('*').eq('id', 1).single();
    if (setData) {
      setSettings({
        logo_url: setData.logo_url || null,
        qr_code_url: setData.qr_code_url || null,
        upi_id: setData.upi_id || '',
        whatsapp_number: setData.whatsapp_number || '919087330715',
        payment_note: setData.payment_note || 'Please share the payment receipt screenshot once payment is made.',
      });
    }
  }

  async function fetchOrders() {
    const { data } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
    if (data) setOrders(data);
  }

  async function handleDeleteOrder(order: Order) {
    if (!window.confirm(`Delete order ${order.order_code} (${order.customer_name})?`)) return;
    const { error } = await supabase.from('orders').delete().eq('id', order.id);
    if (error) {
      alert('Could not delete order: ' + error.message);
      return;
    }
    setOrders((prev) => prev.filter((o) => o.id !== order.id));
  }

  async function uploadAsset(file: File, folder: string): Promise<string | null> {
    setUploading(true);
    const ext = file.name.split('.').pop();
    const fileName = `${folder}/${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('mcubes-assets').upload(fileName, file, { upsert: true });
    setUploading(false);
    if (error) {
      alert('Upload failed: ' + error.message);
      return null;
    }
    const { data } = supabase.storage.from('mcubes-assets').getPublicUrl(fileName);
    return data.publicUrl;
  }

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === product.id);
      if (existing) {
        return prev.map((i) => (i.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { ...product, qty: 1 }];
    });
  }

  function updateQty(id: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.id === id ? { ...i, qty: Math.max(0, i.qty + delta) } : i))
        .filter((i) => i.qty > 0)
    );
  }

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);

  async function handleConfirmOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) return alert('Your cart is empty.');
    setSubmitting(true);

    const orderCode = 'MC-' + Math.floor(100000 + Math.random() * 900000);
    const payload = {
      order_code: orderCode,
      customer_name: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      items: cart.map((c) => ({ name: c.name, qty: c.qty, price: c.price })),
      total_amount: cartTotal,
      status: 'Pending Payment',
    };

    const { data, error } = await supabase.from('orders').insert(payload).select().single();
    setSubmitting(false);

    if (error) {
      alert('Could not place order: ' + error.message);
      return;
    }

    setLatestOrder(data);
    setUpiLaunched(false);
    setCart([]);
    setCartOpen(false);
    setView('receipt');
  }

  function openWhatsAppPaymentReceipt(order: Order) {
    const itemLines = order.items.map((i) => `• ${i.name} x${i.qty} = ₹${i.price * i.qty}`).join('\n');
    const msg =
      `*NEW ORDER - MCUBES PERFUMES*\n` +
      `Order ID: *${order.order_code}*\n` +
      `Name: ${order.customer_name}\n` +
      `Phone: ${order.phone}\n` +
      `Address: ${order.address}\n\n` +
      `*Items:*\n${itemLines}\n\n` +
      `*Total Paid: ₹${order.total_amount}*\n` +
      `_(Attaching my UPI payment receipt screenshot below)_`;

    const cleanNum = settings.whatsapp_number.replace(/\D/g, '');
    window.open(`https://wa.me/${cleanNum}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!newProd.name || !newProd.price) return;

    let imageUrl: string | null = null;
    if (newProdFile) {
      imageUrl = await uploadAsset(newProdFile, 'products');
    }

    const { error } = await supabase.from('products').insert({
      name: newProd.name.toUpperCase(),
      tagline: newProd.tagline,
      description: newProd.description,
      price: Number(newProd.price),
      image_url: imageUrl,
    });

    if (error) {
      alert('Could not add perfume: ' + error.message);
      return;
    }

    setNewProd({ name: '', tagline: '', description: '', price: '' });
    setNewProdFile(null);
    fetchStoreData();
  }

  async function handleProductImageUpload(productId: string, file: File) {
    const url = await uploadAsset(file, 'products');
    if (url) {
      const { error } = await supabase.from('products').update({ image_url: url }).eq('id', productId);
      if (error) {
        alert('Could not update photo: ' + error.message);
        return;
      }
      fetchStoreData();
    }
  }

  async function handleSaveSettings(updates: Partial<StoreSettings>) {
    const updated = { ...settings, ...updates };
    setSettings(updated);
    const { error } = await supabase.from('store_settings').upsert({ id: 1, ...updated });
    if (error) {
      alert('Could not save settings: ' + error.message);
      return;
    }
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 3000);
  }

  async function sendTrackingToCustomer(order: Order) {
    const entry = trackingInputs[order.id];
    const courier = entry?.courier || order.courier_name || '';
    const trackingId = entry?.code || order.tracking_id || '';
    if (!courier || !trackingId) return alert('Enter both Courier Name and Tracking ID first.');

    await supabase
      .from('orders')
      .update({ courier_name: courier, tracking_id: trackingId, status: 'Shipped' })
      .eq('id', order.id);

    fetchOrders();

    const customerDigits = order.phone.replace(/\D/g, '');
    const formattedPhone = customerDigits.length === 10 ? `91${customerDigits}` : customerDigits;

    const msg =
      `*MCUBES PERFUMES - DISPATCH UPDATE*\n\n` +
      `Hello *${order.customer_name}*,\n` +
      `Your order *${order.order_code}* has been shipped!\n\n` +
      `Courier: *${courier}*\n` +
      `Tracking ID: *${trackingId}*\n\n` +
      `Thank you for choosing MCUBES.`;

    window.open(`https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  const filteredOrders = orderDateFilter
    ? orders.filter((ord) => {
        const localDate = new Date(ord.created_at).toLocaleDateString('en-CA');
        return localDate === orderDateFilter;
      })
    : orders;

  if (view === 'landing') {
    return (
      <div className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-zinc-950 px-6 text-center">
        {settings.logo_url ? (
          <img
            src={settings.logo_url}
            alt="MCUBES Backdrop"
            className="absolute inset-0 w-full h-full object-cover opacity-20 scale-105 blur-[2px] pointer-events-none"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center opacity-10 pointer-events-none select-none">
            <span className="text-[22vw] font-serif tracking-[0.25em] text-amber-400">MCUBES</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-black/60 to-zinc-950" />

        <button
          onClick={() => setView('admin-login')}
          className="absolute top-6 right-6 z-20 flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-black/50 px-4 py-2 text-xs tracking-wider text-amber-300/80 hover:border-amber-400 hover:text-amber-300 transition"
        >
          <ShieldCheck className="w-3.5 h-3.5" /> ADMIN
        </button>

        <div className="relative z-10 max-w-xl flex flex-col items-center">
          {settings.logo_url ? (
            <img
              src={settings.logo_url}
              alt="MCUBES Logo"
              className="w-48 h-48 md:w-60 md:h-60 object-contain mb-8 drop-shadow-[0_0_35px_rgba(212,175,55,0.35)]"
            />
          ) : (
            <div className="mb-8 flex flex-col items-center">
              <div className="w-24 h-24 rounded-2xl border border-amber-400/50 bg-amber-500/10 flex items-center justify-center mb-4 shadow-[0_0_40px_rgba(212,175,55,0.2)]">
                <span className="font-serif text-3xl tracking-widest text-amber-400">M³</span>
              </div>
              <h1 className="font-serif text-5xl md:text-6xl tracking-[0.28em] text-amber-300">MCUBES</h1>
              <p className="mt-2 text-xs uppercase tracking-[0.45em] text-zinc-400">Luxury Perfumes</p>
            </div>
          )}

          <p className="text-zinc-300 text-sm md:text-base max-w-md mb-10 leading-relaxed">
            Signature Extrait de Parfum crafted for lasting projection and timeless presence.
          </p>

          <button
            onClick={() => setView('shop')}
            className="group flex items-center gap-3 rounded-full bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 px-10 py-4 text-sm font-bold uppercase tracking-[0.2em] text-zinc-950 shadow-[0_0_35px_rgba(245,158,11,0.45)] hover:scale-105 transition"
          >
            Order Now
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
          </button>
        </div>
      </div>
    );
  }

  if (view === 'shop') {
    return (
      <div className="min-h-screen bg-zinc-950 pb-28">
        <header className="sticky top-0 z-30 border-b border-amber-500/20 bg-zinc-950/90 backdrop-blur-md px-5 py-4 flex items-center justify-between">
          <button onClick={() => setView('landing')} className="flex items-center gap-3">
            {settings.logo_url && <img src={settings.logo_url} alt="MCUBES" className="h-9 w-9 object-contain" />}
            <span className="font-serif text-xl tracking-[0.25em] text-amber-400">MCUBES</span>
          </button>

          <button
            onClick={() => setCartOpen(true)}
            className="relative flex items-center gap-2 rounded-full border border-amber-400/50 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-300 hover:bg-amber-500/20 transition"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cart</span>
            {cartCount > 0 && (
              <span className="ml-1 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-bold text-black">
                {cartCount}
              </span>
            )}
          </button>
        </header>

        <main className="max-w-6xl mx-auto px-5 pt-8">
          <div className="mb-8 text-center">
            <h2 className="font-serif text-3xl tracking-widest text-amber-300">THE COLLECTION</h2>
            <p className="text-xs uppercase tracking-[0.3em] text-zinc-400 mt-1">Select your signature scents</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((item) => {
              const inCart = cart.find((c) => c.id === item.id);
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/70 overflow-hidden flex flex-col justify-between hover:border-amber-500/40 transition"
                >
                  <div>
                    <div className="aspect-[4/3] bg-zinc-900 relative flex items-center justify-center overflow-hidden">
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
                      ) : (
                        <div className="flex flex-col items-center text-amber-500/40">
                          <Sparkles className="w-10 h-10 mb-2" />
                          <span className="font-serif tracking-widest text-xs">MCUBES</span>
                        </div>
                      )}
                    </div>

                    <div className="p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-serif text-xl tracking-wider text-amber-300">{item.name}</h3>
                          <p className="text-xs text-amber-500/80 uppercase tracking-wider mt-0.5">{item.tagline}</p>
                        </div>
                        <span className="text-lg font-bold text-white">₹{item.price}</span>
                      </div>
                      <p className="text-sm text-zinc-400 mt-3 leading-relaxed">{item.description}</p>
                    </div>
                  </div>

                  <div className="px-5 pb-5">
                    {inCart ? (
                      <div className="flex items-center justify-between rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-2.5">
                        <button onClick={() => updateQty(item.id, -1)} className="p-1 text-amber-300 hover:text-white">
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="font-bold text-amber-300">{inCart.qty} in Cart</span>
                        <button onClick={() => updateQty(item.id, 1)} className="p-1 text-amber-300 hover:text-white">
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => addToCart(item)}
                        className="w-full rounded-xl bg-amber-400 py-3 text-xs font-bold uppercase tracking-widest text-zinc-950 hover:bg-amber-300 transition"
                      >
                        Add to Cart
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </main>

        {cartCount > 0 && !cartOpen && (
          <div className="fixed bottom-5 inset-x-0 px-5 z-30 flex justify-center">
            <button
              onClick={() => setCartOpen(true)}
              className="w-full max-w-md flex items-center justify-between rounded-full bg-amber-400 px-6 py-4 text-zinc-950 font-bold shadow-2xl"
            >
              <span>{cartCount} Item(s) • ₹{cartTotal}</span>
              <span className="flex items-center gap-1 text-xs uppercase tracking-widest">
                Proceed to Order <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        )}

        {cartOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end">
            <div className="w-full max-w-md bg-zinc-900 border-l border-zinc-800 h-full overflow-y-auto p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                  <h3 className="font-serif text-xl tracking-wider text-amber-300">YOUR ORDER</h3>
                  <button onClick={() => setCartOpen(false)} className="p-1 text-zinc-400 hover:text-white">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                {cart.length === 0 ? (
                  <p className="text-zinc-400 text-sm py-10 text-center">Your cart is empty.</p>
                ) : (
                  <>
                    <div className="divide-y divide-zinc-800 my-4">
                      {cart.map((item) => (
                        <div key={item.id} className="py-3 flex items-center justify-between">
                          <div>
                            <p className="font-medium text-amber-300">{item.name}</p>
                            <p className="text-xs text-zinc-400">₹{item.price} × {item.qty}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button onClick={() => updateQty(item.id, -1)} className="p-1 rounded bg-zinc-800">
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="text-sm font-bold w-5 text-center">{item.qty}</span>
                            <button onClick={() => updateQty(item.id, 1)} className="p-1 rounded bg-zinc-800">
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between items-center py-3 border-y border-zinc-800 font-bold text-lg">
                      <span>Total Amount</span>
                      <span className="text-amber-400">₹{cartTotal}</span>
                    </div>

                    <form onSubmit={handleConfirmOrder} className="mt-6 space-y-4">
                      <h4 className="text-xs uppercase tracking-widest text-amber-400">Delivery Details</h4>
                      <input
                        required
                        placeholder="Full Name"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-4 py-3 text-sm focus:border-amber-400 outline-none"
                      />
                      <input
                        required
                        type="tel"
                        placeholder="WhatsApp Phone Number"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-4 py-3 text-sm focus:border-amber-400 outline-none"
                      />
                      <textarea
                        required
                        rows={3}
                        placeholder="Complete Delivery Address with Pincode"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-4 py-3 text-sm focus:border-amber-400 outline-none"
                      />
                      <button
                        disabled={submitting}
                        type="submit"
                        className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 py-4 text-sm font-bold uppercase tracking-widest text-zinc-950 shadow-lg hover:opacity-95 transition"
                      >
                        {submitting ? 'Confirming...' : 'Order Now'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (view === 'receipt' && latestOrder) {
    const upiParams = settings.upi_id
      ? `pa=${encodeURIComponent(settings.upi_id)}&pn=MCUBES%20PERFUMES&am=${latestOrder.total_amount}&cu=INR&tn=${encodeURIComponent(latestOrder.order_code)}`
      : '';

    return (
      <div className="min-h-screen bg-zinc-950 px-5 py-10 flex items-center justify-center">
        <div className="w-full max-w-md rounded-3xl border border-amber-500/30 bg-zinc-900 p-7 text-center shadow-2xl">
          <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
          <h2 className="font-serif text-2xl tracking-wider text-amber-300">ORDER CONFIRMED</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Order ID: <span className="text-white font-mono">{latestOrder.order_code}</span>
          </p>

          <div className="my-6 rounded-2xl bg-white p-5 text-zinc-950">
            <p className="text-xs font-bold uppercase tracking-widest text-zinc-500 mb-3">
              Step 1: Pay ₹{latestOrder.total_amount}
            </p>

            {upiParams && (
              <div className="mb-4 space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  <a
                    href={`tez://upi/pay?${upiParams}`}
                    onClick={() => setUpiLaunched(true)}
                    className="flex items-center justify-center rounded-xl bg-zinc-950 py-3 text-xs font-bold text-amber-400 hover:bg-zinc-800 transition"
                  >
                    GPay
                  </a>
                  <a
                    href={`phonepe://pay?${upiParams}`}
                    onClick={() => setUpiLaunched(true)}
                    className="flex items-center justify-center rounded-xl bg-zinc-950 py-3 text-xs font-bold text-amber-400 hover:bg-zinc-800 transition"
                  >
                    PhonePe
                  </a>
                  <a
                    href={`paytmmp://pay?${upiParams}`}
                    onClick={() => setUpiLaunched(true)}
                    className="flex items-center justify-center rounded-xl bg-zinc-950 py-3 text-xs font-bold text-amber-400 hover:bg-zinc-800 transition"
                  >
                    Paytm
                  </a>
                </div>
                <a
                  href={`upi://pay?${upiParams}`}
                  onClick={() => setUpiLaunched(true)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-zinc-100 py-2.5 text-[11px] font-bold uppercase tracking-wider text-zinc-800 hover:bg-zinc-200 transition"
                >
                  <Smartphone className="w-3.5 h-3.5" /> Other UPI Apps
                </a>
              </div>
            )}

            {settings.qr_code_url ? (
              <img src={settings.qr_code_url} alt="Payment QR Code" className="w-48 h-48 mx-auto object-contain" />
            ) : (
              !upiParams && (
                <div className="w-48 h-48 mx-auto border-2 border-dashed border-zinc-300 rounded-xl flex items-center justify-center text-xs text-zinc-500 p-4">
                  Admin has not uploaded the UPI QR code yet.
                </div>
              )
            )}

            <p className="mt-3 text-xs font-semibold text-amber-800 bg-amber-100 rounded-lg p-2.5">
              Note: {settings.payment_note}
            </p>
          </div>

          {upiLaunched && (
            <p className="mb-2 text-xs font-semibold text-emerald-400 animate-pulse">
              Payment done? Tap below to send your receipt screenshot on WhatsApp ↓
            </p>
          )}

          <button
            onClick={() => openWhatsAppPaymentReceipt(latestOrder)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-4 text-sm font-bold text-zinc-950 hover:bg-emerald-400 transition shadow-lg"
          >
            <Send className="w-4 h-4" /> Step 2: Share Receipt on WhatsApp
          </button>

          <button
            onClick={() => setView('shop')}
            className="mt-4 text-xs uppercase tracking-widest text-zinc-400 hover:text-amber-300"
          >
            ← Back to Storefront
          </button>
        </div>
      </div>
    );
  }

  if (view === 'admin-login') {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-5">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-7">
          <h2 className="font-serif text-2xl tracking-wider text-amber-300 text-center mb-6">ADMIN ACCESS</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const expected = process.env.NEXT_PUBLIC_ADMIN_PASSWORD || 'mcubes2026';
              if (adminPassInput === expected) {
                setView('admin');
                fetchOrders();
              } else {
                alert('Incorrect password');
              }
            }}
            className="space-y-4"
          >
            <input
              type="password"
              placeholder="Enter Admin Password"
              value={adminPassInput}
              onChange={(e) => setAdminPassInput(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-700 px-4 py-3 text-sm outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-400 py-3 text-xs font-bold uppercase tracking-widest text-black"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setView('landing')}
              className="w-full text-xs text-zinc-400 hover:text-white pt-2"
            >
              Cancel
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-20">
      <header className="border-b border-zinc-800 bg-zinc-900 px-6 py-4 flex items-center justify-between">
        <span className="font-serif text-lg tracking-widest text-amber-400">MCUBES ADMIN</span>
        <button
          onClick={() => setView('landing')}
          className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
        >
          <LogOut className="w-4 h-4" /> Exit
        </button>
      </header>

      <div className="max-w-5xl mx-auto px-5 pt-6 flex gap-2 border-b border-zinc-800 pb-4 overflow-x-auto">
        {(['orders', 'catalog', 'settings'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => {
              setAdminTab(tab);
              if (tab === 'orders') fetchOrders();
            }}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider whitespace-nowrap transition ${
              adminTab === tab ? 'bg-amber-400 text-black' : 'bg-zinc-900 text-zinc-400 hover:text-white'
            }`}
          >
            {tab === 'orders' ? `Orders (${orders.length})` : tab === 'catalog' ? 'Products' : 'Logo, QR & WhatsApp'}
          </button>
        ))}
      </div>

      <main className="max-w-5xl mx-auto px-5 pt-6">
        {adminTab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4">
              <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold uppercase tracking-wider">
                <Calendar className="w-4 h-4" />
                <span>Filter by Date</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={orderDateFilter}
                  onChange={(e) => setOrderDateFilter(e.target.value)}
                  className="rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-1.5 text-xs text-zinc-100 outline-none focus:border-amber-400"
                />
                {orderDateFilter && (
                  <button
                    onClick={() => setOrderDateFilter('')}
                    className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-zinc-700"
                  >
                    Show All ({orders.length})
                  </button>
                )}
              </div>
            </div>

            {filteredOrders.length === 0 && (
              <p className="text-zinc-500 text-sm">
                {orderDateFilter ? `No orders found for ${orderDateFilter}.` : 'No orders received yet.'}
              </p>
            )}

            {filteredOrders.map((ord) => (
              <div key={ord.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-3">
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-amber-400">{ord.order_code}</span>
                      <span className="text-[11px] text-zinc-500">
                        • {new Date(ord.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </span>
                    </div>
                    <h3 className="font-bold text-lg">{ord.customer_name} • {ord.phone}</h3>
                    <p className="text-xs text-zinc-400">{ord.address}</p>
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="text-right">
                      <span className="rounded-full bg-amber-500/10 border border-amber-500/30 px-3 py-1 text-xs text-amber-300">
                        {ord.status}
                      </span>
                      <p className="font-bold text-lg text-amber-400 mt-1">₹{ord.total_amount}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteOrder(ord)}
                      title="Delete Order"
                      className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-400 hover:border-red-500/40 hover:text-red-400 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="bg-zinc-950 rounded-xl p-3 text-xs text-zinc-300 space-y-1">
                  {ord.items.map((it, idx) => (
                    <div key={idx}>• {it.name} × {it.qty} (₹{it.price * it.qty})</div>
                  ))}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <input
                    placeholder="Courier (e.g., ST Courier / DTDC)"
                    defaultValue={ord.courier_name || ''}
                    onChange={(e) =>
                      setTrackingInputs((prev) => ({
                        ...prev,
                        [ord.id]: { courier: e.target.value, code: prev[ord.id]?.code || ord.tracking_id || '' },
                      }))
                    }
                    className="flex-1 rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs"
                  />
                  <input
                    placeholder="Tracking ID"
                    defaultValue={ord.tracking_id || ''}
                    onChange={(e) =>
                      setTrackingInputs((prev) => ({
                        ...prev,
                        [ord.id]: { courier: prev[ord.id]?.courier || ord.courier_name || '', code: e.target.value },
                      }))
                    }
                    className="flex-1 rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-xs"
                  />
                  <button
                    onClick={() => sendTrackingToCustomer(ord)}
                    className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400"
                  >
                    <Package className="w-3.5 h-3.5" /> Send WhatsApp Tracking
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {adminTab === 'catalog' && (
          <div className="space-y-8">
            <form onSubmit={handleAddProduct} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400">Add New Perfume</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  placeholder="Perfume Name"
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  className="rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Scent Tagline"
                  value={newProd.tagline}
                  onChange={(e) => setNewProd({ ...newProd, tagline: e.target.value })}
                  className="rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm"
                />
                <input
                  required
                  type="number"
                  placeholder="Price (₹)"
                  value={newProd.price}
                  onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                  className="rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm"
                />
              </div>
              <textarea
                placeholder="Perfume Description & Notes"
                value={newProd.description}
                onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg bg-zinc-800 px-4 py-2.5 text-xs text-amber-300 hover:bg-zinc-700">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{newProdFile ? newProdFile.name : 'Select Bottle Photo'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => setNewProdFile(e.target.files?.[0] || null)}
                  />
                </label>
                <button
                  disabled={uploading}
                  type="submit"
                  className="rounded-lg bg-amber-400 px-5 py-2.5 text-xs font-bold uppercase text-black"
                >
                  {uploading ? 'Uploading...' : 'Add Perfume'}
                </button>
              </div>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {products.map((p) => (
                <div key={p.id} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 flex gap-4 items-center">
                  <div className="w-20 h-20 rounded-lg bg-zinc-950 overflow-hidden flex-shrink-0 flex items-center justify-center">
                    {p.image_url ? (
                      <img src={p.image_url} alt={p.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[10px] text-zinc-600">No Photo</span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-bold text-amber-300 truncate">{p.name} — ₹{p.price}</h4>
                    <p className="text-xs text-zinc-400 truncate">{p.description}</p>
                    <label className="mt-2 inline-flex items-center gap-1.5 cursor-pointer rounded bg-zinc-800 px-3 py-1.5 text-xs text-amber-300 hover:bg-zinc-700">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploading ? 'Uploading...' : 'Upload Bottle Photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleProductImageUpload(p.id, e.target.files[0])}
                      />
                    </label>
                  </div>
                  <button
                    onClick={async () => {
                      await supabase.from('products').delete().eq('id', p.id);
                      fetchStoreData();
                    }}
                    className="text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {adminTab === 'settings' && (
          <div className="max-w-xl space-y-6 rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2">Brand Logo (First Page)</h3>
              {settings.logo_url && (
                <img
                  src={settings.logo_url}
                  alt="Logo Preview"
                  className="w-24 h-24 object-contain rounded-xl bg-zinc-950 border border-zinc-800 p-2 mb-3"
                />
              )}
              <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg bg-zinc-800 px-4 py-2.5 text-xs font-medium text-amber-300 hover:bg-zinc-700">
                <Upload className="w-4 h-4" />
                <span>{uploading ? 'Uploading...' : 'Upload MCUBES Logo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    if (e.target.files?.[0]) {
                      const url = await uploadAsset(e.target.files[0], 'branding');
                      if (url) await handleSaveSettings({ logo_url: url });
                    }
                  }}
                />
              </label>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400 mb-2">UPI Payment QR Code</h3>
              {settings.qr_code_url && (
                <img
                  src={settings.qr_code_url}
                  alt="QR Preview"
                  className="w-32 h-32 object-contain rounded-xl bg-white p-2 mb-3"
                />
              )}
              <label className="inline-flex items-center gap-2 cursor-pointer rounded-lg bg-zinc-800 px-4 py-2.5 text-xs font-medium text-amber-300 hover:bg-zinc-700">
                <Upload className="w-4 h-4" />
                <span>{uploading ? 'Uploading...' : 'Upload UPI QR Image'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    if (e.target.files?.[0]) {
                      const url = await uploadAsset(e.target.files[0], 'qr');
                      if (url) await handleSaveSettings({ qr_code_url: url });
                    }
                  }}
                />
              </label>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1">
                Merchant UPI ID (For One-Tap UPI App Payment)
              </label>
              <input
                value={settings.upi_id}
                onChange={(e) => setSettings({ ...settings, upi_id: e.target.value })}
                placeholder="e.g., mcubes@okbizaxis"
                className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1">
                Your WhatsApp Business Number (with 91)
              </label>
              <input
                value={settings.whatsapp_number}
                onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })}
                placeholder="919087330715"
                className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-zinc-400 mb-1">
                Payment Receipt Instruction Note
              </label>
              <textarea
                rows={3}
                value={settings.payment_note}
                onChange={(e) => setSettings({ ...settings, payment_note: e.target.value })}
                className="w-full rounded-lg bg-zinc-950 border border-zinc-700 px-3 py-2.5 text-sm"
              />
            </div>

            <div className="pt-2 flex items-center gap-4">
              <button
                type="button"
                onClick={() => handleSaveSettings(settings)}
                className="rounded-xl bg-amber-400 px-6 py-3 text-xs font-bold uppercase tracking-widest text-black hover:bg-amber-300 transition"
              >
                Save All Settings
              </button>
              {settingsSaved && (
                <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" /> Settings Saved!
                </span>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
