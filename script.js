/* KRUJ FAST FOOD — Carrito + opciones + WhatsApp + recibo */
const WHATSAPP = '593990872459';
const ENVIO = 1.00;
const STORAGE_KEY = 'kruj_cart_v2';

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveCart(cart) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  updateCartCount();
}

function formatPrice(n) {
  return '$' + Number(n).toFixed(2);
}

function updateCartCount() {
  const cart = loadCart();
  const count = cart.reduce((s, i) => s + i.qty, 0);
  document.querySelectorAll('#cartCount').forEach(el => {
    el.textContent = count;
    el.classList.toggle('show', count > 0);
  });
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2400);
}

function addItem(item) {
  const cart = loadCart();
  const key = item.id + '|' + (item.options || []).map(o => o.label).sort().join('+');
  const existing = cart.find(c => (c.id + '|' + (c.options || []).map(o => o.label).sort().join('+')) === key);
  if (existing) existing.qty += 1;
  else cart.push({ ...item, qty: 1 });
  saveCart(cart);
  showToast(item.name + ' agregado');
}

function removeItem(index) {
  const cart = loadCart();
  cart.splice(index, 1);
  saveCart(cart);
  if (typeof renderCheckout === 'function') renderCheckout();
}

function changeQty(index, delta) {
  const cart = loadCart();
  if (!cart[index]) return;
  cart[index].qty += delta;
  if (cart[index].qty <= 0) cart.splice(index, 1);
  saveCart(cart);
  if (typeof renderCheckout === 'function') renderCheckout();
}

function getSubtotal(cart) {
  return cart.reduce((s, i) => s + i.unitPrice * i.qty, 0);
}

function escapeHtml(t) {
  const d = document.createElement('div');
  d.textContent = t;
  return d.innerHTML;
}

/* ===== MENU ===== */
function initMenu() {
  document.querySelectorAll('.btn-toggle-options').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      const panel = card.querySelector('.options-panel');
      const isOpen = !panel.hidden;
      document.querySelectorAll('.options-panel').forEach(p => { p.hidden = true; });
      document.querySelectorAll('.product-card').forEach(c => c.classList.remove('open'));
      if (!isOpen) {
        panel.hidden = false;
        card.classList.add('open');
        updateOptionTotal(card);
      }
    });
  });

  document.querySelectorAll('.options-panel input[type="checkbox"]').forEach(cb => {
    cb.addEventListener('change', () => {
      updateOptionTotal(cb.closest('.product-card'));
    });
  });

  document.querySelectorAll('.btn-add-cart').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      const product = JSON.parse(card.dataset.product);
      const checks = card.querySelectorAll('.options-panel input[type="checkbox"]:checked');
      const options = [];
      let extra = 0;
      checks.forEach(c => {
        const val = parseFloat(c.value);
        extra += val;
        options.push({ label: c.dataset.label, price: val });
      });
      addItem({
        id: product.id,
        name: product.name,
        basePrice: product.price,
        unitPrice: product.price + extra,
        options,
        category: product.category
      });
      checks.forEach(c => { c.checked = false; });
      updateOptionTotal(card);
      card.querySelector('.options-panel').hidden = true;
      card.classList.remove('open');
    });
  });

  document.querySelectorAll('.btn-add-simple').forEach(btn => {
    btn.addEventListener('click', () => {
      const card = btn.closest('.product-card');
      const product = JSON.parse(card.dataset.product);
      addItem({
        id: product.id,
        name: product.name,
        basePrice: product.price,
        unitPrice: product.price,
        options: [],
        category: product.category
      });
    });
  });
}

function updateOptionTotal(card) {
  const product = JSON.parse(card.dataset.product);
  let total = product.price;
  card.querySelectorAll('.options-panel input[type="checkbox"]:checked').forEach(c => {
    total += parseFloat(c.value);
  });
  const el = card.querySelector('.opt-total');
  if (el) el.textContent = formatPrice(total);
}

