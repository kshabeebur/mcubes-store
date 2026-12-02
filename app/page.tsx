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
  whatsapp_number: string;
  payment_note: string;
};

export default function McubesApp() {
  const [view, setView] = useState<'landing' | 'shop' | 'receipt' | 'admin-login' | 'admin'>('landing');
  const [products, setProducts] = useState<Product[]>([]);
  const [settings, setSettings] = useState<StoreSettings>({
    logo_url: null,
    qr_code_url: null,
    whatsapp_number: '919876543210',
    payment_note: 'Please share the payment receipt screenshot once payment is made.',
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [latestOrder, setLatestOrder] = useState<Order | null>(null);

  const [adminPassInput, setAdminPassInput] = useState('');
  const [adminTab, setAdminTab] = useState<'orders' | 'catalog' | 'settings'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [trackingInputs, setTrackingInputs] = useState<Record<string, { courier: string; code: string }>>({});

  const [newProd, setNewProd] = useState({ name: '', tagline: '', description: '', price: '' });
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    fetchStoreData();
  }, []);

  async function fetchStoreData() {
    const { data: prodData } = await supabase.from('products').select('*').order('created_at', { ascending: true });
    if (prodData) setProducts(prodData);

    const { data: setData } = await supabase.from('store_settings').select('*').eq('id', 1).single();
    if (setData) setSettings(setData);
  }

  async function fetchOrders() {
    const { data } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
    if (data) setOrders(data);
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
      `*Total Payable: ₹${order.total_amount}*\n` +
      `_(Attaching my UPI payment receipt screenshot below)_`;

    const cleanNum = settings.whatsapp_number.replace(/\D/g, '');
    window.open(`https://wa.me/${cleanNum}?text=${encodeURIComponent(msg)}`, '_blank');
  }

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!newProd.name || !newProd.price) return;
    const { error } = await supabase.from('products').insert({
      name: newProd.name.toUpperCase(),
      tagline: newProd.tagline,
      description: newProd.description,
      price: Number(newProd.price),
    });
    if (!error) {
      setNewProd({ name: '', tagline: '', description: '', price: '' });
      fetchStoreData();
    }
  }

  async function handleProductImageUpload(productId: string, file: File) {
    const url = await uploadAsset(file, 'products');
    if (url) {
      await supabase.from('products').update({ image_url: url }).eq('id', productId);
      fetchStoreData();
    }
  }

  async function handleSaveSettings(updates: Partial<StoreSettings>) {
    const updated = { ...settings, ...updates };
    setSettings(updated);
    await supabase.from('store_settings').update(updates).eq('id', 1);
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