/* ===== CHECKOUT RENDER ===== */
function renderCheckout() {
  const list = document.getElementById('cartItemsList');
  const totals = document.getElementById('cartTotals');
  if (!list) return;

  const cart = loadCart();
  if (cart.length === 0) {
    list.innerHTML = '<p class="empty-msg">El carrito está vacío. <a href="menu.html">Ir al menú</a></p>';
    if (totals) totals.hidden = true;
    return;
  }

  if (totals) totals.hidden = false;
  list.innerHTML = cart.map((item, i) => {
    const opts = (item.options && item.options.length)
      ? '<div class="cart-line-opts">' + item.options.map(o => o.label + ' (+' + formatPrice(o.price) + ')').join(', ') + '</div>'
      : '';
    return `
      <div class="cart-line">
        <div class="cart-line-info">
          <div class="cart-line-name">${escapeHtml(item.name)}</div>
          ${opts}
          <div class="cart-line-actions">
            <button type="button" class="qty-btn" data-i="${i}" data-d="-1">−</button>
            <span>${item.qty}</span>
            <button type="button" class="qty-btn" data-i="${i}" data-d="1">+</button>
            <button type="button" class="cart-line-remove" data-i="${i}">Eliminar</button>
          </div>
        </div>
        <div class="cart-line-price">${formatPrice(item.unitPrice * item.qty)}</div>
      </div>`;
  }).join('');

  list.querySelectorAll('.qty-btn').forEach(b => {
    b.addEventListener('click', () => changeQty(+b.dataset.i, +b.dataset.d));
  });
  list.querySelectorAll('.cart-line-remove').forEach(b => {
    b.addEventListener('click', () => removeItem(+b.dataset.i));
  });

  const sub = getSubtotal(cart);
  const subEl = document.getElementById('subtotal');
  const totEl = document.getElementById('total');
  if (subEl) subEl.textContent = formatPrice(sub);
  if (totEl) totEl.textContent = formatPrice(sub + ENVIO);
}

/* ===== RECEIPT IMAGE ===== */
function drawReceipt(data) {
  const canvas = document.getElementById('receiptCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = 600;
  const lines = data.cart.length * 36 + (data.observaciones ? 50 : 0) + 480;
  const H = Math.max(720, lines);
  canvas.width = W;
  canvas.height = H;
  let y = 0;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#FFD100';
  ctx.fillRect(0, 0, W, 8);

  y = 42;
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('KRUJ FAST FOOD', W / 2, y);

  y += 24;
  ctx.font = '14px Arial, sans-serif';
  ctx.fillStyle = '#666666';
  ctx.fillText('Comprobante de pedido', W / 2, y);

  y += 16;
  ctx.fillStyle = '#FFD100';
  ctx.fillRect(40, y, W - 80, 3);

  // Warning box
  y += 22;
  ctx.fillStyle = '#FFF0F0';
  ctx.fillRect(30, y, W - 60, 58);
  ctx.strokeStyle = '#FF2D2D';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, y, W - 60, 58);
  ctx.fillStyle = '#C41E1E';
  ctx.font = 'bold 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IMPORTANTE', W / 2, y + 22);
  ctx.font = '12px Arial, sans-serif';
  ctx.fillText('El pedido solo se efectuará cuando realices la transferencia.', W / 2, y + 42);

  // Customer
  y += 82;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('DATOS DEL CLIENTE', 40, y);
  y += 22;
  ctx.font = '13px Arial, sans-serif';
  ctx.fillStyle = '#333333';

  function wrapText(text, x, startY, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '';
    let cy = startY;
    for (let n = 0; n < words.length; n++) {
      const test = line + words[n] + ' ';
      if (ctx.measureText(test).width > maxWidth && n > 0) {
        ctx.fillText(line, x, cy);
        line = words[n] + ' ';
        cy += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, cy);
    return cy + lineHeight;
  }

  const cust = [
    'Nombre: ' + data.nombre,
    'Teléfono: ' + data.telefono,
    'Dirección: ' + data.direccion,
    'Sector: ' + data.sector,
    'Referencia: ' + data.referencia
  ];
  cust.forEach(line => {
    y = wrapText(line, 40, y, W - 80, 18);
  });

  // Products
  y += 8;
  ctx.fillStyle = '#FFD100';
  ctx.fillRect(40, y, W - 80, 2);
  y += 24;
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PRODUCTOS', 40, y);
  y += 22;

  ctx.font = '13px Arial, sans-serif';
  data.cart.forEach(item => {
    ctx.fillStyle = '#111111';
    const left = item.name + ' x' + item.qty;
    const right = formatPrice(item.unitPrice * item.qty);
    ctx.textAlign = 'left';
    ctx.fillText(left.length > 40 ? left.slice(0, 38) + '…' : left, 40, y);
    ctx.textAlign = 'right';
    ctx.fillText(right, W - 40, y);
    y += 18;
    if (item.options && item.options.length) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#666666';
      ctx.font = '11px Arial, sans-serif';
      ctx.fillText('+ ' + item.options.map(o => o.label).join(', '), 48, y);
      y += 16;
      ctx.font = '13px Arial, sans-serif';
    }
  });

  // Totals
  y += 8;
  ctx.fillStyle = '#FFD100';
  ctx.fillRect(40, y, W - 80, 2);
  y += 24;
  const sub = getSubtotal(data.cart);
  ctx.fillStyle = '#333333';
  ctx.font = '13px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Subtotal', 40, y);
  ctx.textAlign = 'right';
  ctx.fillText(formatPrice(sub), W - 40, y);
  y += 20;
  ctx.textAlign = 'left';
  ctx.fillText('Envío', 40, y);
  ctx.textAlign = 'right';
  ctx.fillText(formatPrice(ENVIO), W - 40, y);
  y += 26;
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL', 40, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#C41E1E';
  ctx.fillText(formatPrice(sub + ENVIO), W - 40, y);

  if (data.observaciones) {
    y += 28;
    ctx.fillStyle = '#111111';
    ctx.font = 'bold 13px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Observaciones:', 40, y);
    y += 18;
    ctx.font = '12px Arial, sans-serif';
    ctx.fillStyle = '#444444';
    y = wrapText(data.observaciones, 40, y, W - 80, 16);
  }

  // Footer box
  y += 24;
  ctx.fillStyle = '#FFF8E0';
  ctx.fillRect(30, y, W - 60, 72);
  ctx.strokeStyle = '#FFD100';
  ctx.lineWidth = 2;
  ctx.strokeRect(30, y, W - 60, 72);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 12px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Solo se aceptan transferencias bancarias.', W / 2, y + 24);
  ctx.font = '12px Arial, sans-serif';
  ctx.fillText('El pedido se confirma y prepara únicamente', W / 2, y + 44);
  ctx.fillText('después de recibir el comprobante de transferencia.', W / 2, y + 60);

  y += 92;
  ctx.fillStyle = '#999999';
  ctx.font = '11px Arial, sans-serif';
  ctx.fillText('Tiempo estimado: hasta 25 minutos  ·  WhatsApp: 099 087 2459', W / 2, y);
  y += 16;
  ctx.fillText('KRUJ FAST FOOD', W / 2, y);
}


function canvasToFile(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('No se pudo generar la imagen'));
        return;
      }
      resolve(new File([blob], filename, { type: 'image/png' }));
    }, 'image/png');
  });
}

async function shareReceiptImage() {
  const canvas = document.getElementById('receiptCanvas');
  if (!canvas) {
    showToast('No hay imagen para compartir');
    return false;
  }
  const filename = 'pedido-kruj-' + Date.now() + '.png';
  try {
    const file = await canvasToFile(canvas, filename);
    // Solo la imagen (sin texto escrito del pedido)
    const payload = {
      files: [file],
      title: 'Pedido KRUJ FAST FOOD'
    };
    if (navigator.share) {
      const can = !navigator.canShare || navigator.canShare(payload);
      if (can) {
        await navigator.share(payload);
        showToast('Elige WhatsApp y el chat 099 087 2459');
        return true;
      }
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return false;
    console.warn(err);
  }
  // Fallback escritorio: descargar imagen
  const a = document.createElement('a');
  a.download = filename;
  a.href = canvas.toDataURL('image/png');
  a.click();
  showToast('Imagen descargada. Ábrela y envíala por WhatsApp a 099 087 2459');
  return false;
}

async function shareImageThenOpenChat() {
  // Solo imagen; no abrir chat de texto
  await shareReceiptImage();
}

function openWhatsApp(data) {
  let msg = '*PEDIDO KRUJ FAST FOOD*%0A%0A';
  msg += '*Cliente:* ' + encodeURIComponent(data.nombre) + '%0A';
  msg += '*Teléfono:* ' + encodeURIComponent(data.telefono) + '%0A';
  msg += '*Dirección:* ' + encodeURIComponent(data.direccion) + '%0A';
  msg += '*Sector/Barrio:* ' + encodeURIComponent(data.sector) + '%0A';
  msg += '*Referencia:* ' + encodeURIComponent(data.referencia) + '%0A%0A';
  msg += '*PRODUCTOS:*%0A';
  data.cart.forEach(item => {
    let line = '• ' + encodeURIComponent(item.name) + ' x' + item.qty;
    if (item.options && item.options.length) {
      line += ' (' + item.options.map(o => o.label).join(', ') + ')';
    }
    line += ' — ' + formatPrice(item.unitPrice * item.qty) + '%0A';
    msg += line;
  });
  const sub = getSubtotal(data.cart);
  msg += '%0A*Subtotal:* ' + formatPrice(sub) + '%0A';
  msg += '*Envío:* ' + formatPrice(ENVIO) + '%0A';
  msg += '*TOTAL A PAGAR:* ' + formatPrice(sub + ENVIO) + '%0A%0A';
  msg += '*Pago:* Solo transferencias bancarias%0A';
  msg += '*Nota:* El pedido se efectúa al confirmar la transferencia.%0A';
  if (data.observaciones) {
    msg += '%0A*Observaciones:*%0A' + encodeURIComponent(data.observaciones);
  }
  window.open('https://wa.me/' + WHATSAPP + '?text=' + msg, '_blank');
  showToast('WhatsApp abierto. Revisa y pulsa Enviar.');
}

function initCheckout() {
  renderCheckout();
  const form = document.getElementById('checkoutForm');
  if (!form) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const cart = loadCart();
    if (cart.length === 0) {
      showToast('Agrega productos primero');
      return;
    }
    const nombre = document.getElementById('nombre').value.trim();
    const telefono = document.getElementById('telefono').value.trim();
    const direccion = document.getElementById('direccion').value.trim();
    const sector = document.getElementById('sector').value.trim();
    const referencia = document.getElementById('referencia').value.trim();
    const observaciones = document.getElementById('observaciones').value.trim();
    if (!nombre || !telefono || !direccion || !sector || !referencia) {
      showToast('Completa los campos obligatorios');
      return;
    }
    const orderData = { nombre, telefono, direccion, sector, referencia, observaciones, cart };
    window._pendingOrder = orderData;
    const modal = document.getElementById('receiptModal');
    if (modal) modal.hidden = false;
  });

  const modal = document.getElementById('receiptModal');
  const btnClose = document.getElementById('btnCloseModal');
  const btnWa = document.getElementById('btnGoWhatsApp');

  if (btnClose && modal) {
    btnClose.addEventListener('click', () => { modal.hidden = true; });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.hidden = true;
    });
  }
  if (btnWa) {
    btnWa.addEventListener('click', () => {
      if (window._pendingOrder) openWhatsApp(window._pendingOrder);
      if (modal) modal.hidden = true;
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  updateCartCount();
  const menuToggle = document.getElementById('menuToggle');
  const nav = document.getElementById('nav');
  if (menuToggle && nav) {
    menuToggle.addEventListener('click', () => nav.classList.toggle('open'));
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => nav.classList.remove('open')));
  }
  if (document.body.classList.contains('page-menu')) initMenu();
  if (document.body.classList.contains('page-checkout')) initCheckout();
});
